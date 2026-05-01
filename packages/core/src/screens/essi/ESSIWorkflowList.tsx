import React, { useCallback, useMemo } from 'react'
import { View, Text, FlatList, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { WorkflowInstanceRecord } from '@ajna-inc/workflow'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIChip,
  ESSITopIconButton,
  ESSIButton,
} from '../../components/essi'
import type { IconName } from '../../components/essi'
import { useWorkflows } from '../../hooks/useWorkflows'
import { useNewWorkflowEvents } from '../../hooks/useWorkflowEvents'
import { palette, spacing, typography } from '../../theme/essi'
import { testIdWithKey } from '../../utils/testable'
import { Screens, Stacks } from '../../types/navigators'

// ── Status helpers ──

function getStatusChip(status: string): { label: string; bg: string; color: string } {
  switch (status?.toLowerCase()) {
    case 'awaiting_input':
      return { label: 'Action required', bg: palette.warnBgLight, color: palette.warnTextLight }
    case 'completed': case 'done':
      return { label: 'Completed', bg: palette.successBgLight, color: palette.successTextLight }
    case 'in_progress': case 'pending':
      return { label: 'In progress', bg: palette.surface3, color: palette.textMuted as string }
    case 'failed': case 'cancelled':
      return { label: status, bg: palette.surface3, color: palette.textMuted as string }
    default:
      return { label: status || 'Active', bg: palette.surface3, color: palette.textMuted as string }
  }
}

function getIconForTemplate(_templateId: string): IconName {
  const lower = _templateId.toLowerCase()
  if (lower.includes('onboard')) return 'users'
  if (lower.includes('pay') || lower.includes('invoice')) return 'money'
  if (lower.includes('sign')) return 'sign'
  if (lower.includes('verify') || lower.includes('proof')) return 'shield'
  if (lower.includes('issue') || lower.includes('credential')) return 'badge'
  return 'flow'
}

function formatTemplateName(id: string): string {
  return id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
}

// ── Main Screen ──

const ESSIWorkflowList: React.FC = () => {
  const navigation = useNavigation<any>()
  const { instances, loading, error, refresh } = useWorkflows()
  useNewWorkflowEvents(() => refresh())

  const actionCount = useMemo(
    () => instances.filter((w: any) => w.status === 'awaiting_input').length,
    [instances]
  )

  const completedCount = useMemo(
    () => instances.filter((w: any) => w.status === 'completed' || w.status === 'done').length,
    [instances]
  )

  // Simple weekly distribution for the bar chart (last 4 weeks)
  const weeklyBars = useMemo(() => {
    const now = Date.now()
    const weeks = [0, 0, 0, 0]
    instances.forEach((w: any) => {
      if (w.status === 'completed' || w.status === 'done') {
        const age = now - new Date(w.updatedAt || w.createdAt).getTime()
        const weekIdx = Math.min(3, Math.floor(age / (7 * 24 * 60 * 60 * 1000)))
        weeks[3 - weekIdx] = (weeks[3 - weekIdx] || 0) + 1
      }
    })
    const max = Math.max(1, ...weeks)
    return weeks.map((v) => v / max)
  }, [instances])

  const handlePress = useCallback(
    (instanceId: string) => {
      navigation.navigate(Screens.WorkflowDetails, { instanceId })
    },
    [navigation]
  )

  const handleScan = useCallback(() => {
    navigation.navigate(Stacks.ConnectStack, { screen: Screens.Scan })
  }, [navigation])

  const renderItem = useCallback(
    ({ item }: { item: WorkflowInstanceRecord }) => {
      const templateId = (item as any).templateId || ''
      const state = (item as any).state || ''
      const section = (item as any).section || ''
      const status = (item as any).status || 'pending'
      const chip = getStatusChip(status)
      const icon = getIconForTemplate(templateId)
      const name = formatTemplateName(templateId)
      const stateDisplay = state.replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())

      return (
        <ESSISurface onPress={() => handlePress(item.id)} style={styles.card}>
          <View style={styles.cardRow}>
            <View style={styles.cardIcon}>
              <ESSIIcon name={icon} size={16} color={palette.accentInk} />
            </View>
            <View style={styles.cardContent}>
              <View style={styles.cardChips}>
                <ESSIChip label={chip.label} bg={chip.bg} color={chip.color} />
              </View>
              <Text style={styles.cardTitle} numberOfLines={2}>{name}</Text>
              {stateDisplay ? (
                <Text style={styles.cardNext}>
                  Next: <Text style={styles.cardNextBold}>{stateDisplay}</Text>
                </Text>
              ) : null}
              <View style={styles.cardMeta}>
                <Text style={styles.cardMetaText}>
                  {section ? `${section} · ` : ''}
                  {new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </Text>
              </View>
            </View>
          </View>
        </ESSISurface>
      )
    },
    [handlePress]
  )

  return (
    <ESSIScreen testID={testIdWithKey('WorkflowList')} scrollable={false}>
      <ESSIPageTitle
        title="Workflows"
        subtitle={`${instances.length} active · ${actionCount} need you`}
        right={<ESSITopIconButton icon="plus" onPress={handleScan} />}
      />

      {/* Monthly stats bar chart */}
      {instances.length > 0 && (
        <ESSISurface style={styles.statsCard}>
          <View style={styles.statsHeader}>
            <Text style={styles.statsTitle}>This month</Text>
            <Text style={styles.statsCount}>{completedCount} completed</Text>
          </View>
          <View style={styles.barsRow}>
            {weeklyBars.map((h, i) => (
              <View key={i} style={styles.barCol}>
                <View style={[styles.bar, { height: Math.max(4, h * 40) }]} />
                <Text style={styles.barLabel}>{['W1', 'W2', 'W3', 'W4'][i]}</Text>
              </View>
            ))}
          </View>
        </ESSISurface>
      )}

      {loading && instances.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      ) : instances.length === 0 ? (
        <View style={styles.center}>
          <ESSIIcon name="flow" size={40} color={palette.textDim as string} />
          <Text style={styles.emptyTitle}>No workflows yet</Text>
          <Text style={styles.emptySub}>Scan a QR code to start a workflow with an organization</Text>
          <ESSIButton title="Scan QR" onPress={handleScan} variant="accent" icon={<ESSIIcon name="qr" size={16} color="#fff" />} />
        </View>
      ) : (
        <FlatList
          data={instances}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={palette.accent} />}
        />
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  statsCard: { marginBottom: 12 },
  statsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  statsTitle: { ...typography.caption, color: palette.textMuted as string, textTransform: 'uppercase', letterSpacing: 0.8 },
  statsCount: { ...typography.caption, color: palette.text },
  barsRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', height: 50 },
  barCol: { alignItems: 'center', gap: 4, flex: 1 },
  bar: { width: 20, borderRadius: 4, backgroundColor: palette.accent },
  barLabel: { fontSize: 10, color: palette.textDim as string },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 60 },
  emptyTitle: { ...typography.bodyBold, color: palette.text },
  emptySub: { ...typography.caption, color: palette.textMuted as string, textAlign: 'center', lineHeight: 20 },
  list: { paddingBottom: 40 },
  card: { marginBottom: 0 },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: palette.accentSoft,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  cardContent: { flex: 1, minWidth: 0 },
  cardChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  cardTitle: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2, lineHeight: 20, color: palette.text },
  cardNext: { fontSize: 12.5, color: palette.textMuted as string, marginTop: 4 },
  cardNextBold: { color: palette.text, fontWeight: '500' },
  cardMeta: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cardMetaText: { fontSize: 11, color: palette.textDim as string },
})

export default ESSIWorkflowList
