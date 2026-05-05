import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StackScreenProps } from '@react-navigation/stack'

import {
  ESSIScreen,
  ESSIButton,
  ESSISurface,
  ESSISectionLabel,
  ESSIChip,
  ESSIIcon,
  ESSITopIconButton,
} from '../../components/essi'
import { SchemaFieldRenderer } from '../../components/essi/blocks/SchemaFieldRenderer'
import { CalloutBlock } from '../../components/essi/blocks/CalloutBlock'
import { useWorkflowInstance, WorkflowAction, WorkflowUiHint } from '../../hooks/useWorkflowInstance'
import { useWorkflowEvents } from '../../hooks/useWorkflowEvents'
import { palette, spacing, typography } from '../../theme/essi'
import { testIdWithKey } from '../../utils/testable'
import { RootStackParams, Screens } from '../../types/navigators'

type Props = StackScreenProps<RootStackParams, Screens.WorkflowDetails>

// ── JSON Schema helpers (kept from original) ──

interface SchemaProperty {
  type: string
  title?: string
  description?: string
  properties?: Record<string, SchemaProperty>
  required?: string[]
  enum?: string[]
  format?: string
  'x-widget'?: string
  items?: { type: string; enum?: string[] }
}

interface FlatField {
  path: string[]
  key: string
  schema: SchemaProperty
  required: boolean
}

function flattenSchema(schema: SchemaProperty, path: string[] = [], requiredFields: string[] = []): FlatField[] {
  const fields: FlatField[] = []
  if (schema.type === 'object' && schema.properties) {
    const required = schema.required ?? []
    for (const [key, prop] of Object.entries(schema.properties)) {
      const newPath = [...path, key]
      if (prop.type === 'object' && prop.properties) {
        fields.push(...flattenSchema(prop, newPath, prop.required ?? []))
      } else {
        fields.push({ path: newPath, key, schema: prop, required: required.includes(key) })
      }
    }
  }
  return fields
}

function buildNestedObject(fields: FlatField[], values: Record<string, any>): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const field of fields) {
    const value = values[field.path.join('.')]
    if (value === undefined || value === '') continue
    let current: Record<string, unknown> = result
    for (let i = 0; i < field.path.length - 1; i++) {
      if (!current[field.path[i]]) current[field.path[i]] = {}
      current = current[field.path[i]] as Record<string, unknown>
    }
    current[field.path[field.path.length - 1]] = value
  }
  return result
}

function flattenContextForDisplay(context: Record<string, unknown>, prefix = ''): Array<{ label: string; value: string }> {
  const result: Array<{ label: string; value: string }> = []
  for (const [key, val] of Object.entries(context)) {
    if (key.startsWith('_')) continue
    const label = prefix ? `${prefix} ${key.replace(/([A-Z])/g, ' $1').trim()}` : key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()).trim()
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      result.push(...flattenContextForDisplay(val as Record<string, unknown>, label))
    } else if (val !== null && val !== undefined && val !== '') {
      result.push({ label, value: Array.isArray(val) ? val.join(', ') : String(val) })
    }
  }
  return result
}

// ── Main Screen ──

