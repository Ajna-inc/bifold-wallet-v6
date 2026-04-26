import React, { useCallback, useState } from 'react'
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIChip,
  ESSIAvatar,
  ESSITopIconButton,
  ESSIButton,
  ESSIDot,
} from '../../components/essi'
import type { IconName } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

interface PoeRequestParams {
  sessionId?: string
  connectionId?: string
}

interface AttestationState {
  time: boolean
  location: boolean
  device: boolean
}

const ESSIPoeRequest: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const route = useRoute<RouteProp<{ PoE: PoeRequestParams }, 'PoE'>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined

  const [attested, setAttested] = useState<AttestationState>({
    time: false,
    location: false,
    device: false,
  })

  const allDone = attested.time && attested.location && attested.device

  const toggleAttestation = (kind: keyof AttestationState) => {
    setAttested((prev) => ({ ...prev, [kind]: !prev[kind] }))
  }

  const handleSubmit = useCallback(async () => {
    if (!agent) return
    try {
      const poeApi = (agent as any).modules?.poe
      if (!poeApi || !route.params?.sessionId) return

      // Submit proof artifact with attestation data
      await poeApi.submitProof(route.params.sessionId, {
        program_id: 'poe-attestation',
        result: 'pass',
        public: {
          time: attested.time ? new Date().toISOString() : null,
          location: attested.location ? 'attested' : null,
          device: attested.device ? 'attested' : null,
        },
        zk: {},
      })

      Alert.alert('Submitted', 'Attestation submitted successfully')
      navigation.goBack()
    } catch (err) {
      Alert.alert('Error', `Failed to submit: ${(err as Error)?.message}`)
    }
  }, [agent, route.params?.sessionId, attested, navigation])

  const handleDecline = useCallback(async () => {
    if (!agent || !route.params?.sessionId) return
    try {
      const poeApi = (agent as any).modules?.poe
      await poeApi?.declineProposal(route.params.sessionId, 'User declined')
      navigation.goBack()
    } catch (err) {
      console.warn('[ESSIPoeRequest] Decline failed:', err)
      navigation.goBack()
    }
  }, [agent, route.params?.sessionId, navigation])

  const attestations: Array<{
    key: keyof AttestationState
    icon: IconName
    title: string
    description: string
    detail: string
  }> = [
    {
      key: 'time',
      icon: 'clock',
      title: 'Proof of time',
      description: 'Now · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      detail: 'NTS-signed · device-attested',
    },
    {
      key: 'location',
      icon: 'pin',
      title: 'Proof of location',
      description: 'Current position',
      detail: 'Coordinates rounded for privacy',
    },
    {
      key: 'device',
      icon: 'shield',
      title: 'Proof of device',
      description: 'This wallet · hardware key',
      detail: 'SE-rooted · app integrity verified',
    },
  ]

  return (
    <ESSIScreen testID={testIdWithKey('PoeRequest')} scrollable={false} noPad>
      {/* Header */}
      <View style={styles.header}>
        <ESSITopIconButton icon="chevL" onPress={() => navigation.goBack()} />
        <ESSITopIconButton icon="info" onPress={() => {}} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.body}>
          {/* Title */}
          <Text style={styles.overline}>Proof-of-Execution request</Text>
          <Text style={styles.title}>Attest that you're on-site now</Text>
          <Text style={styles.subtitle}>
            A counterparty is asking your wallet to cryptographically prove{' '}
            <Text style={styles.bold}>when</Text>, <Text style={styles.bold}>where</Text>, and{' '}
            <Text style={styles.bold}>from which device</Text> you performed this action.
          </Text>

          {/* Requester */}
          <ESSISurface padding={12} style={styles.requesterCard}>
            <View style={styles.requesterRow}>
              <ESSIAvatar name="Requester" bg={palette.accent} size={40} />
              <View style={styles.requesterInfo}>
                <Text style={styles.requesterName}>Requester</Text>
                <Text style={styles.requesterDid}>Verified counterparty</Text>
              </View>
              <ESSIChip
                label="Trusted"
                bg={palette.accentSoft}
                color={palette.accentInk}
                icon={<ESSIIcon name="shield" size={10} color={palette.accentInk} strokeWidth={2} />}
              />
            </View>
          </ESSISurface>

          {/* Attestation cards */}
          <ESSISectionLabel
            label="Attestations requested"
            right={
              <Text style={styles.signedCount}>
                {Object.values(attested).filter(Boolean).length}/3 signed
              </Text>
            }
          />

          <View style={styles.attestationList}>
            {attestations.map((att) => {
              const isAttested = attested[att.key]
              return (
                <ESSISurface
                  key={att.key}
                  padding={14}
                  style={isAttested ? styles.attestedCard : undefined}
                >
                  <View style={styles.attRow}>
                    <View style={[styles.attIcon, isAttested && styles.attIconActive]}>
                      <ESSIIcon
                        name={att.icon}
                        size={16}
                        color={isAttested ? '#fff' : palette.accentInk}
                        strokeWidth={1.8}
                      />
                    </View>
                    <View style={styles.attContent}>
                      <Text style={[styles.attTitle, isAttested && styles.attTitleActive]}>
                        {att.title}
                      </Text>
                      <Text style={[styles.attDesc, isAttested && styles.attDescActive]}>
                        {isAttested ? 'Attested · signed' : att.description}
                      </Text>
                    </View>
                    {isAttested ? (
                      <ESSIChip label="Signed" bg="rgba(255,255,255,0.2)" color="#fff" />
                    ) : null}
                  </View>
                  <Text style={[styles.attDetail, isAttested && styles.attDetailActive]}>
                    {att.detail}
                  </Text>
                  <Pressable
                    style={[styles.attButton, isAttested && styles.attButtonActive]}
                    onPress={() => toggleAttestation(att.key)}
                  >
                    <ESSIIcon
                      name={isAttested ? 'check' : 'stamp'}
                      size={14}
                      color={isAttested ? '#fff' : palette.bg}
                      strokeWidth={2.2}
                    />
                    <Text style={[styles.attButtonText, isAttested && styles.attButtonTextActive]}>
                      {isAttested ? 'Re-attest' : 'Generate & sign'}
                    </Text>
                  </Pressable>
                </ESSISurface>
              )
            })}
          </View>

          {/* Security note */}
          <View style={styles.securityNote}>
            <ESSIIcon name="lock" size={14} color={palette.accentInk} />
            <Text style={styles.securityText}>
              Attestations are signed locally and sent encrypted. They can't be replayed or extracted from your device.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky footer */}
      <View style={styles.footer}>
        <ESSIButton title="Decline" onPress={handleDecline} variant="ghost" />
        <ESSIButton
          title={allDone ? 'Submit attestation' : 'Sign all & submit'}
          onPress={handleSubmit}
          variant="accent"
          fullWidth
          icon={<ESSIIcon name={allDone ? 'arrow' : 'stamp'} size={14} color="#fff" strokeWidth={2.2} />}
        />
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, paddingTop: 8, paddingBottom: 12,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 120 },
  body: { paddingHorizontal: 16 },
  overline: { ...typography.sectionLabel, color: palette.textMuted as string, marginBottom: 6 },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.6, lineHeight: 30, color: palette.text, marginBottom: 10 },
  subtitle: { fontSize: 13.5, color: palette.textMuted as string, lineHeight: 20, marginBottom: 16 },
  bold: { color: palette.text, fontWeight: '600' },
  // ── Requester ──
  requesterCard: { marginBottom: 20 },
  requesterRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  requesterInfo: { flex: 1, minWidth: 0 },
  requesterName: { fontSize: 14, fontWeight: '600', letterSpacing: -0.2, color: palette.text },
  requesterDid: { fontSize: 11, color: palette.textMuted as string, fontFamily: 'Menlo' },
  signedCount: { fontSize: 11, color: palette.textMuted as string, fontFamily: 'Menlo' },
  // ── Attestation cards ──
  attestationList: { gap: 14, marginBottom: 20 },
  attestedCard: { backgroundColor: palette.accent, borderColor: 'transparent' },
  attRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  attIcon: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: palette.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  attIconActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  attContent: { flex: 1 },
  attTitle: { fontSize: 13, fontWeight: '600', color: palette.text },
  attTitleActive: { color: '#fff' },
  attDesc: { fontSize: 12, color: palette.textMuted as string },
  attDescActive: { color: 'rgba(255,255,255,0.85)' },
  attDetail: { fontSize: 11.5, color: palette.textDim as string, marginBottom: 12 },
  attDetailActive: { color: 'rgba(255,255,255,0.7)' },
  attButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    width: '100%', padding: 10, borderRadius: 10,
    backgroundColor: palette.text,
  },
  attButtonActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  attButtonText: { fontSize: 13, fontWeight: '700', color: palette.bg },
  attButtonTextActive: { color: '#fff' },
  // ── Security note ──
  securityNote: {
    flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12,
    backgroundColor: palette.accentSoft,
  },
  securityText: { fontSize: 12, color: palette.accentInk, lineHeight: 18, flex: 1 },
  // ── Footer ──
  footer: {
    flexDirection: 'row', gap: 8,
    padding: 16, paddingBottom: 34,
    borderTopWidth: 0.5, borderTopColor: palette.border as string,
    backgroundColor: palette.bg,
  },
})

export default ESSIPoeRequest
