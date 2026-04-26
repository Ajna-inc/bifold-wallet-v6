/**
 * Mock agent with all @ajna-inc DIDComm modules.
 * Use in screen tests that call agent.modules.<name>.
 */
export const createMockAgent = () => ({
  modules: {
    calendar: {
      listEvents: jest.fn().mockResolvedValue([]),
      getUpcomingEvents: jest.fn().mockResolvedValue([]),
      getEvent: jest.fn().mockResolvedValue(null),
      propose: jest.fn().mockResolvedValue({}),
      invite: jest.fn().mockResolvedValue({}),
      accept: jest.fn().mockResolvedValue({}),
      decline: jest.fn().mockResolvedValue({}),
      sendReminder: jest.fn().mockResolvedValue(undefined),
    },
    signing: {
      getById: jest.fn().mockResolvedValue(null),
      getAll: jest.fn().mockResolvedValue([]),
      requestSigning: jest.fn().mockResolvedValue({}),
      consentToSign: jest.fn().mockResolvedValue({}),
      sign: jest.fn().mockResolvedValue({}),
      decline: jest.fn().mockResolvedValue({}),
    },
    vaults: {
      list: jest.fn().mockResolvedValue([]),
      getInfo: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ vaultId: 'v1', docId: 'd1' }),
      open: jest.fn().mockResolvedValue(new Uint8Array()),
      delete: jest.fn().mockResolvedValue(undefined),
    },
    poe: {
      getAll: jest.fn().mockResolvedValue([]),
      getById: jest.fn().mockResolvedValue(null),
      submitProof: jest.fn().mockResolvedValue({}),
      declineProposal: jest.fn().mockResolvedValue({}),
    },
    workflow: {
      status: jest.fn().mockResolvedValue({
        instance_id: 'wf-1',
        state: 'start',
        status: 'awaiting_input',
        context: {},
        ui: [],
        actions: [],
      }),
      advance: jest.fn().mockResolvedValue({}),
      start: jest.fn().mockResolvedValue({}),
    },
    anoncreds: {
      getLinkSecretIds: jest.fn().mockResolvedValue(['default']),
    },
  },
  credentials: {
    getById: jest.fn().mockResolvedValue(null),
    getFormatData: jest.fn().mockResolvedValue({}),
  },
  proofs: {
    getFormatData: jest.fn().mockResolvedValue({}),
    acceptRequest: jest.fn().mockResolvedValue({}),
    declineRequest: jest.fn().mockResolvedValue({}),
    sendProblemReport: jest.fn().mockResolvedValue({}),
  },
  connections: {
    findById: jest.fn().mockResolvedValue(null),
    deleteById: jest.fn().mockResolvedValue(undefined),
  },
  events: {
    on: jest.fn().mockReturnValue({ off: jest.fn() }),
  },
  context: {
    dependencyManager: {
      resolve: jest.fn().mockReturnValue({
        getAll: jest.fn().mockResolvedValue([]),
        findByConnection: jest.fn().mockResolvedValue([]),
      }),
    },
  },
})
