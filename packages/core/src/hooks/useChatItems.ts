/**
 * useChatItems — single source of truth for what's drawn in a chat thread.
 *
 * Reads basic messages, credential exchanges, proof exchanges and workflow
 * instances for one connection, normalises them into a typed `ChatItem`
 * stream sorted by createdAt, and inserts day separators + grouping flags.
 *
 * The renderer (`ESSIChat`) only switches on `kind` and `direction` — no
 * record-state-to-role detection happens at render time.
 */
import { useMemo } from 'react'
import {
  DidCommBasicMessageRecord as BasicMessageRecord,
  DidCommBasicMessageRole as BasicMessageRole,
  DidCommCredentialExchangeRecord as CredentialExchangeRecord,
  DidCommCredentialState as CredentialState,
  DidCommProofExchangeRecord as ProofExchangeRecord,
  DidCommProofState as ProofState,
} from '@credo-ts/didcomm'
import type { WorkflowInstanceRecord } from '@ajna-inc/workflow'

import { useBasicMessagesByConnectionId } from '@credo-ts/react-hooks'
import { useCredentialsByConnectionId } from './credentials'
import { useProofsByConnectionId } from './proofs'
import { useWorkflows } from './useWorkflows'
import { useCalendarEvents, CalendarEventRecord } from './useCalendarEvents'
import { isKemMessage } from '../services/kem'

export type ChatDirection = 'in' | 'out' | 'system'

export type ChatItem =
  | TextItem
  | EventItem
  | ActionCardItem
  | DaySeparatorItem

export interface TextItem {
  kind: 'text'
  id: string
  direction: 'in' | 'out'
  text: string
  createdAt: Date
  /** True if the previous item is from the same sender within `GROUP_WINDOW_MS`. */
  isGrouped: boolean
  /** True when this is the last in a group → show timestamp + bubble tail. */
  isLastInGroup: boolean
}

export interface EventItem {
  kind: 'event'
  id: string
  direction: 'system'
  text: string
  createdAt: Date
}

export type ActionCardKind = 'credential-offer' | 'proof-request' | 'workflow' | 'message' | 'calendar'

export interface ActionCardItem {
  kind: 'actionCard'
  id: string
  direction: 'system'
  cardKind: ActionCardKind
  icon: 'badge' | 'shield' | 'flow' | 'inbox' | 'cal'
  title: string
  body?: string
  ctaLabel: string
  /** Opaque navigation hint — handled by the screen using this item. */
  navTarget: NavTarget
  createdAt: Date
}

export type NavTarget =
  | { type: 'credentialOffer'; credentialId: string }
  | { type: 'credentialDetails'; credentialId: string }
  | { type: 'proofRequest'; proofId: string }
  | { type: 'proofDetails'; proofId: string }
  | { type: 'workflow'; instanceId: string }
  | { type: 'calendarDetail'; eventId: string }

export interface DaySeparatorItem {
  kind: 'daySeparator'
  id: string
  label: string
}

const GROUP_WINDOW_MS = 2 * 60 * 1000

/** Public hook. Returns items in chronological order, oldest first. */
export function useChatItems(connectionId: string | undefined): ChatItem[] {
  const messages = useBasicMessagesByConnectionId(connectionId ?? '')
  const credentials = useCredentialsByConnectionId(connectionId ?? '')
  const proofs = useProofsByConnectionId(connectionId ?? '')
  const { instances: workflows } = useWorkflows(connectionId) as unknown as {
    instances: WorkflowInstanceRecord[]
  }
  const { events: calendarEvents } = useCalendarEvents(connectionId)

  return useMemo(() => {
    if (!connectionId) return []

    const raw: Array<Exclude<ChatItem, DaySeparatorItem>> = []
    for (const m of messages) {
      const item = mapBasicMessage(m)
      if (item) raw.push(item)
    }
    for (const c of credentials) {
      const item = mapCredential(c)
      if (item) raw.push(item)
    }
    for (const p of proofs) {
      const item = mapProof(p)
      if (item) raw.push(item)
    }
    for (const w of workflows ?? []) {
      const item = mapWorkflow(w)
      if (item) raw.push(item)
    }
    for (const ev of calendarEvents ?? []) {
      const item = mapCalendar(ev)
      if (item) raw.push(item)
    }

    raw.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    return injectDaySeparatorsAndGroupFlags(raw)
  }, [connectionId, messages, credentials, proofs, workflows, calendarEvents])
}

// ─────────────────────────── mappers ───────────────────────────

