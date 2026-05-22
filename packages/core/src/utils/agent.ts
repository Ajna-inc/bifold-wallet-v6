import {
  AnonCredsDidCommCredentialFormatService,
  AnonCredsModule,
  AnonCredsDidCommProofFormatService,
  DataIntegrityDidCommCredentialFormatService,
  LegacyIndyDidCommCredentialFormatService,
  LegacyIndyDidCommProofFormatService,
} from '@credo-ts/anoncreds'
import { AskarModule } from '@credo-ts/askar'
import {
  Agent,
  DidsModule,
  JwkDidResolver,
  KeyDidResolver,
  PeerDidResolver,
  WebDidResolver,
  JwkDidRegistrar,
  KeyDidRegistrar,
  X509Module,
} from '@credo-ts/core'
import {
  DidCommAutoAcceptCredential,
  DidCommAutoAcceptProof,
  DidCommCredentialV2Protocol,
  DidCommHttpOutboundTransport,
  type DidCommApi,
  DidCommMediatorPickupStrategy,
  DidCommDifPresentationExchangeProofFormatService,
  DidCommModule,
  DidCommProofV2Protocol,
  DidCommWsOutboundTransport,
} from '@credo-ts/didcomm'
import Config from 'react-native-config'
import { IndyVdrAnonCredsRegistry, IndyVdrModule, IndyVdrPoolConfig } from '@credo-ts/indy-vdr'
import { indyVdr } from '@hyperledger/indy-vdr-react-native'
import { OpenId4VcModule } from '@credo-ts/openid4vc'
import { PushNotificationsApnsModule, PushNotificationsFcmModule } from '@credo-ts/push-notifications'
import { WebVhDidResolver } from '@credo-ts/webvh'
import { useAgent } from '@credo-ts/react-hooks'
import { anoncreds } from '@hyperledger/anoncreds-react-native' 
import { registerAnoncreds } from '@hyperledger/anoncreds-shared'
import { askar } from '@openwallet-foundation/askar-react-native'
import { EthereumLedgerService, KanonAnonCredsRegistry, KanonDIDRegistrar, KanonDIDResolver, KanonModule, KanonModuleConfig } from 'kanon-react-native'
import { WorkflowModule } from '@ajna-inc/workflow'
import { WebRTCModule } from '@ajna-inc/webrtc'
import { CalendarModule } from '@ajna-inc/calendar'
import { SigningModule } from '@ajna-inc/signing'
// TODO: @ajna-inc/vaults uses WASM + import.meta which Metro can't handle
// import { VaultsModule } from '@ajna-inc/vaults'
import { PoeModule } from '@ajna-inc/poe'
import { OpenBadgesModule } from '@ajna-inc/openbadges'

interface GetAgentModulesOptions {
  walletId: string
  walletKey: string
  indyNetworks?: IndyVdrPoolConfig[]
  mediatorInvitationUrl?: string
  txnCache?: { capacity: number; expiryOffsetMs: number; path?: string }
}

export type BifoldAgent = Agent<any> & DidCommApi<any>
registerAnoncreds({ lib: anoncreds as any })

/**
 * Constructs the modules to be used in the agent setup
 * @param indyNetworks
 * @param mediatorInvitationUrl determine which mediator to use
 * @param txnCache optional local cache config for indyvdr
 * @returns modules to be used in agent setup
 */
