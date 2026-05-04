/**
 * useCalendarEvents — list calendar events from the @ajna-inc/calendar module.
 *
 * Auto-refreshes when:
 *   - a `CalendarInviteReceived` DeviceEvent fires (incoming invite),
 *   - a `CalendarReminderTriggered` DeviceEvent fires.
 *
 * Returns the records as the calendar module emits them, plus a stable
 * `pendingInvites` selector for notification surfaces.
 */
import { useCallback, useEffect, useState, useMemo } from 'react'
import { DeviceEventEmitter } from 'react-native'
import { useAgent } from '@credo-ts/react-hooks'

import type { BifoldAgent } from '../utils/agent'

export interface CalendarEventRecord {
  id: string
  eventId: string
  role: 'organizer' | 'invitee' | string
  organizerState?: string
  inviteeState?: string
  pollClosed?: boolean
  connectionId?: string
  timeOptions?: Array<{ option_id: string; start: string; end: string; timezone: string }>
  event: {
    event_id?: string
    title?: string
    type?: string
    start?: string
    end?: string
    timezone?: string
    organizer?: string
    description?: string
    location?: string
    participants?: Array<{ did: string; role: string; status: string; label?: string }>
    call_config?: { topology?: string; media?: string[]; meeting_id?: string }
  }
  createdAt?: string | Date
}

export function useCalendarEvents(connectionId?: string) {
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const [events, setEvents] = useState<CalendarEventRecord[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const calendarApi = (agent as any)?.modules?.calendar
    if (!calendarApi) {
      setEvents([])
      setLoading(false)
      return
    }
    try {
      const records: CalendarEventRecord[] = connectionId
        ? await calendarApi.listEvents({ connectionId })
        : await calendarApi.listEvents()
      setEvents(records || [])
    } catch (err) {
      console.warn('[useCalendarEvents] listEvents failed', err)
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [agent, connectionId])

  useEffect(() => {
    refresh()
    const subInvite = DeviceEventEmitter.addListener('CalendarInviteReceived', () => refresh())
    const subReminder = DeviceEventEmitter.addListener('CalendarReminderTriggered', () => refresh())
    return () => {
      subInvite.remove()
      subReminder.remove()
    }
  }, [refresh])

  const pendingInvites = useMemo(
    () =>
      events.filter(
        (e) =>
          e.role === 'invitee' &&
          (e.inviteeState === 'pending' || e.inviteeState === 'invited' || e.inviteeState === 'polling')
      ),
    [events]
  )

  return { events, pendingInvites, loading, refresh }
}