function mapBasicMessage(record: BasicMessageRecord): TextItem | null {
  // KEM key-exchange messages travel over basic-message DIDComm; they're an
  // internal protocol, not user content. Hide them from the chat thread.
  if (isKemMessage(record.content)) return null
  const direction: 'in' | 'out' =
    record.role === BasicMessageRole.Sender ? 'out' : 'in'
  return {
    kind: 'text',
    id: record.id,
    direction,
    text: record.content,
    createdAt: record.createdAt,
    isGrouped: false,
    isLastInGroup: true,
  }
}

function mapCredential(record: CredentialExchangeRecord): EventItem | ActionCardItem | null {
  switch (record.state) {
    case CredentialState.OfferReceived:
      return {
        kind: 'actionCard',
        id: record.id,
        direction: 'system',
        cardKind: 'credential-offer',
        icon: 'badge',
        title: 'Credential offered',
        body: extractCredentialName(record),
        ctaLabel: 'View offer',
        navTarget: { type: 'credentialOffer', credentialId: record.id },
        createdAt: record.createdAt,
      }
    case CredentialState.CredentialReceived:
    case CredentialState.Done:
      return {
        kind: 'actionCard',
        id: record.id,
        direction: 'system',
        cardKind: 'credential-offer',
        icon: 'badge',
        title: 'Credential issued',
        body: extractCredentialName(record),
        ctaLabel: 'View',
        navTarget: { type: 'credentialDetails', credentialId: record.id },
        createdAt: record.createdAt,
      }
    case CredentialState.ProposalSent:
      return {
        kind: 'event',
        id: record.id,
        direction: 'system',
        text: 'You proposed a credential',
        createdAt: record.createdAt,
      }
    case CredentialState.RequestSent:
      return {
        kind: 'event',
        id: record.id,
        direction: 'system',
        text: 'You requested the credential',
        createdAt: record.createdAt,
      }
    case CredentialState.Declined:
      return {
        kind: 'event',
        id: record.id,
        direction: 'system',
        text: 'Credential declined',
        createdAt: record.createdAt,
      }
    default:
      return null
  }
}

function mapProof(record: ProofExchangeRecord): EventItem | ActionCardItem | null {
  switch (record.state) {
    case ProofState.RequestReceived:
      return {
        kind: 'actionCard',
        id: record.id,
        direction: 'system',
        cardKind: 'proof-request',
        icon: 'shield',
        title: 'Proof requested',
        body: extractProofName(record),
        ctaLabel: 'View request',
        navTarget: { type: 'proofRequest', proofId: record.id },
        createdAt: record.createdAt,
      }
    case ProofState.PresentationSent:
      return {
        kind: 'event',
        id: record.id,
        direction: 'system',
        text: 'You sent a proof',
        createdAt: record.createdAt,
      }
    case ProofState.PresentationReceived:
    case ProofState.Done:
      return {
        kind: 'event',
        id: record.id,
        direction: 'system',
        text:
          record.isVerified === false
            ? 'Proof received — verification failed'
            : 'Proof verified',
        createdAt: record.createdAt,
      }
    case ProofState.Declined:
      return {
        kind: 'event',
        id: record.id,
        direction: 'system',
        text: 'Proof declined',
        createdAt: record.createdAt,
      }
    default:
      return null
  }
}

