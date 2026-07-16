import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { View, Text, StyleSheet, Pressable, ActivityIndicator, DeviceEventEmitter } from 'react-native'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIChip,
  ESSITopIconButton,
  ESSIDot,
} from '../../components/essi'
import type { IconName } from '../../components/essi'
import { RSVPRow, TimePoll } from '../../components/essi/calendar'
import type { RSVPValue, TimeSlot } from '../../components/essi/calendar'
import { palette, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

interface CalendarEventItem {
  id: string
  eventId: string
  title: string
  startTime: string
  endTime: string
  connectionLabel?: string
  type: string
  organizerState: string
  inviteeState: string
  role: string
  hasCall: boolean
  timeOptions?: Array<{ option_id: string; start: string; end: string; timezone: string }>
  pollClosed?: boolean
  participants?: Array<{ did: string; role: string; status: string; label?: string }>
}

const ESSICalendar: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const [events, setEvents] = useState<CalendarEventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDayIdx, setSelectedDayIdx] = useState(-1) // -1 = today

  const today = new Date()
  const todayDate = today.getDate()
  const mondayOffset = (today.getDay() + 6) % 7
  const weekStart = todayDate - mondayOffset

  const loadEvents = useCallback(async () => {
    if (!agent) return
    try {
      const calendarApi = (agent as any).modules?.calendar
      if (!calendarApi) { setLoading(false); return }

      const records = await calendarApi.listEvents()
      const mapped: CalendarEventItem[] = (records || []).map((r: any) => ({
        id: r.id || r.eventId,
        eventId: r.eventId || r.id,
        title: r.event?.title || 'Untitled',
        startTime: r.event?.start || '',
        endTime: r.event?.end || '',
        connectionLabel: r.event?.participants?.[0]?.label,
        type: r.event?.type || 'meeting',
        organizerState: r.organizerState || '',
        inviteeState: r.inviteeState || '',
        role: r.role || 'invitee',
        hasCall: !!r.event?.call_config,
        timeOptions: r.timeOptions,
        pollClosed: r.pollClosed,
        participants: r.event?.participants,
      }))
      mapped.sort((a, b) => new Date(a.startTime).valueOf() - new Date(b.startTime).valueOf())
      setEvents(mapped)
    } catch (err) {
      console.warn('[ESSICalendar] Failed to load events:', err)
    }
    setLoading(false)
  }, [agent])

  useFocusEffect(useCallback(() => { loadEvents() }, [loadEvents]))

  const pendingInvites = useMemo(
    () => events.filter((e) => e.role === 'invitee' && (e.inviteeState === 'pending' || e.inviteeState === 'polling')),
    [events]
  )

  // Auto-refresh when a calendar invite arrives via DIDComm
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('CalendarInviteReceived', () => { loadEvents() })
    return () => sub.remove()
  }, [loadEvents])

  const formatTime = (iso: string): string => {
    if (!iso) return ''
    try { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) }
    catch { return '' }
  }

  const formatDuration = (start: string, end: string): string => {
    if (!start || !end) return ''
    const mins = Math.round((new Date(end).valueOf() - new Date(start).valueOf()) / 60000)
    if (mins < 60) return `${mins}m`
    const hrs = Math.floor(mins / 60)
    const rem = mins % 60
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`
  }

  const getEventColor = (type: string): string => {
    switch (type) {
      case 'call': return palette.accent
      case 'payment': return palette.danger
      case 'deadline': return palette.warn
      default: return palette.text
    }
  }

  const getRSVPChip = (event: CalendarEventItem) => {
    const state = event.inviteeState || event.organizerState
    if (state === 'accepted' || state === 'confirmed') {
      return <ESSIChip label="Going" bg={palette.accentSoft} color={palette.accentInk} icon={<ESSIIcon name="check" size={12} color={palette.accentInk} />} />
    }
    if (state === 'tentative') {
      return <ESSIChip label="Maybe" bg={palette.surface3} color={palette.warn} />
    }
    if (event.timeOptions && !event.pollClosed) {
      return <ESSIChip label="Vote" bg={palette.surface3} color={palette.textMuted as string} />
    }
    return null
  }

  const handleRSVP = useCallback(async (eventId: string, value: RSVPValue) => {
    if (!agent) return
    const calendarApi = (agent as any).modules?.calendar
    if (!calendarApi) return
    try {
      if (value === 'accept') await calendarApi.accept({ event_id: eventId })
      else if (value === 'decline') await calendarApi.decline({ event_id: eventId })
      else if (value === 'tentative') await calendarApi.tentative({ event_id: eventId })
      loadEvents()
    } catch (err) { console.warn('[ESSICalendar] RSVP failed:', err) }
  }, [agent, loadEvents])

  const handlePollVote = useCallback(async (eventId: string, optionId: string) => {
    if (!agent) return
    const calendarApi = (agent as any).modules?.calendar
    if (!calendarApi) return
    try {
      await calendarApi.castPollVote({ event_id: eventId, votes: [{ option_id: optionId, preference: 'yes' }] })
      loadEvents()
    } catch (err) { console.warn('[ESSICalendar] Poll vote failed:', err) }
  }, [agent, loadEvents])

  return (
    <ESSIScreen testID={testIdWithKey('Calendar')} scrollable={true}>
      <ESSIPageTitle
        title="Calendar"
        subtitle={today.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <ESSITopIconButton
              icon="inbox"
              badge={pendingInvites.length || undefined}
              onPress={() => navigation.navigate(Screens.CalendarInbox as any)}
            />
            <ESSITopIconButton
              icon="plus"
              onPress={() => navigation.navigate(Screens.CalendarCompose as any)}
            />
          </View>
        }
      />

      {/* Pending invites banner */}
      {pendingInvites.length > 0 && (
        <Pressable
          style={styles.inviteBanner}
          onPress={() => navigation.navigate(Screens.CalendarInbox as any)}
        >
          <View style={styles.inviteBannerIcon}>
            <ESSIIcon name="cal" size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.inviteBannerTitle}>{pendingInvites.length} new invite{pendingInvites.length > 1 ? 's' : ''}</Text>
            <Text style={styles.inviteBannerSub} numberOfLines={1}>
              {pendingInvites.map((e) => e.title).join(', ')}
            </Text>
          </View>
          <ESSIIcon name="chevron-right" size={16} color={palette.accentInk} />
        </Pressable>
      )}

      {/* Week strip */}
      <View style={styles.weekStrip}>
        {DAYS.map((day, i) => {
          const dateNum = weekStart + i
          const isToday = dateNum === todayDate
          const isSelected = selectedDayIdx === i || (selectedDayIdx === -1 && isToday)
          return (
            <Pressable
              key={i}
              style={[styles.dayCell, isSelected && styles.dayCellActive]}
              onPress={() => setSelectedDayIdx(isToday ? -1 : i)}
            >
              <Text style={[styles.dayLabel, isSelected && styles.dayLabelActive]}>{day}</Text>
              <Text style={[styles.dayNumber, isSelected && styles.dayNumberActive]}>{dateNum}</Text>
              {isToday && <ESSIDot color={isSelected ? palette.bg : palette.accent} size={4} />}
            </Pressable>
          )
        })}
      </View>

      {/* Events */}
      <ESSISectionLabel label="Today" />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      ) : events.length === 0 ? (
        <View style={styles.center}>
          <ESSIIcon name="cal" size={40} color={palette.textDim as string} />
          <Text style={[typography.bodyBold, { color: palette.text, marginTop: 8 }]}>No events today</Text>
          <Text style={[typography.caption, { color: palette.textMuted as string }]}>
            Your calendar events will appear here
          </Text>
        </View>
      ) : (
        <View style={styles.eventsList}>
          {events.map((event) => {
            const color = getEventColor(event.type)
            const isPending = event.role === 'invitee' && event.inviteeState === 'pending'
            const hasPoll = event.timeOptions && event.timeOptions.length > 0 && !event.pollClosed

            return (
              <Pressable
                key={event.id}
                style={styles.eventRow}
                onPress={() => navigation.navigate(Screens.CalendarDetail as any, { eventId: event.eventId })}
              >
                {/* Time column */}
                <View style={styles.timeColumn}>
                  <Text style={styles.timeText}>{formatTime(event.startTime)}</Text>
                  <Text style={styles.durationText}>{formatDuration(event.startTime, event.endTime)}</Text>
                </View>

                {/* Color bar */}
                <View style={[styles.colorBar, { backgroundColor: color }]} />

                {/* Event card */}
                <ESSISurface style={styles.eventCard}>
                  <View style={styles.eventHeader}>
                    <Text style={styles.eventTitle} numberOfLines={1}>{event.title}</Text>
                    {getRSVPChip(event)}
                  </View>
                  {event.connectionLabel && (
                    <Text style={styles.eventWith}>with {event.connectionLabel}</Text>
                  )}

                  {/* Inline time poll */}
                  {hasPoll && (
                    <View style={{ marginTop: 10 }}>
                      <TimePoll
                        compact
                        slots={event.timeOptions!.map((opt) => ({
                          option_id: opt.option_id,
                          day: new Date(opt.start).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }),
                          time: `${formatTime(opt.start)} — ${formatTime(opt.end)}`,
                          votes: 0,
                        }))}
                        picked={null}
                        onPick={(optionId) => handlePollVote(event.eventId, optionId)}
                      />
                    </View>
                  )}

                  {/* RSVP for pending */}
                  {isPending && !hasPoll && (
                    <View style={{ marginTop: 10 }}>
                      <RSVPRow
                        value={null}
                        onChange={(val) => handleRSVP(event.eventId, val)}
                      />
                    </View>
                  )}

                  {/* Join call action */}
                  {event.hasCall && !isPending && (
                    <Pressable
                      style={styles.actionPill}
                      onPress={() => navigation.navigate(Screens.VideoCall as any)}
                    >
                      <ESSIIcon name="call" size={12} color={palette.bg} />
                      <Text style={styles.actionPillText}>Join call</Text>
                    </Pressable>
                  )}
                </ESSISurface>
              </Pressable>
            )
          })}
        </View>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  inviteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: palette.accentSoft,
    marginBottom: 16,
  },
  inviteBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteBannerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: palette.accentInk,
  },
  inviteBannerSub: {
    fontSize: 12,
    color: palette.accentInk,
    opacity: 0.7,
    marginTop: 1,
  },
  weekStrip: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 22,
  },
  dayCell: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderWidth: 0.5,
    borderColor: palette.border as string,
  },
  dayCellActive: {
    backgroundColor: palette.text,
    borderColor: 'transparent',
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: palette.text,
    opacity: 0.65,
  },
  dayLabelActive: { color: palette.bg, opacity: 1 },
  dayNumber: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: palette.text,
    marginTop: 2,
  },
  dayNumberActive: { color: palette.bg },
  center: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 4,
  },
  eventsList: { gap: 10 },
  eventRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeColumn: {
    width: 44,
    flexShrink: 0,
    paddingTop: 4,
  },
  timeText: {
    fontSize: 13,
    fontWeight: '600',
    color: palette.text,
    fontFamily: 'monospace',
  },
  durationText: {
    fontSize: 10,
    color: palette.textDim as string,
    fontFamily: 'monospace',
  },
  colorBar: {
    width: 3,
    borderRadius: 2,
    flexShrink: 0,
  },
  eventCard: { flex: 1 },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: palette.text,
    flex: 1,
    marginRight: 8,
  },
  eventWith: {
    fontSize: 12,
    color: palette.textMuted as string,
    marginTop: 2,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: palette.text,
    marginTop: 10,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.bg,
  },
})

export default ESSICalendar
