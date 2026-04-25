import { useAgent, useBasicMessagesByConnectionId } from '@credo-ts/react-hooks'
import { DidCommBasicMessageRole } from '@credo-ts/didcomm'
import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  buildKemMessage,
  generateKemKeypair,
  getLocalKemKeypair,
  getPeerKemKey,
  KemPeerKeyRecord,
  KemKeypairRecord,
  KEM_ALGORITHM,
  storeLocalKemKeypair,
  storePeerKemKey,
  tryParseKemMessage,
} from '../services/kem'
import type { BifoldAgent } from '../utils/agent'

export interface KemExchangeStatus {
  hasLocalKey: boolean
  hasPeerKey: boolean
  ready: boolean
  hasPendingRequest: boolean
  pendingRequest: { receivedAt?: string; peerAlgorithm?: string; peerKid?: string } | null
}

export const useKemKeyExchange = (connectionId?: string) => {
  const { agent } = useAgent()
  const basicMessages = useBasicMessagesByConnectionId(connectionId ?? '')
  const [status, setStatus] = useState<KemExchangeStatus>({
    hasLocalKey: false,
    hasPeerKey: false,
    ready: false,
    hasPendingRequest: false,
    pendingRequest: null,
  })
  const [isExchanging, setIsExchanging] = useState(false)
  const [isAccepting, setIsAccepting] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const incomingKemMessages = useMemo(() => {
    return basicMessages
      .filter((msg) => msg.role === DidCommBasicMessageRole.Receiver)
      .map((msg) => ({ msg, kem: tryParseKemMessage(msg.content) }))
      .filter((item) => item.kem)
  }, [basicMessages])

  useEffect(() => {
    if (!connectionId) return

    let cancelled = false

    const syncStatus = async () => {
      try {
        const local = await getLocalKemKeypair(connectionId)
        const peer = await getPeerKemKey(connectionId)

        let latestIncoming: KemPeerKeyRecord | null = null

        for (const item of incomingKemMessages) {
          const kem = item.kem
          if (!kem) continue

          latestIncoming = {
            kid: kem.kid,
            publicKey: kem.publicKey,
            algorithm: kem.algorithm || KEM_ALGORITHM,
            receivedAt: kem.timestamp || item.msg.createdAt?.toISOString?.() || new Date().toISOString(),
          }
        }

        if (latestIncoming) {
          if (!peer || peer.kid !== latestIncoming.kid) {
            await storePeerKemKey(connectionId, latestIncoming)
          }
        }

        const storedPeer = latestIncoming || peer
        const hasLocalKey = !!local
        const hasPeerKey = !!storedPeer
        const hasPendingRequest = !!storedPeer && !hasLocalKey

        if (!cancelled) {
          setStatus({
            hasLocalKey,
            hasPeerKey,
            ready: hasLocalKey && hasPeerKey,
            hasPendingRequest,
            pendingRequest: hasPendingRequest
              ? {
                  receivedAt: storedPeer?.receivedAt,
                  peerAlgorithm: storedPeer?.algorithm,
                  peerKid: storedPeer?.kid,
                }
              : null,
          })
        }
      } catch (err) {
        if (!cancelled) {
          setError(err as Error)
        }
      }
    }

    syncStatus()

    return () => {
      cancelled = true
    }
  }, [connectionId, incomingKemMessages])

  const ensureLocalKeypair = useCallback(async (): Promise<KemKeypairRecord> => {
    if (!connectionId) {
      throw new Error('Connection ID is required')
    }

    const existing = await getLocalKemKeypair(connectionId)
    if (existing) return existing

    const created = await generateKemKeypair()
    await storeLocalKemKeypair(connectionId, created)
    return created
  }, [connectionId])

  const sendKemMessage = useCallback(
    async (keypair: KemKeypairRecord) => {
      if (!agent || !connectionId) return
      const bifoldAgent = agent as unknown as BifoldAgent
      const message = buildKemMessage(keypair)
      await bifoldAgent.basicMessages.sendMessage(connectionId, message)
    },
    [agent, connectionId]
  )

  const exchangeKeys = useCallback(async () => {
    if (!connectionId) return
    setError(null)
    setIsExchanging(true)
    try {
      const keypair = await ensureLocalKeypair()
      await sendKemMessage(keypair)
    } catch (err) {
      setError(err as Error)
    } finally {
      setIsExchanging(false)
    }
  }, [connectionId, ensureLocalKeypair, sendKemMessage])

  const acceptKeyExchange = useCallback(async () => {
    if (!connectionId) return
    setError(null)
    setIsAccepting(true)
    try {
      const keypair = await ensureLocalKeypair()
      await sendKemMessage(keypair)
    } catch (err) {
      setError(err as Error)
    } finally {
      setIsAccepting(false)
    }
  }, [connectionId, ensureLocalKeypair, sendKemMessage])

  return {
    status,
    isExchanging,
    isAccepting,
    error,
    exchangeKeys,
    acceptKeyExchange,
  }
}
