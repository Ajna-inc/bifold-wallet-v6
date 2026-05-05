// Mobile port of frontend/lib/signing/KeyManager.ts. Generates self-signed X.509
// certificates with pkijs, exports/imports PKCS#12. Stores encrypted JWK in
// MMKV-backed KeyStore (same shape as web IndexedDBStore).
import * as pkijs from 'pkijs'
import * as asn1js from 'asn1js'
import * as pvutils from 'pvutils'

import { ensureCryptoEngine, getSubtle } from './webcrypto'
import { KeyStore } from './KeyStore'

ensureCryptoEngine()

export type AlgorithmType = 'RSA-2048' | 'RSA-4096' | 'ECDSA-P256'

export interface CertificateDetails {
  commonName: string
  organization?: string
  organizationalUnit?: string
  country?: string
  email?: string
  validityYears: number
}

export interface SigningKey {
  id: string
  name: string
  algorithm: AlgorithmType
  privateKey: CryptoKey
  publicKey: CryptoKey
  certificate: pkijs.Certificate
  certificatePem: string
  createdAt: Date
  expiresAt: Date
}

export interface StoredSigningKey {
  id: string
  name: string
  algorithm: AlgorithmType
  certificatePem: string
  createdAt: Date
  expiresAt: Date
}

function getAlgorithmParams(algorithm: AlgorithmType): RsaHashedKeyGenParams | EcKeyGenParams {
  switch (algorithm) {
    case 'RSA-2048':
      return {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      }
    case 'RSA-4096':
      return {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 4096,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      }
    case 'ECDSA-P256':
      return { name: 'ECDSA', namedCurve: 'P-256' }
    default:
      throw new Error(`Unsupported algorithm: ${algorithm}`)
  }
}

function getSignatureAlgorithmOID(algorithm: AlgorithmType): string {
  switch (algorithm) {
    case 'RSA-2048':
    case 'RSA-4096':
      return '1.2.840.113549.1.1.11'
    case 'ECDSA-P256':
      return '1.2.840.10045.4.3.2'
    default:
      throw new Error(`Unsupported algorithm: ${algorithm}`)
  }
}

function certificateToPem(certificate: pkijs.Certificate): string {
  const certBer = certificate.toSchema().toBER(false)
  const certBase64 = pvutils.toBase64(pvutils.arrayBufferToString(certBer))
  const lines = certBase64.match(/.{1,64}/g) || []
  return `-----BEGIN CERTIFICATE-----\n${lines.join('\n')}\n-----END CERTIFICATE-----`
}

function pemToCertificate(pem: string): pkijs.Certificate {
  const b64 = pem
    .replace('-----BEGIN CERTIFICATE-----', '')
    .replace('-----END CERTIFICATE-----', '')
    .replace(/\s/g, '')
  const der = pvutils.stringToArrayBuffer(pvutils.fromBase64(b64))
  const asn1 = asn1js.fromBER(der)
  if (asn1.offset === -1) throw new Error('Invalid certificate format')
  return new pkijs.Certificate({ schema: asn1.result })
}

