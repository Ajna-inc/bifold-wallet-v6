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
      try {
        await newAgent.initialize()
      } catch (initError: any) {
        // Walk the full cause chain — Credo wraps errors 3-4 levels deep, so the
        // actual "table config already exists" lives in cause.cause.cause.message.
        const collectErrMsg = (err: any, depth = 0): string => {
          if (!err || depth > 10) return ''
          const m = String(err?.message || '') + ' ' + String(err?.errorMessage || '')
          return m + ' ' + collectErrMsg(err?.cause, depth + 1)
        }
        const errMsg = collectErrMsg(initError)
        logger.warn(`[AgentSetup] init error (chain): ${errMsg}`)
        // Handle "table config already exists" — Askar DB persists after uninstall on some devices.
        // Remove the stale SQLite file and recreate the agent from scratch.
        if (errMsg.includes('already exists')) {
          logger.warn('[AgentSetup] Store already exists from previous install, removing stale DB and retrying...')
          const walletDir = `${new agentDependencies.FileSystem().dataPath}/wallet/${walletSecret.id}`
          const dbPath = `${walletDir}/sqlite.db`
          // First try Askar's clean removal (closes any open handles + drops file)
          try {
            const { Store } = require('@openwallet-foundation/askar-react-native')
            const uri = `sqlite://${dbPath}`
            logger.info(`[AgentSetup] Store.remove at: ${uri}`)
            await Store.remove(uri)
          } catch (removeErr: any) {
            logger.warn(`[AgentSetup] Store.remove failed (will fall back to file delete): ${removeErr?.message}`)
          }
          // Belt-and-suspenders: delete the SQLite file + journal + WAL + SHM siblings,
          // then nuke the wallet directory entirely. Some Android paths don't get fully
          // cleaned by Store.remove (or pm clear) and leave the journal behind, which
          // causes the "table config already exists" error to recur.
          try {
            const RNFS = require('react-native-fs')
            for (const f of [dbPath, `${dbPath}-journal`, `${dbPath}-wal`, `${dbPath}-shm`]) {
              try {
                if (await RNFS.exists(f)) {
                  await RNFS.unlink(f)
                  logger.info(`[AgentSetup] Deleted stale file: ${f}`)
                }
              } catch (e: any) {
                logger.warn(`[AgentSetup] Failed to delete ${f}: ${e?.message}`)
              }
            }
            try {
              if (await RNFS.exists(walletDir)) {
                await RNFS.unlink(walletDir)
                logger.info(`[AgentSetup] Deleted wallet dir: ${walletDir}`)
              }
            } catch (e: any) {
              logger.warn(`[AgentSetup] Failed to delete wallet dir: ${e?.message}`)
            }
          } catch (e: any) {
            logger.warn(`[AgentSetup] RNFS cleanup failed: ${e?.message}`)
          }
          // Recreate agent and initialize fresh
          const freshAgent = await createNewAgent(walletSecret, mediatorUrl)
          await freshAgent.initialize()
          // Copy properties from fresh agent to newAgent so callers use the right instance
          const skipKeys2 = new Set(['config', 'context', 'isInitialized', 'constructor'])
          for (const key of Object.keys(freshAgent)) {
            if (!skipKeys2.has(key)) {
              try { (newAgent as any)[key] = (freshAgent as any)[key] } catch {}
            }
          }
        } else {
          throw initError
        }
      }
      try {
        newAgent.didcomm?.features.register(
          new DidCommProtocol({
            id: KEM_PROTOCOL_URI,
          })
        )
      } catch (error) {
        logger.warn(`Failed to register KEM protocol feature: ${error}`)
      }
      registerKemAutoExchange(newAgent)
      registerCalendarNotifications(newAgent)
      await autoKemExchangeForExistingConnections(newAgent)

      logger.info('Creating link secret if required...')
      logger.info(`[LINK-DEBUG] agent.modules keys: ${Object.keys((newAgent as any).modules || {})}`)
      logger.info(`[LINK-DEBUG] anoncreds type: ${typeof (newAgent as any).modules?.anoncreds}`)
      logger.info(`[LINK-DEBUG] anoncreds.createLinkSecret type: ${typeof (newAgent as any).modules?.anoncreds?.createLinkSecret}`)
      await createLinkSecretIfRequired(newAgent)

      logger.info('Warming up cache...')
      await warmUpCache(newAgent)

      logger.info('Agent initialized successfully')
      agentInstanceRef.current = newAgent
      setAgent(newAgent)
      bridge.setAgent(newAgent)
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
