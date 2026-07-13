import { useEffect, useState } from 'react'
import Config from 'react-native-config'
import { DidCommCredentialExchangeRecord as CredentialExchangeRecord } from '@credo-ts/didcomm'

import type { BifoldAgent } from '../utils/agent'
import { isValidAnonCredsCredential, getCredentialIdentifiers } from '../utils/credential'

/**
 * Determines whether a DIDComm/AnonCreds credential is revoked.
 *
 * Most credentials report revocation via Credo's standard `revocationNotification`.
 * Kanon credentials use a custom on-chain status registry instead, so that field is
 * never set for them — this hook additionally checks the chain directly via the ESSI
 * backend's public status endpoint (no tenant auth required, public ledger data).
 */
export function useCredentialRevocationStatus(
  credential: CredentialExchangeRecord | undefined,
  agent: BifoldAgent | undefined
): boolean {
  const [isRevoked, setIsRevoked] = useState<boolean>(!!credential?.revocationNotification)

  useEffect(() => {
    setIsRevoked(!!credential?.revocationNotification)
  }, [credential?.revocationNotification])

  useEffect(() => {
    if (!credential || credential.revocationNotification) return
    if (!isValidAnonCredsCredential(credential)) return

    const checkKanonRevocation = async () => {
      let credDefId = getCredentialIdentifiers(credential)?.credentialDefinitionId
      let kanonCredId = credential.credentialAttributes?.find((a) => a.name === 'kanonCredId')?.value

      if ((!credDefId || !kanonCredId) && agent) {
        try {
          const formatData = await agent.credentials.getFormatData(credential.id)
          const anonOffer = (formatData.offer as any)?.anoncreds ?? (formatData.offer as any)?.indy
          credDefId = credDefId || anonOffer?.cred_def_id

          if (!kanonCredId) {
            const anonCredsData = ((formatData.credential as any)?.anoncreds ?? (formatData.credential as any)?.indy) as
              | { values?: Record<string, { raw: string }> }
              | undefined
            kanonCredId = anonCredsData?.values?.kanonCredId?.raw
          }
        } catch {
          // ignore format data errors
        }
      }

      if (!credDefId || !credDefId.includes('did:kanon') || !kanonCredId) return

      const backendUrl = Config.ESSI_BACKEND_URL
      if (!backendUrl) return

      try {
        const url = `${backendUrl}/api/kanon/credentials/${encodeURIComponent(credDefId)}/${encodeURIComponent(
          kanonCredId
        )}/revoked`
        const response = await fetch(url)
        if (!response.ok) return
        const json = await response.json()
        if (json?.revoked) setIsRevoked(true)
      } catch {
        // ignore network errors — falls back to non-revoked
      }
    }

    checkKanonRevocation()
  }, [credential, agent])

  return isRevoked
}
