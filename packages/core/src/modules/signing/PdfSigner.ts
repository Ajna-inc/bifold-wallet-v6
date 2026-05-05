// Mobile port of frontend/lib/signing/PdfSigner.ts. PAdES detached PKCS#7
// signature with 8192-byte hex placeholder, identical to the web implementation
// so signed PDFs interop with the server's verifier.
import { PDFDocument, PDFName, PDFHexString, PDFString, PDFArray, PDFNumber, PDFDict, PDFRef } from 'pdf-lib'
import * as pkijs from 'pkijs'
import * as asn1js from 'asn1js'

import { ensureCryptoEngine, getSubtle } from './webcrypto'
import type { SigningKey } from './KeyManager'

ensureCryptoEngine()

export interface SignOptions {
  reason?: string
  location?: string
  contactInfo?: string
  signatureFieldName?: string
}

export interface SignatureInfo {
  signerName: string
  reason?: string
  location?: string
  signingTime: Date
  certificate: {
    subject: string
    issuer: string
    validFrom: Date
    validTo: Date
  }
  isValid: boolean
  validationMessage: string
}

const SIGNATURE_PLACEHOLDER_SIZE = 8192

async function createPkcs7SignedData(
  dataToSign: Uint8Array,
  privateKey: CryptoKey,
  certificate: pkijs.Certificate,
  algorithm: string
): Promise<ArrayBuffer> {
  const subtle = getSubtle()
  const cmsSigned = new pkijs.SignedData({
    version: 1,
    encapContentInfo: new pkijs.EncapsulatedContentInfo({
      eContentType: '1.2.840.113549.1.7.1',
    }),
    signerInfos: [
      new pkijs.SignerInfo({
        version: 1,
        sid: new pkijs.IssuerAndSerialNumber({
          issuer: certificate.issuer,
          serialNumber: certificate.serialNumber,
        }),
      }),
    ],
    certificates: [certificate],
  })

  const hashOid = '2.16.840.1.101.3.4.2.1' // SHA-256
  cmsSigned.digestAlgorithms = [new pkijs.AlgorithmIdentifier({ algorithmId: hashOid })]
  cmsSigned.signerInfos[0].digestAlgorithm = new pkijs.AlgorithmIdentifier({ algorithmId: hashOid })

  if (algorithm.startsWith('RSA')) {
    cmsSigned.signerInfos[0].signatureAlgorithm = new pkijs.AlgorithmIdentifier({
      algorithmId: '1.2.840.113549.1.1.11',
    })
  } else {
    cmsSigned.signerInfos[0].signatureAlgorithm = new pkijs.AlgorithmIdentifier({
      algorithmId: '1.2.840.10045.4.3.2',
    })
  }

  const signingTime = new Date()
  cmsSigned.signerInfos[0].signedAttrs = new pkijs.SignedAndUnsignedAttributes({
    type: 0,
    attributes: [
      new pkijs.Attribute({
        type: '1.2.840.113549.1.9.3',
        values: [new asn1js.ObjectIdentifier({ value: '1.2.840.113549.1.7.1' })],
      }),
      new pkijs.Attribute({
        type: '1.2.840.113549.1.9.5',
        values: [new asn1js.UTCTime({ valueDate: signingTime })],
      }),
      new pkijs.Attribute({
        type: '1.2.840.113549.1.9.4',
        values: [new asn1js.OctetString({ valueHex: new ArrayBuffer(0) })],
      }),
    ],
  })

  const dataBuffer = dataToSign.buffer.slice(
    dataToSign.byteOffset,
    dataToSign.byteOffset + dataToSign.byteLength
  ) as ArrayBuffer
  const hashBuffer = await subtle.digest('SHA-256', dataBuffer)

  cmsSigned.signerInfos[0].signedAttrs!.attributes[2].values = [new asn1js.OctetString({ valueHex: hashBuffer })]

  const signedAttrsData = cmsSigned.signerInfos[0].signedAttrs!.toSchema().toBER(false)

  let signature: ArrayBuffer
  if (algorithm.startsWith('RSA')) {
    signature = await subtle.sign({ name: 'RSASSA-PKCS1-v1_5' }, privateKey, signedAttrsData)
  } else {
    signature = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, signedAttrsData)
    // r||s → ASN.1 SEQUENCE (INTEGER, INTEGER)
    const r = new Uint8Array(signature.slice(0, 32))
    const s = new Uint8Array(signature.slice(32))
    const ecdsaSig = new asn1js.Sequence({
      value: [new asn1js.Integer({ valueHex: r.buffer }), new asn1js.Integer({ valueHex: s.buffer })],
    })
    signature = ecdsaSig.toBER(false)
  }

  cmsSigned.signerInfos[0].signature = new asn1js.OctetString({ valueHex: signature })

  const contentInfo = new pkijs.ContentInfo({
    contentType: '1.2.840.113549.1.7.2',
    content: cmsSigned.toSchema(true),
  })
  return contentInfo.toSchema().toBER(false)
}

