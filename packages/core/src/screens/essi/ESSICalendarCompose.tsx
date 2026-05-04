import React, { useCallback, useState } from 'react'
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView, Alert, Platform } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'
import { useConnections } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIAvatar,
  ESSIChip,
  ESSIButton,
} from '../../components/essi'
import { palette, typography } from '../../theme/essi'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

type Mode = 'fixed' | 'poll'

interface TimeOption {
  id: string
  date: string
  startTime: string
  endTime: string
}

const ESSICalendarCompose: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const { records: connectionRecords } = useConnections()

  const [mode, setMode] = useState<Mode>('fixed')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null)
  const [timeOptions, setTimeOptions] = useState<TimeOption[]>([
    { id: '1', date: '', startTime: '', endTime: '' },
  ])
  const [sending, setSending] = useState(false)

  const completedConnections = (connectionRecords || []).filter((c: any) => c.state === 'completed')

  const addTimeOption = () => {
    setTimeOptions((prev) => [...prev, { id: String(Date.now()), date: '', startTime: '', endTime: '' }])
  }

  const removeTimeOption = (id: string) => {
    setTimeOptions((prev) => prev.filter((o) => o.id !== id))
  }

  const updateTimeOption = (id: string, field: keyof TimeOption, value: string) => {
    setTimeOptions((prev) => prev.map((o) => (o.id === id ? { ...o, [field]: value } : o)))
  }

  const handleSend = useCallback(async () => {
    if (!agent || !selectedConnectionId || !title.trim()) {
      Alert.alert('Missing fields', 'Please fill in the title and select a contact.')
      return
    }

    const calendarApi = (agent as any).modules?.calendar
    if (!calendarApi) { Alert.alert('Error', 'Calendar module not available'); return }

    setSending(true)
    try {
      const dids = await agent.dids.getCreatedDids({})
      const organizerDid = dids?.[0]?.did || ''
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

      if (mode === 'fixed') {
        const startISO = date && startTime ? new Date(`${date}T${startTime}`).toISOString() : new Date().toISOString()
        const endISO = date && endTime ? new Date(`${date}T${endTime}`).toISOString() : new Date(Date.now() + 3600000).toISOString()

        await calendarApi.invite({
          title: title.trim(),
          type: 'meeting',
          start: startISO,
          end: endISO,
          timezone: tz,
          connection_id: selectedConnectionId,
          organizer_did: organizerDid,
          participant_dids: [],
          description: description.trim() || undefined,
        })
      } else {
        const options = timeOptions
          .filter((o) => o.date && o.startTime && o.endTime)
          .map((o, idx) => ({
            option_id: `opt-${idx + 1}`,
            start: new Date(`${o.date}T${o.startTime}`).toISOString(),
            end: new Date(`${o.date}T${o.endTime}`).toISOString(),
            timezone: tz,
          }))

        if (options.length === 0) {
          Alert.alert('Missing times', 'Add at least one time option.')
          setSending(false)
          return
        }

        await calendarApi.propose({
          title: title.trim(),
          type: 'meeting',
          time_options: options,
          connection_id: selectedConnectionId,
          organizer_did: organizerDid,
          participant_dids: [],
        })
      }

      navigation.goBack()
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create event')
    }
    setSending(false)
  }, [agent, mode, title, description, date, startTime, endTime, selectedConnectionId, timeOptions, navigation])

  return (
    <ESSIScreen testID={testIdWithKey('CalendarCompose')} scrollable>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Text style={styles.headerTitle}>New event</Text>
        <Pressable style={styles.sendButton} onPress={handleSend} disabled={sending}>
          <Text style={styles.sendButtonText}>{sending ? 'Sending...' : 'Send'}</Text>
        </Pressable>
      </View>

      {/* Title + description */}
      <TextInput
        style={styles.titleInput}
        placeholder="Event name"
        placeholderTextColor={palette.textDim as string}
        value={title}
        onChangeText={setTitle}
      />
      <TextInput
        style={styles.descInput}
        placeholder="Add a description..."
        placeholderTextColor={palette.textDim as string}
        value={description}
        onChangeText={setDescription}
        multiline
      />

      {/* Mode toggle */}
      <View style={styles.modeToggle}>
        <Pressable
          style={[styles.modeButton, mode === 'fixed' && styles.modeButtonActive]}
          onPress={() => setMode('fixed')}
        >
          <Text style={[styles.modeButtonText, mode === 'fixed' && styles.modeButtonTextActive]}>Fixed time</Text>
        </Pressable>
        <Pressable
          style={[styles.modeButton, mode === 'poll' && styles.modeButtonActive]}
          onPress={() => setMode('poll')}
        >
          <Text style={[styles.modeButtonText, mode === 'poll' && styles.modeButtonTextActive]}>Time poll</Text>
        </Pressable>
      </View>

      {/* Time fields */}
      {mode === 'fixed' ? (
        <View style={styles.section}>
          <ESSISectionLabel label="When" />
          <View style={styles.fieldRow}>
            <ESSIIcon name="cal" size={16} color={palette.textMuted as string} />
            <TextInput
              style={styles.fieldInput}
              placeholder="Date (YYYY-MM-DD)"
              placeholderTextColor={palette.textDim as string}
              value={date}
              onChangeText={setDate}
            />
          </View>
          <View style={styles.fieldRow}>
            <ESSIIcon name="clock" size={16} color={palette.textMuted as string} />
            <TextInput
              style={[styles.fieldInput, { flex: 1 }]}
              placeholder="Start (HH:MM)"
              placeholderTextColor={palette.textDim as string}
              value={startTime}
              onChangeText={setStartTime}
            />
            <Text style={styles.fieldSep}>—</Text>
            <TextInput
              style={[styles.fieldInput, { flex: 1 }]}
              placeholder="End (HH:MM)"
              placeholderTextColor={palette.textDim as string}
              value={endTime}
              onChangeText={setEndTime}
            />
          </View>
        </View>
      ) : (
        <View style={styles.section}>
          <ESSISectionLabel label="Proposed times" />
          {timeOptions.map((opt) => (
            <View key={opt.id} style={styles.pollSlot}>
              <ESSIIcon name="clock" size={14} color={palette.textMuted as string} />
              <TextInput
                style={[styles.fieldInput, { flex: 1 }]}
                placeholder="Date (YYYY-MM-DD)"
                placeholderTextColor={palette.textDim as string}
                value={opt.date}
                onChangeText={(v) => updateTimeOption(opt.id, 'date', v)}
              />
              <TextInput
                style={[styles.fieldInput, { width: 60 }]}
                placeholder="Start"
                placeholderTextColor={palette.textDim as string}
                value={opt.startTime}
                onChangeText={(v) => updateTimeOption(opt.id, 'startTime', v)}
              />
              <TextInput
                style={[styles.fieldInput, { width: 60 }]}
                placeholder="End"
                placeholderTextColor={palette.textDim as string}
                value={opt.endTime}
                onChangeText={(v) => updateTimeOption(opt.id, 'endTime', v)}
              />
              {timeOptions.length > 1 && (
                <Pressable onPress={() => removeTimeOption(opt.id)}>
                  <ESSIIcon name="x" size={14} color={palette.danger} />
                </Pressable>
              )}
            </View>
          ))}
          <Pressable style={styles.addSlotButton} onPress={addTimeOption}>
            <ESSIIcon name="plus" size={14} color={palette.textMuted as string} />
            <Text style={styles.addSlotText}>Add another time</Text>
          </Pressable>
        </View>
      )}

      {/* Guest picker */}
      <ESSISectionLabel label="Guests" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.guestScroll}>
        {completedConnections.map((conn: any) => {
          const selected = selectedConnectionId === conn.id
          return (
            <Pressable
              key={conn.id}
              style={[styles.guestChip, selected && styles.guestChipSelected]}
              onPress={() => setSelectedConnectionId(selected ? null : conn.id)}
            >
              <ESSIAvatar name={conn.theirLabel || 'Contact'} size={20} />
              <Text style={[styles.guestChipText, selected && { color: palette.accentInk }]}>
                {conn.theirLabel || 'Contact'}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  cancelText: { fontSize: 14, color: palette.textMuted as string },
  headerTitle: { fontSize: 16, fontWeight: '600', color: palette.text },
  sendButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: palette.text,
  },
  sendButtonText: { fontSize: 13, fontWeight: '600', color: palette.bg },
  titleInput: {
    fontSize: 22,
    fontWeight: '700',
    color: palette.text,
    marginBottom: 8,
    padding: 0,
  },
  descInput: {
    fontSize: 13,
    color: palette.textMuted as string,
    marginBottom: 20,
    padding: 0,
    minHeight: 40,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: palette.surface2,
    borderRadius: 10,
    padding: 3,
    marginBottom: 20,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: palette.surface,
    ...Platform.select({ ios: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } } }),
  },
  modeButtonText: { fontSize: 13, fontWeight: '600', color: palette.textMuted as string },
  modeButtonTextActive: { color: palette.text },
  section: { marginBottom: 20 },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border as string,
  },
  fieldInput: {
    fontSize: 14,
    color: palette.text,
    padding: 0,
  },
  fieldSep: { color: palette.textDim as string, fontSize: 14 },
  pollSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: palette.surface3,
    marginBottom: 6,
  },
  addSlotButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: palette.border as string,
  },
  addSlotText: { fontSize: 13, color: palette.textMuted as string },
  guestScroll: { marginBottom: 20 },
  guestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: palette.surface3,
    marginRight: 8,
  },
  guestChipSelected: {
    backgroundColor: palette.accentSoft,
  },
  guestChipText: { fontSize: 12, fontWeight: '500', color: palette.text },
})

export default ESSICalendarCompose
