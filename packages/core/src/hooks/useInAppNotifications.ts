import { useEffect, useRef } from 'react'
import { useAgent } from '@credo-ts/react-hooks'
import { useNavigation } from '@react-navigation/native'
import {
  DidCommCredentialEventTypes as CredentialEventTypes,
  DidCommCredentialState as CredentialState,
  DidCommProofEventTypes as ProofEventTypes,
  DidCommProofState as ProofState,
} from '@credo-ts/didcomm'
import Toast from 'react-native-toast-message'
import { useTranslation } from 'react-i18next'

import { Screens, Stacks } from '../types/navigators'
import { useWorkflowEvents } from './useWorkflowEvents'

// PDF signing events from @ajna-inc/signing. Imported by event-name string to
// avoid pulling the module at module-eval time (it is a heavy dependency).
const SIGNING_STATE_CHANGED = 'SigningStateChanged'

/**
 * Hook to show in-app toast notifications when credentials/proofs/workflows are received
 * Shows a tappable notification that navigates to the appropriate screen
 */
export function useInAppNotifications() {
  const { agent } = useAgent()
  const navigation = useNavigation<any>()
  const { t } = useTranslation()
  const lastNotifiedRef = useRef<Set<string>>(new Set())

  // Listen for credential offer events
  useEffect(() => {
    if (!agent) return

    const handleCredentialStateChange = (event: any) => {
      // Credo 0.6.x emits `credentialExchangeRecord`; accept both for safety.
      const credentialRecord = event?.payload?.credentialExchangeRecord ?? event?.payload?.credentialRecord
      const recordId = credentialRecord?.id

      // Suppress credential toasts entirely — the global CredentialOfferPopup
      // mounted in MainStack handles offer/received UX directly.
      if (
        credentialRecord?.state === CredentialState.OfferReceived &&
        recordId &&
        !lastNotifiedRef.current.has(`cred-${recordId}`)
      ) {
        lastNotifiedRef.current.add(`cred-${recordId}`)
      }
    }

    agent.events.on(CredentialEventTypes.DidCommCredentialStateChanged, handleCredentialStateChange)

    return () => {
      agent.events.off(CredentialEventTypes.DidCommCredentialStateChanged, handleCredentialStateChange)
    }
  }, [agent, navigation, t])

  // Listen for proof request events
  useEffect(() => {
    if (!agent) return

    const handleProofStateChange = (event: any) => {
      const { proofRecord } = event.payload
      const recordId = proofRecord?.id

      // Only show notification for new proof requests
      if (
        proofRecord?.state === ProofState.RequestReceived &&
        recordId &&
        !lastNotifiedRef.current.has(`proof-${recordId}`)
      ) {
        lastNotifiedRef.current.add(`proof-${recordId}`)

        Toast.show({
          type: 'info',
          text1: t('ProofRequest.NewProofRequest') || 'New Proof Request',
          text2: t('ProofRequest.TapToView') || 'Tap to view and respond',
          visibilityTime: 5000,
          autoHide: true,
          topOffset: 50,
          onPress: () => {
            Toast.hide()
            // Navigate to Connection screen which handles proof requests
            navigation.navigate(Stacks.ConnectionStack, {
              screen: Screens.Connection,
              params: { proofId: recordId },
            })
          },
        })
      }
    }

    agent.events.on(ProofEventTypes.ProofStateChanged, handleProofStateChange)

    return () => {
      agent.events.off(ProofEventTypes.ProofStateChanged, handleProofStateChange)
    }
  }, [agent, navigation, t])

  // Listen for PDF signing requests
  useEffect(() => {
    if (!agent) return
    const handle = (event: any) => {
      const session = event?.payload?.sessionRecord
      if (!session) return
      if (session.role !== 'signer') return
      if (session.state !== 'request-received') return
      const sessionId = session.sessionId
      if (!sessionId || lastNotifiedRef.current.has(`pdf-sign-${sessionId}`)) return
      lastNotifiedRef.current.add(`pdf-sign-${sessionId}`)

      const title = session?.object?.displayHints?.title || 'PDF document'
      Toast.show({
        type: 'info',
        text1: 'New signing request',
        text2: title,
        visibilityTime: 5000,
        autoHide: true,
        topOffset: 50,
        onPress: () => {
          Toast.hide()
          navigation.navigate(Screens.ESSIPdfSign as any, { sessionId })
        },
      })
    }
    agent.events.on(SIGNING_STATE_CHANGED, handle)
    return () => {
      agent.events.off(SIGNING_STATE_CHANGED, handle)
    }
  }, [agent, navigation])

  // Listen for workflow events (new workflows need attention)
  useWorkflowEvents({
    onCreated: (event) => {
      const instanceId = event.payload?.instanceRecord?.instanceId
      const templateId = event.payload?.instanceRecord?.templateId

      if (instanceId && !lastNotifiedRef.current.has(`workflow-${instanceId}`)) {
        lastNotifiedRef.current.add(`workflow-${instanceId}`)

        const templateName = templateId
          ?.replace(/[-_]/g, ' ')
          .replace(/\b\w/g, (c: string) => c.toUpperCase()) || 'Workflow'

        Toast.show({
          type: 'info',
          text1: t('Workflow.NewWorkflowRequest') || 'New Workflow Request',
          text2: templateName,
          visibilityTime: 5000,
          autoHide: true,
          topOffset: 50,
          onPress: () => {
            Toast.hide()
            // Navigate to workflow details screen
            navigation.navigate(Screens.WorkflowDetails, { instanceId })
          },
        })
      }
    },
  })

  // Clear old entries periodically to prevent memory buildup
  useEffect(() => {
    const interval = setInterval(() => {
      if (lastNotifiedRef.current.size > 100) {
        lastNotifiedRef.current.clear()
      }
    }, 60000) // Clear every minute if too many entries

    return () => clearInterval(interval)
  }, [])
}