const ESSIWorkflowDetails: React.FC<Props> = ({ route, navigation }) => {
  const { instanceId } = route.params as { instanceId: string }
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [formValues, setFormValues] = useState<Record<string, any>>({})
  const scrollRef = useRef<ScrollView>(null)
  const insets = useSafeAreaInsets()

  const {
    instance, status, loading, error, refresh, advance, actions, uiHints,
    isComplete, uiProfile, pause, resume, cancel,
  } = useWorkflowInstance(instanceId)

  const workflowState = (status as any)?.state
  useEffect(() => { setFormValues({}) }, [workflowState])

  useWorkflowEvents({
    instanceId,
    onStateChanged: useCallback(() => refresh(), [refresh]),
    onStatusChanged: useCallback(() => refresh(), [refresh]),
    onCompleted: useCallback(() => refresh(), [refresh]),
  })


  const templateName = useMemo(() => {
    const id = (status as any)?.template_id ?? (instance as any)?.templateId ?? 'Workflow'
    return id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
  }, [status, instance])

  const currentState = useMemo(() => {
    const s = (status as any)?.state ?? 'Unknown'
    return s.replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
  }, [status])

  const statusValue = (status as any)?.status?.toLowerCase() ?? 'pending'
  const currentSection = (status as any)?.section ?? ''

  const statusChipConfig = useMemo(() => {
    switch (statusValue) {
      case 'awaiting_input': return { label: 'Action required', bg: palette.warnBgLight, color: palette.warnTextLight }
      case 'completed': case 'done': return { label: 'Completed', bg: palette.successBgLight, color: palette.successTextLight }
      case 'failed': case 'cancelled': return { label: statusValue, bg: palette.surface3, color: palette.textMuted as string }
      default: return { label: 'In progress', bg: palette.surface3, color: palette.textMuted as string }
    }
  }, [statusValue])

  const handleAction = useCallback(async (event: string, input?: Record<string, unknown>) => {
    setActionLoading(event)
    try { await advance(event, input) }
    catch (e) { Alert.alert('Action Failed', (e as Error).message) }
    finally { setActionLoading(null) }
  }, [advance])

  const handleFormChange = useCallback((key: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [key]: value }))
  }, [])

  const showWorkflowMenu = useCallback(() => {
    const opts: any[] = []
    if (statusValue === 'in_progress' || statusValue === 'awaiting_input') {
      opts.push({ text: 'Pause', onPress: () => pause().then(refresh) })
    }
    if (statusValue === 'paused') {
      opts.push({ text: 'Resume', onPress: () => resume().then(refresh) })
    }
    if (!isComplete && statusValue !== 'cancelled') {
      opts.push({ text: 'Cancel', style: 'destructive', onPress: () => cancel().then(refresh) })
    }
    opts.push({ text: 'Close', style: 'cancel' })
    Alert.alert('Workflow Actions', undefined, opts)
  }, [statusValue, isComplete, pause, resume, cancel, refresh])

  // ── Loading / Error ──
  if (loading && !status) {
    return (
      <ESSIScreen testID={testIdWithKey('WorkflowDetails')}>
        <View style={s.center}><ActivityIndicator size="large" color={palette.accent} /></View>
      </ESSIScreen>
    )
  }
  if (error || !status) {
    return (
      <ESSIScreen testID={testIdWithKey('WorkflowDetails')} noPad>
        <View style={[s.center, { padding: 16 }]}>
          <ESSIIcon name="warn" size={48} color={palette.danger} />
          <Text style={s.errorTitle}>Failed to load workflow</Text>
          <ESSIButton title="Retry" onPress={refresh} variant="ghost" />
        </View>
      </ESSIScreen>
    )
  }

  // ── Render form fields from a submit-button's input_schema ──
  const renderFormFields = (hint: WorkflowUiHint) => {
    const schema = (hint as any).input_schema
    if (!schema?.properties) return null
    const fields = flattenSchema(schema)
    return fields.map((f) => (
      <View key={f.path.join('.')} style={{ marginBottom: 14 }}>
        <SchemaFieldRenderer
          schema={f.schema as any}
          fieldKey={f.key}
          label={f.schema.title}
          required={f.required}
          value={formValues[f.path.join('.')]}
          onChange={(v) => handleFormChange(f.path.join('.'), v)}
        />
      </View>
    ))
  }

  // Check if the primary action form is valid
  const primaryHint = uiHints.find((h: WorkflowUiHint) => h.type === 'submit-button' && (h as any).input_schema)
  const primaryFields = primaryHint ? flattenSchema((primaryHint as any).input_schema) : []
  const isFormValid = primaryFields.filter((f) => f.required).every((f) => {
    const v = formValues[f.path.join('.')]
    return v !== undefined && v !== ''
  })

  const primaryAction = actions[0]
  const secondaryActions = actions.slice(1)

  return (
    <ESSIScreen testID={testIdWithKey('WorkflowDetails')} scrollable={false} noPad>
      {/* Header */}
      <View style={s.header}>
        <ESSITopIconButton icon="chevL" onPress={() => navigation.goBack()} />
        {!isComplete ? <ESSITopIconButton icon="more" onPress={showWorkflowMenu} /> : null}
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={insets.top + 60}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.body}>
            {/* Title area */}
            <Text style={s.overline}>Workflow</Text>
            <Text style={s.title}>{templateName}</Text>

            {/* Status chips */}
            <View style={s.chipsRow}>
              <ESSIChip label={statusChipConfig.label} bg={statusChipConfig.bg} color={statusChipConfig.color} />
              {uiProfile ? (
                <ESSIChip
                  label={`Your role: ${uiProfile === 'sender' ? 'Initiator' : 'Participant'}`}
                  bg={palette.surface3}
                  color={palette.textMuted as string}
                />
              ) : null}
            </View>

            {/* Step header */}
            {!isComplete && primaryAction ? (
              <View style={s.actionPanel}>
                <Text style={s.actionPanelStep}>
                  {currentSection ? `${currentSection} · ${currentState}` : currentState}
                </Text>
                <Text style={s.actionPanelTitle}>
                  {primaryAction.label || primaryAction.event.replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}
                </Text>

                {/* Render UI hint texts */}
                {uiHints.filter((h: WorkflowUiHint) => h.type === 'text').map((h: WorkflowUiHint, i: number) => (
                  <Text key={i} style={s.actionPanelDesc}>{h.text}</Text>
                ))}
              </View>
            ) : null}

            {/* Completion card */}
            {isComplete ? (
              <ESSISurface style={s.completeCard}>
                <View style={s.completeRow}>
                  <ESSIIcon name="check" size={24} color={palette.success} />
                  <Text style={s.completeText}>Workflow Complete</Text>
                </View>
              </ESSISurface>
            ) : null}

            {/* Form fields (from submit-button input_schema) */}
            {primaryHint ? (
              <View style={s.formSection}>
                {renderFormFields(primaryHint)}
              </View>
            ) : null}

            {/* CTA button — below form fields */}
            {!isComplete && primaryAction ? (
              <Pressable
                style={s.actionPanelCta}
                onPress={() => {
                  if (primaryHint && (primaryHint as any).input_schema) {
                    const input = buildNestedObject(primaryFields, formValues)
                    handleAction(primaryHint.event!, input)
                  } else {
                    handleAction(primaryAction.event)
                  }
                }}
                disabled={actionLoading !== null || (primaryHint && !isFormValid)}
              >
                <Text style={s.actionPanelCtaText}>
                  {actionLoading ? 'Processing...' : primaryAction.label || 'Continue'}
                </Text>
              </Pressable>
            ) : null}

            {/* Info callout from ui hints */}
            {uiHints.filter((h: WorkflowUiHint) => h.type === 'text' && (h.text?.includes('encrypted') || h.text?.includes('signed'))).map((h: WorkflowUiHint, i: number) => (
              <CalloutBlock key={i} text={h.text || ''} tone="info" />
            ))}

            {/* Context Data (collected info) */}
            {(status as any).context && Object.keys((status as any).context).length > 0 ? (
              <>
                <ESSISectionLabel label="Collected Information" style={s.sectionMargin} />
                <ESSISurface padding={0}>
                  {flattenContextForDisplay((status as any).context).map(({ label, value }, i, arr) => (
                    <View key={label} style={[s.contextRow, i < arr.length - 1 && s.contextBorder]}>
                      <Text style={s.contextKey}>{label}</Text>
                      <Text style={s.contextValue} numberOfLines={2}>{value}</Text>
                    </View>
                  ))}
                </ESSISurface>
              </>
            ) : null}

            {/* Secondary actions */}
            {secondaryActions.length > 0 ? (
              <View style={s.secondaryActions}>
                {secondaryActions.map((action: WorkflowAction) => (
                  <ESSIButton
                    key={action.key || action.event}
                    title={action.label || action.event.replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}
                    onPress={() => handleAction(action.event)}
                    variant="ghost"
                    loading={actionLoading === action.event}
                  />
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

    </ESSIScreen>
  )
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, paddingTop: 8, paddingBottom: 16,
  },
  scrollContent: { paddingBottom: 60 },
  body: { paddingHorizontal: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorTitle: { ...typography.bodyBold, color: palette.text, marginTop: 8 },
  // ── Title area ──
  overline: { ...typography.sectionLabel, color: palette.textMuted as string, marginBottom: 6 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.6, lineHeight: 32, color: palette.text, marginBottom: 12 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 22 },
  // ── Action panel (inverted) ──
  actionPanel: {
    padding: 18, borderRadius: 18,
    backgroundColor: palette.text, marginBottom: 22,
  },
  actionPanelStep: { fontSize: 11, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', color: palette.bg, opacity: 0.6, marginBottom: 6 },
  actionPanelTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, color: palette.bg, marginBottom: 6 },
  actionPanelDesc: { fontSize: 13, color: palette.bg, opacity: 0.7, lineHeight: 18, marginBottom: 12 },
  actionPanelCta: {
    width: '100%', padding: 13, borderRadius: 999,
    backgroundColor: palette.bg, alignItems: 'center',
  },
  actionPanelCtaText: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2, color: palette.text },
  // ── Complete ──
  completeCard: { marginBottom: 22 },
  completeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  completeText: { fontSize: 16, fontWeight: '600', color: palette.success },
  // ── Form ──
  formSection: { marginBottom: 16 },
  sectionMargin: { marginTop: 20 },
  // ── Context ──
  contextRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, paddingHorizontal: 14 },
  contextBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  contextKey: { fontSize: 13, color: palette.textMuted as string, flex: 1 },
  contextValue: { fontSize: 14, fontWeight: '500', color: palette.text, flex: 1, textAlign: 'right' },
  // ── Secondary actions ──
  secondaryActions: { gap: 8, marginTop: 16 },
})

export default ESSIWorkflowDetails
