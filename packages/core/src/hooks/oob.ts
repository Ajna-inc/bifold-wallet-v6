import { DidCommOutOfBandRecord } from '@credo-ts/didcomm'
import { useAgent } from '@credo-ts/react-hooks'
import { useState } from 'react'
import type { BifoldAgent } from '../utils/agent'

export const useOutOfBandByReceivedInvitationId = (
  receivedInvitationId: string
): DidCommOutOfBandRecord | undefined => {
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined

  const [oob, setOob] = useState<DidCommOutOfBandRecord | undefined>(undefined)
  if (!oob) {
    agent?.oob.findByReceivedInvitationId(receivedInvitationId).then((res: DidCommOutOfBandRecord | null) => {
      if (res) {
        setOob(res)
      }
    })
  }
  return oob
}
