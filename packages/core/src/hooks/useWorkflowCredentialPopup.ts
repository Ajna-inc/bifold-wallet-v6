import { useEffect, useRef, useState } from 'react'
import { DeviceEventEmitter } from 'react-native'
import { useAgent } from '@credo-ts/react-hooks'
import {
  DidCommCredentialEventTypes as CredentialEventTypes,
  DidCommCredentialState as CredentialState,
} from '@credo-ts/didcomm'

import type { CredentialOfferPopupMode } from '../components/essi/CredentialOfferPopup'

export const ESSI_CRED_POPUP_EVENT = 'EssiShowCredentialPopup'

export const showCredentialPopup = (recordId: string, mode: CredentialOfferPopupMode) => {
  DeviceEventEmitter.emit(ESSI_CRED_POPUP_EVENT, { recordId, mode })
}

export interface PendingCredentialPopup {
  recordId: string
  mode: CredentialOfferPopupMode
}

interface Options {
  /** Workflow's connectionId — when provided, only popup for credentials on this connection. */
  connectionId?: string
  /** Catch-up window (ms) — surface credentials that just arrived right before mount. Default 60s. */
  catchUpWindowMs?: number
}

const CATCH_UP_DEFAULT_MS = 60_000

/**
 * While mounted (i.e., user is on the workflow screen), show a popup when:
 *  - an unsolicited credential OFFER arrives (mode: 'offer' → Accept/Decline)
 *  - a proposal-driven flow finishes auto-accepting (mode: 'received' → View/Dismiss)
 *
 * On mount, also scans for credentials that recently changed state (within
 * `catchUpWindowMs`) to handle the case where the credential arrived just
 * before the user navigated to the workflow screen.
 */
export function useWorkflowCredentialPopup({ connectionId, catchUpWindowMs = CATCH_UP_DEFAULT_MS }: Options) {
  const { agent } = useAgent()
  const [pending, setPending] = useState<PendingCredentialPopup | null>(null)
  const seenRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!agent) return

    const matchesConnection = (recConnectionId?: string) => {
      if (!connectionId) return true
      if (!recConnectionId) return true
      return recConnectionId === connectionId
    }

    const handle = async (rec: any) => {
      if (!rec?.id || !rec?.state) return
      if (!matchesConnection(rec.connectionId)) return

      if (rec.state === CredentialState.OfferReceived) {
        const key = `offer-${rec.id}`
        if (seenRef.current.has(key)) return
        // Distinguish proposal-driven (auto-accept) from unsolicited offer.
        let hasProposal = false
        try {
          const prop = await (agent as any).credentials.findProposalMessage(rec.id)
          hasProposal = !!prop
        } catch { /* ignore */ }
        if (hasProposal) {
          // Proposal-driven: Credo auto-accepts; the user already approved when
          // proposing. We'll surface a popup at CredentialReceived instead.
          return
        }
        seenRef.current.add(key)
        setPending({ recordId: rec.id, mode: 'offer' })
        return
      }

      if (rec.state === CredentialState.CredentialReceived || rec.state === CredentialState.Done) {
        const key = `received-${rec.id}`
        if (seenRef.current.has(key)) return
        seenRef.current.add(key)
        // If the user just accepted via the offer popup, don't immediately re-popup.
        if (seenRef.current.has(`offer-${rec.id}`)) return
        setPending({ recordId: rec.id, mode: 'received' })
        return
      }
    }

    // Catch-up: scan recent credential records on mount.
    const catchUp = async () => {
      try {
        const all = await (agent as any).credentials.getAll()
        const cutoff = Date.now() - catchUpWindowMs
        const recent = (all || [])
          .filter((r: any) => r?.updatedAt && new Date(r.updatedAt).valueOf() >= cutoff)
          .sort((a: any, b: any) => new Date(b.updatedAt).valueOf() - new Date(a.updatedAt).valueOf())
        for (const rec of recent) {
          handle(rec)
          // Surface only the most recent matching one — don't overwrite if already pending.
          break
        }
      } catch { /* ignore */ }
    }
    catchUp()

    const handler = (event: any) =>
      // Credo 0.6.x emits `credentialExchangeRecord`; older/related code may emit `credentialRecord`. Accept both.
      handle(event?.payload?.credentialExchangeRecord ?? event?.payload?.credentialRecord)
    agent.events.on(CredentialEventTypes.DidCommCredentialStateChanged, handler)

    // Manual trigger via DeviceEventEmitter (e.g. chat card tap)
    const manualSub = DeviceEventEmitter.addListener(
      ESSI_CRED_POPUP_EVENT,
      ({ recordId, mode }: { recordId: string; mode: CredentialOfferPopupMode }) => {
        // Manual triggers bypass seenRef so user can re-open popup by tapping again.
        setPending({ recordId, mode })
      }
    )

    return () => {
      agent.events.off(CredentialEventTypes.DidCommCredentialStateChanged, handler)
      manualSub.remove()
    }
  }, [agent, connectionId, catchUpWindowMs])

  const dismiss = () => setPending(null)
  return { pending, dismiss }
}

export default useWorkflowCredentialPopup