function generateKeyId(): string {
  return `key-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

export const KeyManager = {
  async generateKey(
    name: string,
    algorithm: AlgorithmType,
    certDetails: CertificateDetails,
    password: string
  ): Promise<SigningKey> {
    const subtle = getSubtle()
    const algorithmParams = getAlgorithmParams(algorithm)
    const keyPair = (await subtle.generateKey(algorithmParams, true, ['sign', 'verify'])) as CryptoKeyPair
    const { privateKey, publicKey } = keyPair

    const certificate = new pkijs.Certificate()
    certificate.version = 2
    certificate.serialNumber = new asn1js.Integer({ value: Date.now() })

    const dnAttrs: pkijs.AttributeTypeAndValue[] = []
    if (certDetails.country) {
      dnAttrs.push(
        new pkijs.AttributeTypeAndValue({
          type: '2.5.4.6',
          value: new asn1js.PrintableString({ value: certDetails.country }),
        })
      )
    }
    if (certDetails.organization) {
      dnAttrs.push(
        new pkijs.AttributeTypeAndValue({
          type: '2.5.4.10',
          value: new asn1js.Utf8String({ value: certDetails.organization }),
        })
      )
    }
    if (certDetails.organizationalUnit) {
      dnAttrs.push(
        new pkijs.AttributeTypeAndValue({
          type: '2.5.4.11',
          value: new asn1js.Utf8String({ value: certDetails.organizationalUnit }),
        })
      )
    }
    dnAttrs.push(
      new pkijs.AttributeTypeAndValue({
        type: '2.5.4.3',
        value: new asn1js.Utf8String({ value: certDetails.commonName }),
      })
    )
    if (certDetails.email) {
      dnAttrs.push(
        new pkijs.AttributeTypeAndValue({
          type: '1.2.840.113549.1.9.1',
          value: new asn1js.IA5String({ value: certDetails.email }),
        })
      )
    }

    certificate.issuer.typesAndValues = dnAttrs
    certificate.subject.typesAndValues = dnAttrs

    const notBefore = new Date()
    const notAfter = new Date()
    notAfter.setFullYear(notAfter.getFullYear() + certDetails.validityYears)
    certificate.notBefore.value = notBefore
    certificate.notAfter.value = notAfter

    certificate.signatureAlgorithm.algorithmId = getSignatureAlgorithmOID(algorithm)
    await certificate.subjectPublicKeyInfo.importKey(publicKey)

    certificate.extensions = []
    const basicConstraints = new pkijs.BasicConstraints({ cA: false })
    certificate.extensions.push(
      new pkijs.Extension({
        extnID: '2.5.29.19',
        critical: true,
        extnValue: basicConstraints.toSchema().toBER(false),
      })
    )

    const keyUsageBits = new ArrayBuffer(1)
    new Uint8Array(keyUsageBits)[0] = 0xc0 // digitalSignature + nonRepudiation
    certificate.extensions.push(
      new pkijs.Extension({
        extnID: '2.5.29.15',
        critical: true,
        extnValue: new asn1js.BitString({ valueHex: keyUsageBits }).toBER(false),
      })
    )

    await certificate.sign(privateKey, 'SHA-256')

    const certificatePem = certificateToPem(certificate)
    const id = generateKeyId()
    const privateKeyJwk = await subtle.exportKey('jwk', privateKey)

    await KeyStore.saveKey(id, name, algorithm, privateKeyJwk, certificatePem, notBefore, notAfter, password)

    return {
      id,
      name,
      algorithm,
      privateKey,
      publicKey,
      certificate,
      certificatePem,
      createdAt: notBefore,
      expiresAt: notAfter,
    }
  },

  async listKeys(): Promise<StoredSigningKey[]> {
    const keys = KeyStore.listKeys()
    return keys.map((k) => ({
      id: k.id,
      name: k.name,
      algorithm: k.algorithm as AlgorithmType,
      certificatePem: k.certificate,
      createdAt: new Date(k.createdAt),
      expiresAt: new Date(k.expiresAt),
    }))
  },

  async getKey(id: string, password: string): Promise<SigningKey | null> {
    const subtle = getSubtle()
    const keyData = await KeyStore.getKey(id, password)
    if (!keyData) return null

    const certificate = pemToCertificate(keyData.certificate)
    const algorithmParams = getAlgorithmParams(keyData.algorithm as AlgorithmType)
    const privateKey = await subtle.importKey('jwk', keyData.privateKeyJwk, algorithmParams, true, ['sign'])
    const publicKey = (await certificate.getPublicKey()) as CryptoKey

    return {
      id,
      name: keyData.name,
      algorithm: keyData.algorithm as AlgorithmType,
      privateKey,
      publicKey,
      certificate,
      certificatePem: keyData.certificate,
      createdAt: certificate.notBefore.value,
      expiresAt: certificate.notAfter.value,
    }
  },

  async deleteKey(id: string): Promise<void> {
    KeyStore.deleteKey(id)
  },

  /**
   * Export as PKCS#12 DER bytes. Caller writes to file via react-native-fs.
   */
  async exportP12(id: string, password: string, exportPassword: string): Promise<Uint8Array> {
    const subtle = getSubtle()
    const key = await this.getKey(id, password)
    if (!key) throw new Error('Key not found or invalid password')

    const pkcs12 = new pkijs.PFX({
      parsedValue: {
        integrityMode: 0,
        authenticatedSafe: new pkijs.AuthenticatedSafe({
          parsedValue: { safeContents: [] },
        }),
      },
    })

    const certSafeBag = new pkijs.SafeBag({
      bagId: '1.2.840.113549.1.12.10.1.3',
      bagValue: new pkijs.CertBag({ parsedValue: key.certificate }),
    })
    const certSafeContents = new pkijs.SafeContents({ safeBags: [certSafeBag] })

    const privateKeyPkcs8 = await subtle.exportKey('pkcs8', key.privateKey)
    const keySafeBag = new pkijs.SafeBag({
      bagId: '1.2.840.113549.1.12.10.1.2',
      bagValue: new pkijs.PKCS8ShroudedKeyBag({
        parsedValue: pkijs.PrivateKeyInfo.fromBER(privateKeyPkcs8 as ArrayBuffer),
      }),
    })
    await (keySafeBag.bagValue as pkijs.PKCS8ShroudedKeyBag).makeInternalValues({
      password: pvutils.stringToArrayBuffer(exportPassword),
      contentEncryptionAlgorithm: { name: 'AES-CBC', length: 256 } as unknown as pkijs.ContentEncryptionAlgorithm,
      hmacHashAlgorithm: 'SHA-256',
      iterationCount: 100000,
    })
    const keySafeContents = new pkijs.SafeContents({ safeBags: [keySafeBag] })

    pkcs12.parsedValue!.authenticatedSafe!.parsedValue!.safeContents = [
      { privacyMode: 0, value: certSafeContents },
      { privacyMode: 1, value: keySafeContents },
    ]

    await pkcs12.parsedValue!.authenticatedSafe!.makeInternalValues({
      safeContents: [
        {},
        {
          password: pvutils.stringToArrayBuffer(exportPassword),
          contentEncryptionAlgorithm: { name: 'AES-CBC', length: 256 },
          hmacHashAlgorithm: 'SHA-256',
          iterationCount: 100000,
        },
      ],
    })

    await pkcs12.makeInternalValues({
      password: pvutils.stringToArrayBuffer(exportPassword),
      iterations: 100000,
      pbkdf2HashAlgorithm: 'SHA-256',
      hmacHashAlgorithm: 'SHA-256',
    })

    const der = pkcs12.toSchema().toBER(false)
    return new Uint8Array(der)
  },

  /**
   * Import a PKCS#12 from raw DER bytes (read by caller via react-native-fs).
   */
  async importP12(
    p12Bytes: Uint8Array,
    filePassword: string,
    storePassword: string,
    name?: string
  ): Promise<SigningKey> {
    const subtle = getSubtle()
    const ab = p12Bytes.buffer.slice(p12Bytes.byteOffset, p12Bytes.byteOffset + p12Bytes.byteLength) as ArrayBuffer
    const asn1 = asn1js.fromBER(ab)
    if (asn1.offset === -1) throw new Error('Invalid PKCS#12 file format')

    const pkcs12 = new pkijs.PFX({ schema: asn1.result })
    await pkcs12.parseInternalValues({ password: pvutils.stringToArrayBuffer(filePassword) })

    let certificate: pkijs.Certificate | null = null
    let privateKeyInfo: pkijs.PrivateKeyInfo | null = null

    const authenticatedSafe = pkcs12.parsedValue?.authenticatedSafe
    if (!authenticatedSafe?.parsedValue?.safeContents) throw new Error('Invalid PKCS#12 structure')

    for (const safeContent of authenticatedSafe.parsedValue.safeContents) {
      if (!safeContent.value?.safeBags) continue
      for (const safeBag of safeContent.value.safeBags) {
        if (safeBag.bagId === '1.2.840.113549.1.12.10.1.3') {
          const certBag = safeBag.bagValue as pkijs.CertBag
          if (certBag.parsedValue instanceof pkijs.Certificate) certificate = certBag.parsedValue
        } else if (safeBag.bagId === '1.2.840.113549.1.12.10.1.2') {
          const keyBag = safeBag.bagValue as pkijs.PKCS8ShroudedKeyBag
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (keyBag as any).parseInternalValues({ password: pvutils.stringToArrayBuffer(filePassword) })
          privateKeyInfo = keyBag.parsedValue ?? null
        } else if (safeBag.bagId === '1.2.840.113549.1.12.10.1.1') {
          privateKeyInfo = safeBag.bagValue as pkijs.PrivateKeyInfo
        }
      }
    }

    if (!certificate) throw new Error('No certificate found in PKCS#12 file')
    if (!privateKeyInfo) throw new Error('No private key found in PKCS#12 file')

    const publicKeyAlgorithm = certificate.subjectPublicKeyInfo.algorithm.algorithmId
    let algorithm: AlgorithmType
    let importAlgorithm: RsaHashedImportParams | EcKeyImportParams

    if (publicKeyAlgorithm === '1.2.840.113549.1.1.1') {
      const modulus = (certificate.subjectPublicKeyInfo.parsedKey as pkijs.RSAPublicKey).modulus
      const keySize = modulus.valueBlock.valueHexView.length * 8
      algorithm = keySize >= 4096 ? 'RSA-4096' : 'RSA-2048'
      importAlgorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
    } else if (publicKeyAlgorithm === '1.2.840.10045.2.1') {
      algorithm = 'ECDSA-P256'
      importAlgorithm = { name: 'ECDSA', namedCurve: 'P-256' }
    } else {
      throw new Error('Unsupported key algorithm')
    }

    const privateKeyDer = privateKeyInfo.toSchema().toBER(false)
    const privateKey = await subtle.importKey('pkcs8', privateKeyDer, importAlgorithm, true, ['sign'])
    const publicKey = (await certificate.getPublicKey()) as CryptoKey

    const certificatePem = certificateToPem(certificate)
    const id = generateKeyId()
    const keyName = name || `Imported Key ${new Date().toLocaleDateString()}`
    const privateKeyJwk = await subtle.exportKey('jwk', privateKey)

    await KeyStore.saveKey(
      id,
      keyName,
      algorithm,
      privateKeyJwk,
      certificatePem,
      certificate.notBefore.value,
      certificate.notAfter.value,
      storePassword
    )

    return {
      id,
      name: keyName,
      algorithm,
      privateKey,
      publicKey,
      certificate,
      certificatePem,
      createdAt: certificate.notBefore.value,
      expiresAt: certificate.notAfter.value,
    }
  },

  async hasKeys(): Promise<boolean> {
    return KeyStore.hasKeys()
  },

  async clearAll(): Promise<void> {
    KeyStore.clearAll()
  },

  parseCertificateDetails(pem: string): {
    commonName?: string
    organization?: string
    email?: string
    validFrom: Date
    validTo: Date
    issuer: string
    subject: string
  } {
    const certificate = pemToCertificate(pem)
    const getAttr = (typesAndValues: pkijs.AttributeTypeAndValue[], oid: string): string | undefined => {
      const attr = typesAndValues.find((tv) => tv.type === oid)
      if (attr && attr.value) {
        return (attr.value as asn1js.Utf8String | asn1js.PrintableString | asn1js.IA5String).valueBlock?.value
      }
      return undefined
    }
    const formatDN = (typesAndValues: pkijs.AttributeTypeAndValue[]): string => {
      const parts: string[] = []
      const cn = getAttr(typesAndValues, '2.5.4.3')
      const o = getAttr(typesAndValues, '2.5.4.10')
      const ou = getAttr(typesAndValues, '2.5.4.11')
      const c = getAttr(typesAndValues, '2.5.4.6')
      const email = getAttr(typesAndValues, '1.2.840.113549.1.9.1')
      if (cn) parts.push(`CN=${cn}`)
      if (o) parts.push(`O=${o}`)
      if (ou) parts.push(`OU=${ou}`)
      if (c) parts.push(`C=${c}`)
      if (email) parts.push(`E=${email}`)
      return parts.join(', ')
    }
    return {
      commonName: getAttr(certificate.subject.typesAndValues, '2.5.4.3'),
      organization: getAttr(certificate.subject.typesAndValues, '2.5.4.10'),
      email: getAttr(certificate.subject.typesAndValues, '1.2.840.113549.1.9.1'),
      validFrom: certificate.notBefore.value,
      validTo: certificate.notAfter.value,
      issuer: formatDN(certificate.issuer.typesAndValues),
      subject: formatDN(certificate.subject.typesAndValues),
    }
  },
}
