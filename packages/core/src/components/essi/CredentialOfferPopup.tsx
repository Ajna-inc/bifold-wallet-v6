import React, { useEffect, useState } from 'react'
import { Modal, View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native'
import { useAgent } from '@credo-ts/react-hooks'
import { useNavigation } from '@react-navigation/native'

import { palette, spacing, typography } from '../../theme/essi'
import { ESSIIcon } from './ESSIIcon'
import { Screens } from '../../types/navigators'
import { getEffectiveCredentialName } from '../../utils/credential'
import { getConnectionName } from '../../utils/helpers'
import type { BifoldAgent } from '../../utils/agent'

export type CredentialOfferPopupMode = 'offer' | 'incoming' | 'received'

interface Props {
  credentialRecordId: string
  mode: CredentialOfferPopupMode
  onClose: () => void
}

export const CredentialOfferPopup: React.FC<Props> = ({ credentialRecordId, mode, onClose }) => {
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const navigation = useNavigation<any>()

  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null)
  const [credential, setCredential] = useState<any | null>(null)
  const [previewAttrs, setPreviewAttrs] = useState<Array<{ name: string; value: string }>>([])
  const [issuerName, setIssuerName] = useState<string>('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!agent) return
      try {
        const rec: any = await (agent as any).credentials.getById(credentialRecordId)
        if (cancelled) return
        setCredential(rec)

        // Attribute extraction in order of reliability:
        //   1. credentialAttributes on the exchange record (offer preview)
        //   2. offer message credential_preview attributes
        //   3. format data attribute previews (offer)
        let attrs: Array<{ name: string; value: string }> = []
        if (Array.isArray(rec?.credentialAttributes) && rec.credentialAttributes.length > 0) {
          attrs = rec.credentialAttributes.map((a: any) => ({ name: a.name, value: String(a.value ?? '') }))
        }
        if (attrs.length === 0) {
          try {
            const offerMsg: any = await (agent as any).credentials.findOfferMessage(credentialRecordId)
            const previewAttributes =
              offerMsg?.credentialPreview?.attributes || offerMsg?.credential_preview?.attributes
            if (Array.isArray(previewAttributes)) {
              attrs = previewAttributes.map((a: any) => ({ name: a.name, value: String(a.value ?? '') }))
            }
          } catch { /* ignore */ }
        }
        if (attrs.length === 0) {
          try {
            const formatData: any = await (agent as any).credentials.getFormatData(credentialRecordId)
            const offerAttrs =
              formatData?.offer?.anoncreds?.credential_preview?.attributes ||
              formatData?.offerAttributes ||
              formatData?.offer?.indy?.credential_preview?.attributes
            if (Array.isArray(offerAttrs)) {
              attrs = offerAttrs.map((a: any) => ({ name: a.name, value: String(a.value ?? '') }))
            }
          } catch { /* ignore */ }
        }
        if (!cancelled) setPreviewAttrs(attrs)

        const connId = rec?.connectionId
        if (connId) {
          try {
            const conn: any = await (agent as any).connections.getById(connId)
            const name = getConnectionName(conn as any, undefined)
            setIssuerName(name && !/^[0-9a-f-]{36}$/i.test(name) ? name : (conn?.theirLabel || ''))
          } catch { /* ignore */ }
        }
      } catch { /* ignore */ }
    }
    load()
    return () => { cancelled = true }
  }, [agent, credentialRecordId])

  const handleAccept = async () => {
    if (!agent || busy) return
    setBusy('accept')
    try {
      if (mode === 'offer') {
        await (agent as any).credentials.acceptOffer({ credentialExchangeRecordId: credentialRecordId })
      }
      onClose()
    } catch (e) {
      setBusy(null)
    }
  }

  const handleDecline = async () => {
    if (!agent || busy) return
    setBusy('decline')
    try {
      if (mode === 'offer') {
        await (agent as any).credentials.declineOffer({ credentialExchangeRecordId: credentialRecordId })
      }
      onClose()
    } catch (e) {
      setBusy(null)
    }
  }

  const handleView = () => {
    onClose()
    navigation.navigate(Screens.ESSICredentialDetails as any, { credentialId: credentialRecordId })
  }

  const credName = credential ? (getEffectiveCredentialName(credential) || 'Credential') : 'Credential'
  const attrs = previewAttrs.slice(0, 6)
  const eyebrow =
    mode === 'offer' ? 'Credential offer' : mode === 'incoming' ? 'Credential incoming' : 'Credential received'

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => { /* swallow */ }}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <ESSIIcon name="badge" size={22} color={palette.accentInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>{eyebrow}</Text>
              <Text style={styles.title} numberOfLines={2}>{credName}</Text>
              {issuerName ? <Text style={styles.issuer} numberOfLines={1}>From {issuerName}</Text> : null}
            </View>
          </View>

          {attrs.length > 0 ? (
            <View style={styles.attrs}>
              {attrs.map((a, i) => (
                <View key={i} style={[styles.attrRow, i < attrs.length - 1 && styles.attrBorder]}>
                  <Text style={styles.attrName}>{a.name}</Text>
                  <Text style={styles.attrVal} numberOfLines={1}>{String(a.value)}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {mode === 'offer' ? (
            <View style={styles.actions}>
              <Pressable
                style={[styles.btn, styles.btnSecondary]}
                onPress={handleDecline}
                disabled={!!busy}
              >
                {busy === 'decline'
                  ? <ActivityIndicator color={palette.text} />
                  : <Text style={styles.btnSecondaryText}>Decline</Text>}
              </Pressable>
              <Pressable
                style={[styles.btn, styles.btnPrimary]}
                onPress={handleAccept}
                disabled={!!busy}
              >
                {busy === 'accept'
                  ? <ActivityIndicator color={palette.bg} />
                  : <Text style={styles.btnPrimaryText}>Accept</Text>}
              </Pressable>
            </View>
          ) : mode === 'incoming' ? (
            <View style={styles.actions}>
              <Pressable style={[styles.btn, styles.btnPrimary, { flex: 1 }]} onPress={onClose}>
                <Text style={styles.btnPrimaryText}>OK</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}>
              <Pressable style={[styles.btn, styles.btnSecondary]} onPress={onClose}>
                <Text style={styles.btnSecondaryText}>Dismiss</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnPrimary]} onPress={handleView}>
                <Text style={styles.btnPrimaryText}>View</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: palette.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingBottom: 28,
    gap: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.border as string,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.accentSoft,
  },
  eyebrow: {
    ...typography.sectionLabel,
    color: palette.textMuted as string,
    marginBottom: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: palette.text,
  },
  issuer: {
    fontSize: 12,
    color: palette.textMuted as string,
    marginTop: 2,
  },
  attrs: {
    backgroundColor: palette.surface as string,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  attrRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  attrBorder: {
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border as string,
  },
  attrName: {
    fontSize: 12,
    color: palette.textMuted as string,
    flex: 1,
  },
  attrVal: {
    fontSize: 13,
    fontWeight: '500',
    color: palette.text,
    flex: 1,
    textAlign: 'right',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.sm,
  },
  btn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: palette.text,
  },
  btnPrimaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: palette.bg,
  },
  btnSecondary: {
    backgroundColor: palette.surface3,
  },
  btnSecondaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: palette.text,
  },
})

export default CredentialOfferPopup
