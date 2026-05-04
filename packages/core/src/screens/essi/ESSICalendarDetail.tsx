import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, Pressable, Alert, ActivityIndicator } from 'react-native'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIAvatar,
  ESSIChip,
} from '../../components/essi'
import { RSVPRow } from '../../components/essi/calendar'
import type { RSVPValue } from '../../components/essi/calendar'
import { palette, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

const ESSICalendarDetail: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const route = useRoute<RouteProp<{ params: { eventId: string } }, 'params'>>()
  const eventId = route.params?.eventId
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const [record, setRecord] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const loadEvent = useCallback(async () => {
    if (!agent || !eventId) return
    try {
      const calendarApi = (agent as any).modules?.calendar
      if (!calendarApi) { setLoading(false); return }
      const r = await calendarApi.getEvent(eventId)
      setRecord(r)
    } catch (err) { console.warn('[CalendarDetail] Failed:', err) }
    setLoading(false)
  }, [agent, eventId])

  useEffect(() => { loadEvent() }, [loadEvent])

  const event = record?.event || {}
  const role = record?.role || 'invitee'
  const inviteeState = record?.inviteeState || ''
  const isOrganizer = role === 'organizer'

  const currentRSVP = (): RSVPValue => {
    if (inviteeState === 'accepted' || inviteeState === 'confirmed') return 'accept'
    if (inviteeState === 'tentative') return 'tentative'
    if (inviteeState === 'declined') return 'decline'
    return null
  }

  const handleRSVP = useCallback(async (value: RSVPValue) => {
    if (!agent || !eventId) return
    const calendarApi = (agent as any).modules?.calendar
    if (!calendarApi) return
    try {
      if (value === 'accept') await calendarApi.accept({ event_id: eventId })
      else if (value === 'decline') await calendarApi.decline({ event_id: eventId })
      else if (value === 'tentative') await calendarApi.tentative({ event_id: eventId })
      loadEvent()
    } catch (err) { console.warn('[CalendarDetail] RSVP failed:', err) }
  }, [agent, eventId, loadEvent])

  const handleCancel = useCallback(async () => {
    if (!agent || !eventId) return
    Alert.alert('Cancel Event', 'Are you sure?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, cancel', style: 'destructive', onPress: async () => {
          try {
            const calendarApi = (agent as any).modules?.calendar
            await calendarApi.cancel({ event_id: eventId, reason: 'Cancelled by organizer' })
            navigation.goBack()
          } catch (err) { console.warn('[CalendarDetail] Cancel failed:', err) }
        },
      },
    ])
  }, [agent, eventId, navigation])

  const formatDate = (iso: string) => {
    if (!iso) return ''
    return new Date(iso).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }
  const formatTime = (iso: string) => {
    if (!iso) return ''
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  if (loading) {
    return (
      <ESSIScreen testID={testIdWithKey('CalendarDetail')}>
        <View style={styles.center}><ActivityIndicator size="large" color={palette.accent} /></View>
      </ESSIScreen>
    )
  }

  const participants = event.participants || []
  const getStatusChip = (status: string) => {
    if (status === 'accepted') return <ESSIChip label="Going" bg={palette.accentSoft} color={palette.success} icon={<ESSIIcon name="check" size={12} color={palette.success} />} />
    if (status === 'tentative') return <ESSIChip label="Maybe" bg={palette.surface3} color={palette.warn} />
    if (status === 'declined') return <ESSIChip label="Declined" bg={palette.surface3} color={palette.danger} />
    return <ESSIChip label="Pending" bg={palette.surface3} color={palette.textDim as string} />
  }

  return (
    <ESSIScreen testID={testIdWithKey('CalendarDetail')} scrollable>
      {/* Hero band */}
      <View style={styles.hero}>
        <Pressable style={styles.heroBack} onPress={() => navigation.goBack()}>
          <ESSIIcon name="chevron-left" size={18} color={palette.accentInk} />
        </Pressable>
        <Text style={styles.heroDate}>{formatDate(event.start)}</Text>
        <Text style={styles.heroTitle}>{event.title || 'Untitled'}</Text>
        <Text style={styles.heroTime}>{formatTime(event.start)} — {formatTime(event.end)}</Text>
      </View>

      {/* Quick actions */}
      <View style={styles.quickActions}>
        {event.call_config && (
          <Pressable
            style={styles.primaryAction}
            onPress={() => navigation.navigate(Screens.VideoCall as any)}
          >
            <ESSIIcon name="call" size={16} color={palette.bg} />
            <Text style={styles.primaryActionText}>Join Call</Text>
          </Pressable>
        )}
        {isOrganizer && (
          <Pressable style={styles.secondaryAction} onPress={handleCancel}>
            <ESSIIcon name="x" size={16} color={palette.danger} />
          </Pressable>
        )}
      </View>

      {/* RSVP */}
      {!isOrganizer && (
        <>
          <ESSISectionLabel label="Your Response" />
          <RSVPRow value={currentRSVP()} onChange={handleRSVP} />
        </>
      )}

      {/* Guests */}
      {participants.length > 0 && (
        <>
          <ESSISectionLabel
            label={`Guests (${participants.length})`}
            right={
              <Text style={{ fontSize: 11, color: palette.textMuted as string }}>
                {participants.filter((p: any) => p.status === 'accepted').length} going
              </Text>
            }
          />
          <ESSISurface>
            {participants.map((p: any, i: number) => (
              <View
                key={i}
                style={[styles.guestRow, i < participants.length - 1 && styles.guestRowBorder]}
              >
                <ESSIAvatar name={p.did || p.label || `Guest ${i + 1}`} size={32} />
                <Text style={styles.guestName} numberOfLines={1}>{p.label || p.did || `Guest ${i + 1}`}</Text>
                {getStatusChip(p.status)}
              </View>
            ))}
          </ESSISurface>
        </>
      )}

      {/* Description */}
      {event.description && typeof event.description === 'string' && (
        <>
          <ESSISectionLabel label="Description" />
          <ESSISurface>
            <Text style={styles.descriptionText}>{event.description}</Text>
          </ESSISurface>
        </>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  hero: {
    backgroundColor: palette.accentSoft,
    borderRadius: 18,
    paddingTop: 20,
    paddingBottom: 22,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  heroBack: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroDate: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: palette.accentInk,
    opacity: 0.7,
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: palette.accentInk,
    marginBottom: 4,
  },
  heroTime: {
    fontSize: 14,
    color: palette.accentInk,
    opacity: 0.8,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  primaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: palette.text,
  },
  primaryActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: palette.bg,
  },
  secondaryAction: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border as string,
  },
  guestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  guestRowBorder: {
    borderBottomWidth: 0.5,
    borderBottomColor: palette.border as string,
  },
  guestName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: palette.text,
  },
  descriptionText: {
    fontSize: 13,
    lineHeight: 20,
    color: palette.textMuted as string,
  },
})

export default ESSICalendarDetail
