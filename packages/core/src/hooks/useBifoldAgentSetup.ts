import {
  Agent,
} from '@credo-ts/core'
import {
  DidCommBasicMessageEventTypes,
  DidCommBasicMessageRecord,
  DidCommConnectionEventTypes,
  DidCommConnectionRecord,
  DidCommDidExchangeState,
} from '@credo-ts/didcomm'
import { CalendarEventTypes } from '@ajna-inc/calendar'
import { DidCommProtocol } from '@credo-ts/didcomm'
import { IndyVdrPoolService } from '@credo-ts/indy-vdr'
import { agentDependencies } from '@credo-ts/react-native'
import { GetCredentialDefinitionRequest, GetSchemaRequest } from '@hyperledger/indy-vdr-shared'
import { useCallback, useRef, useState } from 'react'
import { CachesDirectoryPath } from 'react-native-fs'
import Config from 'react-native-config'

import { TOKENS, useServices } from '../container-api'
import { DispatchAction } from '../contexts/reducers/store'
import { useStore } from '../contexts/store'
import { WalletSecret } from '../types/security'
import { BifoldAgent, createLinkSecretIfRequired, getAgentModules } from '../utils/agent'
import { autoKemExchangeForConnection, KEM_PROTOCOL_URI, tryParseKemMessage } from '../services/kem'

export type AgentSetupReturnType = {
  agent: BifoldAgent | null
  initializeAgent: (walletSecret: WalletSecret) => Promise<void>
  shutdownAndClearAgentIfExists: () => Promise<void>
}