function findByteRanges(pdfBytes: Uint8Array, contentsOffset: number, signatureLength: number): number[] {
  return [0, contentsOffset, contentsOffset + signatureLength, pdfBytes.length - (contentsOffset + signatureLength)]
}

function formatPdfDate(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  const seconds = pad(date.getSeconds())
  const offset = -date.getTimezoneOffset()
  const offsetSign = offset >= 0 ? '+' : '-'
  const offsetHours = pad(Math.floor(Math.abs(offset) / 60))
  const offsetMinutes = pad(Math.abs(offset) % 60)
  return `D:${year}${month}${day}${hours}${minutes}${seconds}${offsetSign}${offsetHours}'${offsetMinutes}'`
}

export const PdfSigner = {
  async signPdf(pdfBytes: Uint8Array, signingKey: SigningKey, options: SignOptions = {}): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false })
    const context = pdfDoc.context

    const signatureDict = context.obj({
      Type: PDFName.of('Sig'),
      Filter: PDFName.of('Adobe.PPKLite'),
      SubFilter: PDFName.of('adbe.pkcs7.detached'),
      ByteRange: PDFArray.withContext(context),
      Contents: PDFHexString.of('0'.repeat(SIGNATURE_PLACEHOLDER_SIZE * 2)),
      Reason: options.reason ? PDFString.of(options.reason) : undefined,
      Location: options.location ? PDFString.of(options.location) : undefined,
      ContactInfo: options.contactInfo ? PDFString.of(options.contactInfo) : undefined,
      M: PDFString.of(formatPdfDate(new Date())),
      Name: PDFString.of(signingKey.name),
    })
    const signatureDictRef = context.register(signatureDict)

    const signatureFieldDict = context.obj({
      FT: PDFName.of('Sig'),
      T: PDFString.of(options.signatureFieldName || 'Signature1'),
      V: signatureDictRef,
      Ff: PDFNumber.of(0),
    })
    const signatureFieldRef = context.register(signatureFieldDict)

    const catalog = pdfDoc.catalog
    let acroForm = catalog.lookup(PDFName.of('AcroForm')) as PDFDict | undefined
    if (!acroForm) {
      acroForm = context.obj({
        Fields: PDFArray.withContext(context),
        SigFlags: PDFNumber.of(3),
      })
      catalog.set(PDFName.of('AcroForm'), acroForm)
    } else if (!acroForm.has(PDFName.of('SigFlags'))) {
      acroForm.set(PDFName.of('SigFlags'), PDFNumber.of(3))
    }
    let fields = acroForm.lookup(PDFName.of('Fields')) as PDFArray | undefined
    if (!fields) {
      fields = PDFArray.withContext(context)
      acroForm.set(PDFName.of('Fields'), fields)
    }
    fields.push(signatureFieldRef)

    let savedPdf = await pdfDoc.save({ useObjectStreams: false })

    const pdfString = new TextDecoder('latin1').decode(savedPdf)
    const contentsMatch = pdfString.match(/\/Contents\s*<([0]+)>/)
    if (!contentsMatch) throw new Error('Could not find signature placeholder in PDF')

    const contentsStart = pdfString.indexOf(contentsMatch[0]) + '/Contents '.length
    const contentsHexStart = contentsStart + 1
    const byteRanges = findByteRanges(savedPdf, contentsHexStart, SIGNATURE_PLACEHOLDER_SIZE * 2 + 2)

    const byteRangeArray = context.obj([
      PDFNumber.of(byteRanges[0]),
      PDFNumber.of(byteRanges[1]),
      PDFNumber.of(byteRanges[2]),
      PDFNumber.of(byteRanges[3]),
    ])
    signatureDict.set(PDFName.of('ByteRange'), byteRangeArray)

    savedPdf = await pdfDoc.save({ useObjectStreams: false })

    const bytesToSign = new Uint8Array(byteRanges[1] + byteRanges[3])
    bytesToSign.set(savedPdf.slice(byteRanges[0], byteRanges[0] + byteRanges[1]), 0)
    bytesToSign.set(savedPdf.slice(byteRanges[2], byteRanges[2] + byteRanges[3]), byteRanges[1])

    const pkcs7Der = await createPkcs7SignedData(
      bytesToSign,
      signingKey.privateKey,
      signingKey.certificate,
      signingKey.algorithm
    )

    const pkcs7Hex = Array.from(new Uint8Array(pkcs7Der))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()

    if (pkcs7Hex.length > SIGNATURE_PLACEHOLDER_SIZE * 2) throw new Error('Signature too large for placeholder')
    const padded = pkcs7Hex.padEnd(SIGNATURE_PLACEHOLDER_SIZE * 2, '0')

    const finalPdf = new Uint8Array(savedPdf.length)
    finalPdf.set(savedPdf)

    const pdfStr = new TextDecoder('latin1').decode(finalPdf)
    const placeholderMatch = pdfStr.match(/\/Contents\s*<([0]+)>/)
    if (placeholderMatch) {
      const placeholderStart = pdfStr.indexOf('<' + placeholderMatch[1] + '>') + 1
      const encoder = new TextEncoder()
      const sigBytes = encoder.encode(padded)
      for (let i = 0; i < sigBytes.length; i++) finalPdf[placeholderStart + i] = sigBytes[i]
    }

    return finalPdf
  },

  async verifySignature(pdfBytes: Uint8Array): Promise<SignatureInfo | null> {
    try {
      const pdfDoc = await PDFDocument.load(pdfBytes)
      const catalog = pdfDoc.catalog
      const acroForm = catalog.lookup(PDFName.of('AcroForm')) as PDFDict | undefined
      if (!acroForm) return null
      const fields = acroForm.lookup(PDFName.of('Fields')) as PDFArray | undefined
      if (!fields) return null

      for (let i = 0; i < fields.size(); i++) {
        const fieldRef = fields.get(i) as PDFRef
        const field = pdfDoc.context.lookup(fieldRef) as PDFDict
        const ft = field.lookup(PDFName.of('FT'))
        if (ft && (ft as PDFName).asString() === '/Sig') {
          const sigDict = field.lookup(PDFName.of('V')) as PDFDict
          if (!sigDict) continue
          const contentsObj = sigDict.lookup(PDFName.of('Contents'))
          if (!contentsObj) continue
          const contents = (contentsObj as PDFHexString).asBytes()
          const contentsBuffer = contents.buffer.slice(
            contents.byteOffset,
            contents.byteOffset + contents.byteLength
          ) as ArrayBuffer

          const asn1 = asn1js.fromBER(contentsBuffer)
          if (asn1.offset === -1) {
            return makeInvalid('Invalid PKCS#7 structure')
          }
          const contentInfo = new pkijs.ContentInfo({ schema: asn1.result })
          const signedData = new pkijs.SignedData({ schema: contentInfo.content })
          const cert = signedData.certificates?.[0] as pkijs.Certificate | undefined
          if (!cert) return makeInvalid('No certificate in signature')

          const getCN = (tvs: pkijs.AttributeTypeAndValue[]): string => {
            const cn = tvs.find((tv) => tv.type === '2.5.4.3')
            if (cn?.value) return (cn.value as asn1js.Utf8String).valueBlock?.value || 'Unknown'
            return 'Unknown'
          }
          const formatDN = (tvs: pkijs.AttributeTypeAndValue[]): string => {
            const parts: string[] = []
            for (const tv of tvs) {
              const v = (tv.value as asn1js.Utf8String | asn1js.PrintableString).valueBlock?.value
              if (!v) continue
              if (tv.type === '2.5.4.3') parts.push(`CN=${v}`)
              else if (tv.type === '2.5.4.10') parts.push(`O=${v}`)
              else if (tv.type === '2.5.4.6') parts.push(`C=${v}`)
            }
            return parts.join(', ')
          }

          let signingTime = new Date()
          const signerInfo = signedData.signerInfos[0]
          if (signerInfo.signedAttrs) {
            const t = signerInfo.signedAttrs.attributes.find((a) => a.type === '1.2.840.113549.1.9.5')
            if (t && t.values[0]) signingTime = (t.values[0] as asn1js.UTCTime).toDate()
          }

          const reasonObj = sigDict.lookup(PDFName.of('Reason'))
          const locationObj = sigDict.lookup(PDFName.of('Location'))

          return {
            signerName: getCN(cert.subject.typesAndValues),
            reason: reasonObj ? (reasonObj as PDFString).asString() : undefined,
            location: locationObj ? (locationObj as PDFString).asString() : undefined,
            signingTime,
            certificate: {
              subject: formatDN(cert.subject.typesAndValues),
              issuer: formatDN(cert.issuer.typesAndValues),
              validFrom: cert.notBefore.value,
              validTo: cert.notAfter.value,
            },
            isValid: true,
            validationMessage: 'Signature structure is valid (self-signed certificate)',
          }
        }
      }
      return null
    } catch (error) {
      return {
        signerName: 'Unknown',
        signingTime: new Date(),
        certificate: { subject: 'Unknown', issuer: 'Unknown', validFrom: new Date(), validTo: new Date() },
        isValid: false,
        validationMessage: `Error parsing signature: ${error instanceof Error ? error.message : 'Unknown error'}`,
      }
    }
  },
}

function makeInvalid(msg: string): SignatureInfo {
  return {
    signerName: 'Unknown',
    signingTime: new Date(),
    certificate: { subject: 'Unknown', issuer: 'Unknown', validFrom: new Date(), validTo: new Date() },
    isValid: false,
    validationMessage: msg,
  }
}
