import type { Agent } from '@credo-ts/core'
import type { DidCommApi } from '@credo-ts/didcomm'

export type BifoldAgent = Agent<any> & DidCommApi<any>