const useBifoldAgentSetup = (): AgentSetupReturnType => {
  const [agent, setAgent] = useState<BifoldAgent | null>(null)
  const agentInstanceRef = useRef<BifoldAgent | null>(null)
  const kemListenerRef = useRef<BifoldAgent | null>(null)
  const [store, dispatch] = useStore()
  const [cacheSchemas, cacheCredDefs, logger, indyLedgers, bridge] = useServices([
    TOKENS.CACHE_SCHEMAS,
    TOKENS.CACHE_CRED_DEFS,
    TOKENS.UTIL_LOGGER,
    TOKENS.UTIL_LEDGERS,
    TOKENS.UTIL_AGENT_BRIDGE,
    TOKENS.UTIL_REFRESH_ORCHESTRATOR,
  ])

  const registerKemAutoExchange = useCallback(
    (targetAgent: BifoldAgent) => {
      if (kemListenerRef.current === targetAgent) return
      kemListenerRef.current = targetAgent

      targetAgent.events.on(DidCommConnectionEventTypes.DidCommConnectionStateChanged, async (event) => {
        const { connectionRecord } = event.payload as { connectionRecord?: DidCommConnectionRecord }
        if (!connectionRecord || connectionRecord.state !== DidCommDidExchangeState.Completed) return
        try {
          await autoKemExchangeForConnection(targetAgent, connectionRecord.id)
        } catch (error) {
          logger.warn(`KEM auto-exchange failed on connection complete: ${error}`)
        }
      })

      targetAgent.events.on(DidCommBasicMessageEventTypes.DidCommBasicMessageStateChanged, async (event) => {
        const { basicMessageRecord } = event.payload as { basicMessageRecord?: DidCommBasicMessageRecord }
        if (!basicMessageRecord || basicMessageRecord.role !== 'receiver') return
        if (!tryParseKemMessage(basicMessageRecord.content)) return
        if (!basicMessageRecord.connectionId) return
        try {
          await autoKemExchangeForConnection(targetAgent, basicMessageRecord.connectionId)
        } catch (error) {
          logger.warn(`KEM auto-accept failed on incoming message: ${error}`)
        }
      })
    },
    [logger]
  )

  const calendarListenerRef = useRef<BifoldAgent | null>(null)
  const registerCalendarNotifications = useCallback(
    (targetAgent: BifoldAgent) => {
      if (calendarListenerRef.current === targetAgent) return
      calendarListenerRef.current = targetAgent

      // Listen for incoming calendar invitations
      targetAgent.events.on(CalendarEventTypes.CalendarEventStateChanged, (event: any) => {
        const { eventRecord, action } = event.payload || {}
        if (!eventRecord) return
        const role = eventRecord.role
        const title = eventRecord.event?.title || 'Calendar Event'
        // Only notify for incoming events (invitee role)
        if (role === 'invitee' && (action === 'invite' || action === 'propose')) {
          // Emit a DeviceEvent that the notification system can pick up
          const { DeviceEventEmitter } = require('react-native')
          DeviceEventEmitter.emit('CalendarInviteReceived', {
            eventId: eventRecord.eventId,
            title,
            type: eventRecord.event?.type || 'meeting',
          })
          logger.info(`[Calendar] Received invite: ${title}`)
        }
      })

      // Listen for reminders
      targetAgent.events.on(CalendarEventTypes.CalendarReminderTriggered, (event: any) => {
        const { eventRecord } = event.payload || {}
        if (!eventRecord) return
        const { DeviceEventEmitter } = require('react-native')
        DeviceEventEmitter.emit('CalendarReminderTriggered', {
          eventId: eventRecord.eventId,
          title: eventRecord.event?.title || 'Reminder',
        })
        logger.info(`[Calendar] Reminder: ${eventRecord.event?.title}`)
      })
    },
    [logger]
  )

  const autoKemExchangeForExistingConnections = useCallback(
    async (targetAgent: BifoldAgent) => {
      try {
        const connections = await targetAgent.connections.getAll()
        for (const connection of connections) {
          if (connection.state !== DidCommDidExchangeState.Completed) continue
          await autoKemExchangeForConnection(targetAgent, connection.id)
        }
      } catch (error) {
        logger.warn(`KEM auto-exchange scan failed: ${error}`)
      }
    },
    [logger]
  )

  const createNewAgent = useCallback(
    async (walletSecret: WalletSecret, mediatorUrl: string): Promise<BifoldAgent> => {
      const newAgent = new Agent({
        config: {
          logger,
          autoUpdateStorageOnStartup: true,
        },
        dependencies: agentDependencies,
        modules: getAgentModules({
          walletId: walletSecret.id,
          walletKey: walletSecret.key,
          logger,
          indyNetworks: indyLedgers,
          mediatorInvitationUrl: mediatorUrl,
          txnCache: {
            capacity: 1000,
            expiryOffsetMs: 1000 * 60 * 60 * 24 * 7,
            path: CachesDirectoryPath + '/txn-cache',
          },
        }) as any,
      } as any)
      // Credo 0.6.x exposes module apis on `agent.modules`, and DIDComm apis on `agent.didcomm`.
      // Spread module APIs onto agent for backward compat (agent.connections, agent.proofs, etc.)
      // Skip properties that conflict with BaseAgent getters (config, context, isInitialized)
      const skipKeys = new Set(['config', 'context', 'isInitialized', 'constructor'])
      const safeAssign = (target: any, source: any) => {
        for (const key of Object.keys(source)) {
          if (!skipKeys.has(key)) {
            try { target[key] = source[key] } catch { /* skip getter-only props */ }
          }
        }
      }
      safeAssign(newAgent, newAgent.modules)
      if (newAgent.didcomm) safeAssign(newAgent, newAgent.didcomm)

      return newAgent as unknown as BifoldAgent
    },
    [store.preferences.walletName, logger, indyLedgers]
  )

  const migrateIfRequired = useCallback(
    async (newAgent: BifoldAgent, walletSecret: WalletSecret) => {
      // If we haven't migrated to Aries Askar yet, we need to do this before we initialize the agent.
      if (!store.migration.didMigrateToAskar) {
        logger.warn(
          '[Migration] Indy SDK to Askar migration is not supported on this Credo version. Skipping migration and marking as migrated.'
        )
        dispatch({
          type: DispatchAction.DID_MIGRATE_TO_ASKAR,
        })
      }
    },
    [store.migration.didMigrateToAskar, dispatch, logger]
  )

  const restartExistingAgent = useCallback(
    async (agent: BifoldAgent, walletSecret: WalletSecret): Promise<BifoldAgent | undefined> => {
      try {
        // In Credo 0.6.x the wallet/store config is provided when the AskarModule is created.
        // This means we can't "re-open" an existing agent with a new key; we need to recreate the agent.
        try {
          await agent.shutdown()
        } catch (error) {
          logger.warn(`Agent shutdown before restart failed with error ${error}`)
        }

        const mediatorUrl = store.preferences.selectedMediator
        const restartedAgent = await createNewAgent(walletSecret, mediatorUrl)
        await migrateIfRequired(restartedAgent, walletSecret)
        await restartedAgent.initialize()

        return restartedAgent
      } catch (error) {
        logger.warn(`Agent restart failed with error ${error}`)
        // if the existing agents wallet cannot be opened or initialize() fails it was
        // again not a clean shutdown and the agent should be replaced, not restarted
        return
      }
    },
    [createNewAgent, logger, migrateIfRequired, store.preferences.selectedMediator]
  )

  const warmUpCache = useCallback(
    async (newAgent: BifoldAgent) => {
      const poolService = newAgent.dependencyManager.resolve(IndyVdrPoolService) as unknown as IndyVdrPoolService
      cacheCredDefs.forEach(async ({ did, id }) => {
        const pool = await poolService.getPoolForDid(newAgent.context, did)
        const credDefRequest = new GetCredentialDefinitionRequest({ credentialDefinitionId: id })
        await pool.pool.submitRequest(credDefRequest)
      })

      cacheSchemas.forEach(async ({ did, id }) => {
        const pool = await poolService.getPoolForDid(newAgent.context, did)
        const schemaRequest = new GetSchemaRequest({ schemaId: id })
        await pool.pool.submitRequest(schemaRequest)
      })
    },
    [cacheCredDefs, cacheSchemas]
  )

  const initializeAgent = useCallback(
    async (walletSecret: WalletSecret): Promise<void> => {
      const mediatorUrl = store.preferences.selectedMediator
      logger.info(`[Env] MEDIATOR_URL: ${Config.MEDIATOR_URL ?? ''}`)
      logger.info(`[AgentSetup] selectedMediator: ${store.preferences.selectedMediator ?? ''}`)
      logger.info('Checking for existing agent...')
      if (agentInstanceRef.current) {
        const restartedAgent = await restartExistingAgent(agentInstanceRef.current, walletSecret)
        if (restartedAgent) {
          logger.info('Successfully restarted existing agent...')
          try {
            restartedAgent.didcomm?.features.register(
              new DidCommProtocol({
                id: KEM_PROTOCOL_URI,
              })
            )
          } catch (error) {
            logger.warn(`Failed to register KEM protocol feature: ${error}`)
          }
          registerKemAutoExchange(restartedAgent)
          registerCalendarNotifications(restartedAgent)
          await autoKemExchangeForExistingConnections(restartedAgent)
          agentInstanceRef.current = restartedAgent
          setAgent(restartedAgent)
          bridge.setAgent(restartedAgent)
          return
        }
      }

      logger.info('Creating new agent...')
      const newAgent = await createNewAgent(walletSecret, mediatorUrl)

      logger.info('Migrating if required...')
      await migrateIfRequired(newAgent, walletSecret)

      logger.info('Initializing agent...')
      // Walk the full cause chain — Credo wraps errors 3-4 levels deep.
      const collectErrMsg = (err: any, depth = 0): string => {
        if (!err || depth > 10) return ''
        const m = String(err?.message || '') + ' ' + String(err?.errorMessage || '')
        return m + ' ' + collectErrMsg(err?.cause, depth + 1)
      }

      let agentToUse = newAgent
      try {
        await newAgent.initialize()
      } catch (initError: any) {
        const errMsg = collectErrMsg(initError)
        logger.warn(`[AgentSetup] init error (chain): ${errMsg}`)

        // "table config already exists" means the Askar SQLite DB was already provisioned
        // (by checkWalletPIN or a previous install). Delete the stale store and retry.
        if (!errMsg.includes('already exists')) {
          throw initError
        }

        logger.warn('[AgentSetup] Stale wallet DB detected — cleaning up and retrying...')
        const walletDir = `${new agentDependencies.FileSystem().dataPath}/wallet/${walletSecret.id}`
        const dbPath = `${walletDir}/sqlite.db`

        // Try Askar's clean removal first (closes open handles before deleting)
        try {
          const { Store } = require('@openwallet-foundation/askar-react-native')
          await Store.remove(`sqlite://${dbPath}`)
          logger.info(`[AgentSetup] Store.remove succeeded`)
        } catch (removeErr: any) {
          logger.warn(`[AgentSetup] Store.remove failed: ${removeErr?.message}`)
        }

        // Belt-and-suspenders: delete the entire wallet directory via RNFS
        try {
          const RNFS = require('react-native-fs')
          if (await RNFS.exists(walletDir)) {
            await RNFS.unlink(walletDir)
            logger.info(`[AgentSetup] Deleted stale wallet dir: ${walletDir}`)
          }
        } catch (e: any) {
          logger.warn(`[AgentSetup] RNFS wallet dir cleanup failed: ${e?.message}`)
        }

        const freshAgent = await createNewAgent(walletSecret, mediatorUrl)
        try {
          await freshAgent.initialize()
        } catch (retryError: any) {
          logger.error(`[AgentSetup] Retry after cleanup also failed: ${collectErrMsg(retryError)}`)
          throw retryError
        }
        agentToUse = freshAgent
      }

      try {
        agentToUse.didcomm?.features.register(
          new DidCommProtocol({
            id: KEM_PROTOCOL_URI,
          })
        )
      } catch (error) {
        logger.warn(`Failed to register KEM protocol feature: ${error}`)
      }
      registerKemAutoExchange(agentToUse)
      registerCalendarNotifications(agentToUse)
      await autoKemExchangeForExistingConnections(agentToUse)

      logger.info('Creating link secret if required...')
      logger.info(`[LINK-DEBUG] agent.modules keys: ${Object.keys((agentToUse as any).modules || {})}`)
      logger.info(`[LINK-DEBUG] anoncreds type: ${typeof (agentToUse as any).modules?.anoncreds}`)
      logger.info(`[LINK-DEBUG] anoncreds.createLinkSecret type: ${typeof (agentToUse as any).modules?.anoncreds?.createLinkSecret}`)
      await createLinkSecretIfRequired(agentToUse)

      logger.info('Warming up cache...')
      await warmUpCache(agentToUse)

      logger.info('Agent initialized successfully')
      agentInstanceRef.current = agentToUse
      setAgent(agentToUse)
      bridge.setAgent(agentToUse)
    },
    [
      logger,
      restartExistingAgent,
      registerKemAutoExchange,
      registerCalendarNotifications,
      autoKemExchangeForExistingConnections,
      createNewAgent,
      migrateIfRequired,
      warmUpCache,
      store.preferences.selectedMediator,
      bridge,
    ]
  )

  const shutdownAndClearAgentIfExists = useCallback(async () => {
    if (agent) {
      try {
        await agent.shutdown()
      } catch (error) {
        logger.error(`Error shutting down agent with shutdownAndClearAgentIfExists: ${error}`)
      } finally {
        bridge.clearAgent()
        setAgent(null)
      }
    }
  }, [agent, logger, bridge])

  return { agent, initializeAgent, shutdownAndClearAgentIfExists }
}

export default useBifoldAgentSetup
