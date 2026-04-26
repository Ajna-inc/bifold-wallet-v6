import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent } from '@credo-ts/react-hooks'

import {
  ESSIScreen,
  ESSIPageTitle,
  ESSISurface,
  ESSISectionLabel,
  ESSIIcon,
  ESSIAvatar,
  ESSIChip,
  ESSITopIconButton,
  ESSIDot,
  ESSIButton,
} from '../../components/essi'
import type { IconName } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { testIdWithKey } from '../../utils/testable'
import type { BifoldAgent } from '../../utils/agent'

// Days of week for the strip
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

interface CalendarEventItem {
  id: string
  title: string
  startTime: string
  endTime: string
  connectionLabel?: string
  type: string
  state: string
  role: string
  hasCall?: boolean
}

const ESSICalendar: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const [events, setEvents] = useState<CalendarEventItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDay, setSelectedDay] = useState(new Date().getDay()) // 0=Sun → adjust

  // Get today's date info
  const today = new Date()
  const todayDate = today.getDate()
  const weekStart = todayDate - ((today.getDay() + 6) % 7) // Monday start

  // Load events from agent.modules.calendar
  useEffect(() => {
    const loadEvents = async () => {
      if (!agent) return
      try {
        const calendarApi = (agent as any).modules?.calendar
        if (!calendarApi) {
          setLoading(false)
          return
        }

        const records = await calendarApi.listEvents()
        const mapped: CalendarEventItem[] = (records || []).map((r: any) => ({
          id: r.id || r.eventId,
          title: r.event?.title || 'Untitled',
          startTime: r.event?.start || '',
          endTime: r.event?.end || '',
          connectionLabel: r.event?.participants?.[0]?.label,
          type: r.event?.type || 'meeting',
          state: r.organizerState || r.inviteeState || 'unknown',
          role: r.role || 'invitee',
          hasCall: !!r.event?.call_config,
        }))

        // Sort by start time
        mapped.sort((a, b) => new Date(a.startTime).valueOf() - new Date(b.startTime).valueOf())
        setEvents(mapped)
      } catch (err) {
        // Calendar module might not be available yet
        console.warn('[ESSICalendar] Failed to load events:', err)
      }
      setLoading(false)
    }

    loadEvents()
  }, [agent])

  const formatTime = (iso: string): string => {
    if (!iso) return ''
    try {
      const d = new Date(iso)
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    } catch {
      return ''
    }
  }

  const formatDuration = (start: string, end: string): string => {
    if (!start || !end) return ''
    const ms = new Date(end).valueOf() - new Date(start).valueOf()
    const mins = Math.round(ms / 60000)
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

  const getEventIcon = (type: string): IconName => {
    switch (type) {
      case 'call': return 'call'
      case 'payment': return 'money'
      case 'deadline': return 'clock'
      default: return 'cal'
    }
  }

  const handleAccept = useCallback(async (eventId: string) => {
    if (!agent) return
    try {
      const calendarApi = (agent as any).modules?.calendar
      if (calendarApi) {
        await calendarApi.accept({ event_id: eventId })
        // Reload events
        const records = await calendarApi.listEvents()
        // Re-map...
      }
    } catch (err) {
      console.warn('[ESSICalendar] Accept failed:', err)
    }
  }, [agent])

  return (
    <ESSIScreen testID={testIdWithKey('Calendar')} scrollable={true}>
      <ESSIPageTitle
        title="Calendar"
        subtitle={today.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        right={<ESSITopIconButton icon="plus" onPress={() => {}} />}
      />

      {/* Week strip */}
      <View style={styles.weekStrip}>
        {DAYS.map((day, i) => {
          const dateNum = weekStart + i
          const isToday = dateNum === todayDate
          return (
            <Pressable
              key={i}
              style={[styles.dayCell, isToday && styles.dayCellActive]}
              onPress={() => setSelectedDay(i)}
            >
              <Text style={[styles.dayLabel, isToday && styles.dayLabelActive]}>{day}</Text>
              <Text style={[styles.dayNumber, isToday && styles.dayNumberActive]}>{dateNum}</Text>
              {isToday ? <ESSIDot color={palette.bg} size={4} /> : null}
            </Pressable>
          )
        })}
      </View>

      {/* Events */}
      <ESSISectionLabel label="Today" />

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      ) : events.length === 0 ? (
        <View style={styles.emptyContainer}>
          <ESSIIcon name="cal" size={40} color={palette.textDim as string} />
          <Text style={styles.emptyText}>No events today</Text>
          <Text style={styles.emptySubtext}>Your calendar events will appear here</Text>
        </View>
      ) : (
        <View style={styles.eventsList}>
          {events.map((event) => {
            const color = getEventColor(event.type)
            return (
              <View key={event.id} style={styles.eventRow}>
                {/* Time column */}
                <View style={styles.timeColumn}>
                  <Text style={styles.timeText}>{formatTime(event.startTime)}</Text>
                  <Text style={styles.durationText}>{formatDuration(event.startTime, event.endTime)}</Text>
                </View>

                {/* Color bar */}
                <View style={[styles.colorBar, { backgroundColor: color }]} />

                {/* Event card */}
                <ESSISurface style={styles.eventCard}>
                  <Text style={styles.eventTitle}>{event.title}</Text>
                  {event.connectionLabel ? (
                    <Text style={styles.eventWith}>with {event.connectionLabel}</Text>
                  ) : null}

                  {/* Action buttons */}
                  {event.hasCall ? (
                    <View style={styles.eventAction}>
                      <Pressable
                        style={styles.actionPill}
                        onPress={() => navigation.navigate(Screens.VideoCall as any)}
                      >
                        <ESSIIcon name="call" size={12} color={palette.bg} />
                        <Text style={styles.actionPillText}>Join call</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {event.state === 'pending' ? (
                    <View style={styles.eventAction}>
                      <Pressable
                        style={styles.actionPill}
                        onPress={() => handleAccept(event.id)}
                      >
                        <Text style={styles.actionPillText}>Accept</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </ESSISurface>
              </View>
            )
          })}
        </View>
      )}
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  // ── Week strip ──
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
  dayLabelActive: {
    color: palette.bg,
  },
  dayNumber: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: palette.text,
    marginTop: 2,
  },
  dayNumberActive: {
    color: palette.bg,
  },
  // ── Events ──
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    ...typography.bodyBold,
    color: palette.text,
  },
  emptySubtext: {
    ...typography.caption,
    color: palette.textMuted as string,
  },
  eventsList: {
    gap: 10,
  },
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
    fontFamily: 'Menlo',
  },
  durationText: {
    fontSize: 10,
    color: palette.textDim as string,
    fontFamily: 'Menlo',
  },
  colorBar: {
    width: 3,
    borderRadius: 2,
    flexShrink: 0,
  },
  eventCard: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: palette.text,
  },
  eventWith: {
    fontSize: 12,
    color: palette.textMuted as string,
    marginTop: 2,
  },
  eventAction: {
    marginTop: 10,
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
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.bg,
  },
})

export default ESSICalendar
