import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSIIcon,
  ESSIAvatar,
  ESSIChip,
} from '../../components/essi'
import { RSVPRow, TimePoll } from '../../components/essi/calendar'
import type { RSVPValue } from '../../components/essi/calendar'
import { palette, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

const ESSICalendarInbox: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const [invites, setInvites] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const loadInvites = useCallback(async () => {
    if (!agent) return
    try {
      const calendarApi = (agent as any).modules?.calendar
      if (!calendarApi) { setLoading(false); return }
      const records = await calendarApi.listEvents({ role: 'invitee' })
      const pending = (records || []).filter(
        (r: any) => r.inviteeState === 'pending' || r.inviteeState === 'polling'
      )
      setInvites(pending)
    } catch (err) {
      console.warn('[CalendarInbox] Failed to load:', err)
    }
    setLoading(false)
  }, [agent])

  useEffect(() => { loadInvites() }, [loadInvites])

  const formatTime = (iso: string): string => {
    if (!iso) return ''
    try {
      const d = new Date(iso)
      return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) +
        ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    } catch { return '' }
  }

  const handleRSVP = useCallback(async (eventId: string, value: RSVPValue) => {
    if (!agent) return
    const calendarApi = (agent as any).modules?.calendar
    if (!calendarApi) return
    try {
      if (value === 'accept') await calendarApi.accept({ event_id: eventId })
      else if (value === 'decline') await calendarApi.decline({ event_id: eventId })
      else if (value === 'tentative') await calendarApi.tentative({ event_id: eventId })
      loadInvites()
    } catch (err) { console.warn('[CalendarInbox] RSVP failed:', err) }
  }, [agent, loadInvites])

  const handlePollVote = useCallback(async (eventId: string, optionId: string) => {
    if (!agent) return
    const calendarApi = (agent as any).modules?.calendar
    if (!calendarApi) return
    try {
      await calendarApi.castPollVote({ event_id: eventId, votes: [{ option_id: optionId, preference: 'yes' }] })
      loadInvites()
    } catch (err) { console.warn('[CalendarInbox] Vote failed:', err) }
  }, [agent, loadInvites])

  return (
    <ESSIScreen testID={testIdWithKey('CalendarInbox')} scrollable>
      <ESSIPageTitle title="Invitations" subtitle={`${invites.length} pending`} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      ) : invites.length === 0 ? (
        <View style={styles.center}>
          <ESSIIcon name="inbox" size={40} color={palette.textDim as string} />
          <Text style={[typography.bodyBold, { color: palette.text, marginTop: 8 }]}>No pending invitations</Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {invites.map((invite: any) => {
            const event = invite.event || {}
            const eventId = invite.eventId || invite.id
            const organizer = event.organizer || ''
            const hasPoll = invite.timeOptions && invite.timeOptions.length > 0 && !invite.pollClosed
            const kindLabel = event.type === 'call' ? 'Video Call' : event.type === 'deadline' ? 'Deadline' : 'Meeting'

            return (
              <ESSISurface key={eventId} style={{ padding: 16 }}>
                {/* Header: avatar + name + kind chip */}
                <View style={styles.inviteHeader}>
                  <ESSIAvatar name={organizer} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.organizerName} numberOfLines={1}>{organizer}</Text>
                    <Text style={styles.organizerSub}>Organizer</Text>
                  </View>
                  <ESSIChip label={kindLabel} bg={palette.surface3} color={palette.textMuted as string} />
                </View>

                {/* Title */}
                <Text style={styles.inviteTitle}>{event.title || 'Untitled'}</Text>

                {/* When / Where */}
                <View style={styles.detailRow}>
                  <ESSIIcon name="clock" size={13} color={palette.textMuted as string} />
                  <Text style={styles.detailText}>{formatTime(event.start)}</Text>
                </View>
                {event.location && (
                  <View style={styles.detailRow}>
                    <ESSIIcon name="pin" size={13} color={palette.textMuted as string} />
                    <Text style={styles.detailText}>{typeof event.location === 'string' ? event.location : 'Location'}</Text>
                  </View>
                )}

                {/* Time poll */}
                {hasPoll && (
                  <View style={{ marginTop: 12 }}>
                    <TimePoll
                      slots={invite.timeOptions.map((opt: any) => ({
                        option_id: opt.option_id,
                        day: new Date(opt.start).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }),
                        time: new Date(opt.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) +
                          ' — ' + new Date(opt.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
                        votes: 0,
                      }))}
                      picked={null}
                      onPick={(optionId) => handlePollVote(eventId, optionId)}
                    />
                  </View>
                )}

                {/* RSVP row */}
                {!hasPoll && (
                  <View style={{ marginTop: 14 }}>
                    <RSVPRow value={null} onChange={(val) => handleRSVP(eventId, val)} />
                  </View>
                )}
              </ESSISurface>
            )
          })}
        </View>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: 40, gap: 4 },
  inviteHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  organizerName: { fontSize: 13.5, fontWeight: '600', color: palette.text },
  organizerSub: { fontSize: 11.5, color: palette.textMuted as string },
  inviteTitle: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3, color: palette.text, marginBottom: 10 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  detailText: { fontSize: 12.5, color: palette.textMuted as string },
})

export default ESSICalendarInbox