export function getAgentModules({ walletId, walletKey, indyNetworks, mediatorInvitationUrl, txnCache: _txnCache }: GetAgentModulesOptions) {
  const indyCredentialFormat = new LegacyIndyDidCommCredentialFormatService()
  const indyProofFormat = new LegacyIndyDidCommProofFormatService()
  const kanonRpcUrl = Config.KANON_RPC_URL
  const kanonContractAddress = Config.KANON_CONTRACT_ADDRESS

  const ethConfig = new KanonModuleConfig({
    contractAddress: kanonContractAddress || '0x42699A7612A82f1d9C36148af9C77354759b210b',
    networks: [
      {
        network: 'besu',
        rpcUrl: kanonRpcUrl || 'https://besu.essi.studio',
        // dummy private key since not a registrar
        privateKey: '0x00000000002a655b0cca24b8029acb27738fe32d131ceaa9a43fd9929c4e6116',
      },
    ],
  })
  const ledgerService = new EthereumLedgerService(ethConfig);
  return {
    askar: new AskarModule({
      askar,
      store: {
        id: walletId,
        key: walletKey,
        keyDerivationMethod: 'kdf:argon2i:mod',
      },
    }),
    indyVdr: new IndyVdrModule({
      indyVdr,
      networks: indyNetworks as [IndyVdrPoolConfig, ...IndyVdrPoolConfig[]],
    }),
    anoncreds: new AnonCredsModule({
      // TODO: upgrade @hyperledger/anoncreds-react-native to align @hyperledger/anoncreds-shared versions (0.3.x)
      anoncreds: anoncreds as any,
      registries: [new IndyVdrAnonCredsRegistry(), new KanonAnonCredsRegistry()],
    }),
    didcomm: new DidCommModule({
      transports: {
        outbound: [new DidCommWsOutboundTransport(), new DidCommHttpOutboundTransport()],
      },
      connections: {
        autoAcceptConnections: true,
      },
      credentials: {
        autoAcceptCredentials: DidCommAutoAcceptCredential.ContentApproved,
        credentialProtocols: [
          new DidCommCredentialV2Protocol({
            credentialFormats: [
              indyCredentialFormat,
              new AnonCredsDidCommCredentialFormatService(),
              new DataIntegrityDidCommCredentialFormatService(),
            ],
          }),
        ],
      },
      proofs: {
        autoAcceptProofs: DidCommAutoAcceptProof.ContentApproved,
        proofProtocols: [
          new DidCommProofV2Protocol({
            proofFormats: [
              indyProofFormat,
              new AnonCredsDidCommProofFormatService(),
              new DidCommDifPresentationExchangeProofFormatService(),
            ],
          }),
        ],
      },
      mediationRecipient: {
        mediatorInvitationUrl: mediatorInvitationUrl,
        // PickUpV2 (HTTP polling). LiveMode is skipped because WebSocket to the
        // current mediator stack times out reliably (h2 ALPN preference + OkHttp
        // 4.x doesn't speak RFC 8441), and each WS retry adds ~10s to message
        // delivery latency. Fast HTTP polling gives sub-second turnaround.
        mediatorPickupStrategy: DidCommMediatorPickupStrategy.PickUpV2,
        mediatorPollingInterval: 1000,
      },
    }),
    kanon: new KanonModule(ethConfig),
    // TODO: @credo-ts/push-notifications 0.7.0 is Credo 5 — needs upgrade for Credo 6
    // pushNotificationsFcm: new PushNotificationsFcmModule(),
    // pushNotificationsApns: new PushNotificationsApnsModule(),
    openid4vc: new OpenId4VcModule({}),
    x509: new X509Module({
      // Trust the issuer certificate chain embedded in the mdoc at verification time.
      // Replace with pinned root CA PEM strings for production deployments.
      getTrustedCertificatesForVerification: async (_agentContext: any, { certificateChain }: any) =>
        certificateChain.map((cert: any) => cert.toString('pem')),
    }),
    dids: new DidsModule({
      resolvers: [
        new WebVhDidResolver(),
        new WebDidResolver(),
        new JwkDidResolver(),
        new KeyDidResolver(),
        new PeerDidResolver(),
        new KanonDIDResolver(ledgerService)
      ],
      registrars: [new JwkDidRegistrar(), new KeyDidRegistrar(), new KanonDIDRegistrar(ledgerService)],
    }),
    workflow: new WorkflowModule({
      enableProblemReport: true,
      enablePaymentsEventMapping: false,
      enableAutoDiscoverOnStart: true,
      discoveryTimeoutMs: 30000,
    }),
    webrtc: new WebRTCModule({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
      defaultPolicy: 'all',
      defaultTrickle: true,
    }),
    calendar: new CalendarModule(),
    signing: new SigningModule(),
    // vaults: excluded — WASM + import.meta incompatible with Metro
    poe: new PoeModule(),
    openbadges: new OpenBadgesModule({}),
  }
}

interface MyAgentContextInterface {
  loading: boolean
  agent: BifoldAgent
}

export const useAppAgent = useAgent as () => MyAgentContextInterface

export const createLinkSecretIfRequired = async (agent: Agent) => {
  // If we don't have any link secrets yet, we will create a
  // default link secret that will be used for all anoncreds
  // credential requests.
  const anoncredsApi = (agent.modules as any)?.anoncreds
  if (!anoncredsApi) {
    console.warn('[createLinkSecret] anoncreds module not available on agent.modules')
    return
  }
  try {
    console.log('[createLinkSecret] holderService:', typeof anoncredsApi.anonCredsHolderService)
    console.log('[createLinkSecret] linkSecretRepo:', typeof anoncredsApi.anonCredsLinkSecretRepository)
    const linkSecretIds = await anoncredsApi.getLinkSecretIds()
    console.log('[createLinkSecret] existing secrets:', linkSecretIds.length)
    if (linkSecretIds.length === 0) {
      await anoncredsApi.createLinkSecret({
        setAsDefault: true,
      })
    }
  } catch (e: unknown) {
    console.error('[createLinkSecret] FAILED:', (e as Error)?.message, (e as Error)?.stack?.substring(0, 300))
  }
}