function mapCalendar(record: CalendarEventRecord): ActionCardItem | EventItem | null {
  const ev = record.event ?? ({} as CalendarEventRecord['event'])
  const title = ev.title || 'Calendar event'
  const isCall = ev.type === 'call'
  const start = ev.start ? new Date(ev.start) : null
  const when = start
    ? `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
    : ''
  const isPending =
    record.role === 'invitee' &&
    (record.inviteeState === 'pending' ||
      record.inviteeState === 'invited' ||
      record.inviteeState === 'polling')

  // Pending invitations → action card the user must respond to.
  if (isPending) {
    return {
      kind: 'actionCard',
      id: record.id,
      direction: 'system',
      cardKind: 'calendar',
      icon: 'cal',
      title: isCall ? `${title} · video call` : title,
      body: when || undefined,
      ctaLabel: 'View invite',
      navTarget: { type: 'calendarDetail', eventId: record.eventId || record.id },
      createdAt: parseDate(record.createdAt) ?? start ?? new Date(),
    }
  }

  // Already-accepted / confirmed → render as a system event line so it's
  // visible in chronology but doesn't demand attention.
  const stateText = (() => {
    const s = record.role === 'organizer' ? record.organizerState : record.inviteeState
    if (s === 'accepted' || s === 'confirmed') return `Calendar: ${title}${when ? ' · ' + when : ''} (accepted)`
    if (s === 'tentative') return `Calendar: ${title} (tentative)`
    if (s === 'declined') return `Calendar: ${title} (declined)`
    if (s === 'cancelled') return `Calendar: ${title} (cancelled)`
    return `Calendar: ${title}`
  })()

  return {
    kind: 'event',
    id: record.id,
    direction: 'system',
    text: stateText,
    createdAt: parseDate(record.createdAt) ?? start ?? new Date(),
  }
}

function parseDate(v: string | Date | undefined): Date | null {
  if (!v) return null
  if (v instanceof Date) return v
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

function mapWorkflow(record: WorkflowInstanceRecord): ActionCardItem | EventItem | null {
  const r = record as any
  const name: string =
    r.template?.name || r.templateName || r.workflowName || r.name || 'Workflow'
  const status: string | undefined = r.status || r.state
  if (status === 'completed' || status === 'done' || status === 'finished') {
    return {
      kind: 'event',
      id: record.id,
      direction: 'system',
      text: `Workflow completed: ${name}`,
      createdAt: r.createdAt ?? new Date(),
    }
  }
  if (status === 'cancelled' || status === 'canceled') {
    return {
      kind: 'event',
      id: record.id,
      direction: 'system',
      text: `Workflow cancelled: ${name}`,
      createdAt: r.createdAt ?? new Date(),
    }
  }
  return {
    kind: 'actionCard',
    id: record.id,
    direction: 'system',
    cardKind: 'workflow',
    icon: 'flow',
    title: 'Workflow',
    body: name,
    ctaLabel: 'Open',
    navTarget: { type: 'workflow', instanceId: record.id },
    createdAt: r.createdAt ?? new Date(),
  }
}

// ─────────────────────────── helpers ───────────────────────────

function extractCredentialName(record: CredentialExchangeRecord): string | undefined {
  const r = record as any
  return (
    r.credentialAttributes?.find?.((a: any) => a.name === 'name')?.value ||
    r.metadata?.get?.('_anoncreds/credential')?.credentialDefinitionId ||
    r.offerMessage?.comment ||
    undefined
  )
}

function extractProofName(record: ProofExchangeRecord): string | undefined {
  const r = record as any
  return (
    r.requestMessage?.comment ||
    r.proofRequestName ||
    r.metadata?.get?.('_internal/customMetadata')?.proof_name ||
    undefined
  )
}

function nameSuffix(name?: string): string {
  return name ? `: ${name}` : ''
}

/**
 * Walks the chronologically-sorted item list and:
 *   - inserts a `daySeparator` before the first item of each new local day
 *   - flips `isGrouped` / `isLastInGroup` on text items so consecutive
 *     same-sender messages within `GROUP_WINDOW_MS` collapse visually
 */
function injectDaySeparatorsAndGroupFlags(
  items: Array<Exclude<ChatItem, DaySeparatorItem>>
): ChatItem[] {
  const out: ChatItem[] = []
  let lastDay = ''
  for (let i = 0; i < items.length; i++) {
    const cur = items[i]
    const day = startOfDayKey(cur.createdAt)
    if (day !== lastDay) {
      out.push({
        kind: 'daySeparator',
        id: `sep-${day}`,
        label: dayLabel(cur.createdAt),
      })
      lastDay = day
    }

    if (cur.kind === 'text') {
      const prev = items[i - 1]
      const next = items[i + 1]
      const isGrouped =
        prev?.kind === 'text' &&
        prev.direction === cur.direction &&
        cur.createdAt.getTime() - prev.createdAt.getTime() < GROUP_WINDOW_MS &&
        startOfDayKey(prev.createdAt) === day
      const isLastInGroup = !(
        next?.kind === 'text' &&
        next.direction === cur.direction &&
        next.createdAt.getTime() - cur.createdAt.getTime() < GROUP_WINDOW_MS &&
        startOfDayKey(next.createdAt) === day
      )
      out.push({ ...cur, isGrouped, isLastInGroup })
    } else {
      out.push(cur)
    }
  }
  return out
}

function startOfDayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function dayLabel(d: Date): string {
  const today = new Date()
  const yest = new Date(today)
  yest.setDate(today.getDate() - 1)
  if (startOfDayKey(d) === startOfDayKey(today)) return 'Today'
  if (startOfDayKey(d) === startOfDayKey(yest)) return 'Yesterday'
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Format a single timestamp for the bubble footer. */
export function formatChatTime(d: Date): string {
  const now = Date.now()
  const diff = now - d.getTime()
  if (diff < 60_000) return 'Just now'
  if (diff < 60 * 60_000) return `${Math.floor(diff / 60_000)}m ago`
  if (startOfDayKey(d) === startOfDayKey(new Date()))
    return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
