import {
  DidCommBasicMessageRecord as BasicMessageRecord,
  DidCommConnectionRecord as ConnectionRecord,
  DidCommCredentialExchangeRecord as CredentialExchangeRecord,
  DidCommCredentialState as CredentialState,
  DidCommProofExchangeRecord as ProofExchangeRecord,
  DidCommProofState as ProofState,
} from '@credo-ts/didcomm'
import { useBasicMessagesByConnectionId } from '@credo-ts/react-hooks'
import { isPresentationReceived } from '@bifold/verifier'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import React, { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Linking } from 'react-native'
import type { WorkflowInstanceRecord } from '@ajna-inc/workflow'

import { ChatEvent } from '../components/chat/ChatEvent'
import { ExtendedChatMessage, CallbackType } from '../components/chat/ChatMessage'
import { useStore } from '../contexts/store'
import { useTheme } from '../contexts/theme'
import { useCredentialsByConnectionId } from './credentials'
import { useProofsByConnectionId } from './proofs'
import { useWorkflows } from './useWorkflows'
import { Role } from '../types/chat'
import { RootStackParams, ContactStackParams, Screens, Stacks } from '../types/navigators'
import {
  getConnectionName,
  getCredentialEventLabel,
  getCredentialEventRole,
  getMessageEventRole,
  getProofEventLabel,
  getProofEventRole,
} from '../utils/helpers'
import { ThemedText } from '../components/texts/ThemedText'
import { isKemMessage } from '../services/kem'

/**
 * Determines the callback to be called when the button below a given chat message is pressed, if it exists.
 *
 * eg. 'View offer' -> opens the credential offer screen
 *
 * @param {CredentialExchangeRecord | ProofExchangeRecord} record - The record to determine the callback type for.
 * @returns {CallbackType} The callback type for the given record.
 */
const callbackTypeForMessage = (record: CredentialExchangeRecord | ProofExchangeRecord) => {
  if (
    record instanceof CredentialExchangeRecord &&
    (record.state === CredentialState.Done || record.state === CredentialState.OfferReceived)
  ) {
    return CallbackType.CredentialOffer
  }

  if (
    (record instanceof ProofExchangeRecord && isPresentationReceived(record) && record.isVerified !== undefined) ||
    record.state === ProofState.RequestReceived ||
    (record.state === ProofState.Done && record.isVerified === undefined)
  ) {
    return CallbackType.ProofRequest
  }

  if (
    record instanceof ProofExchangeRecord &&
    (record.state === ProofState.PresentationSent || record.state === ProofState.Done)
  ) {
    return CallbackType.PresentationSent
  }
}

/**
 * Custom hook for retrieving chat messages for a given connection. This hook includes some of
 * the JSX for rendering the chat messages, including the logic for handling links in messages.
 *
 * @param {ConnectionRecord} connection - The connection to retrieve chat messages for.
 * @returns {ExtendedChatMessage[]} The chat messages for the given connection.
 */
export const useChatMessagesByConnection = (connection: ConnectionRecord): ExtendedChatMessage[] => {
  const [messages, setMessages] = useState<Array<ExtendedChatMessage>>([])
  const [store] = useStore()
  const { t } = useTranslation()
  const { ChatTheme: theme, ColorPalette } = useTheme()
  const navigation = useNavigation<StackNavigationProp<RootStackParams | ContactStackParams>>()
  const basicMessages = useBasicMessagesByConnectionId(connection?.id)
  const credentials = useCredentialsByConnectionId(connection?.id)
  const proofs = useProofsByConnectionId(connection?.id)
  const { instances: workflows } = useWorkflows(connection?.id)
  const [theirLabel, setTheirLabel] = useState(() => {
    const name = getConnectionName(connection, store.preferences.alternateContactNames)
    return /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(name) ? (connection?.theirLabel || 'Contact') : name
  })

  // This useEffect is for properly rendering changes to the alt contact name, useMemo did not pick them up
  useEffect(() => {
    const name = getConnectionName(connection, store.preferences.alternateContactNames)
    setTheirLabel(/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(name) ? (connection?.theirLabel || 'Contact') : name)
  }, [connection, store.preferences.alternateContactNames])

  useEffect(() => {
    const transformedMessages: Array<ExtendedChatMessage> = basicMessages
      .filter((record: BasicMessageRecord) => !isKemMessage(record.content))
      .map((record: BasicMessageRecord) => {
      const role = getMessageEventRole(record)
      // eslint-disable-next-line
      const linkRegex = /(?:https?\:\/\/\w+(?:\.\w+)+\S*)|(?:[\w\d\.\_\-]+@\w+(?:\.\w+)+)/gim
      // eslint-disable-next-line
      const mailRegex = /^[\w\d\.\_\-]+@\w+(?:\.\w+)+$/gim
      const links = record.content.match(linkRegex) ?? []
      const handleLinkPress = (link: string) => {
        if (link.match(mailRegex)) {
          link = 'mailto:' + link
        }
        Linking.openURL(link)
      }
      const msgText = (
        <ThemedText style={role === Role.me ? theme.rightText : theme.leftText}>
          {record.content.split(linkRegex).map((split: string, i: number) => {
            if (i < links.length) {
              const link = links[i]
              return (
                <Fragment key={`${record.id}-${i}`}>
                  <ThemedText>{split}</ThemedText>
                  <ThemedText
                    onPress={() => handleLinkPress(link)}
                    style={{ color: ColorPalette.brand.link, textDecorationLine: 'underline' }}
                    accessibilityRole={'link'}
                  >
                    {link}
                  </ThemedText>
                </Fragment>
              )
            }
            return <ThemedText key={`${record.id}-${i}`}>{split}</ThemedText>
          })}
        </ThemedText>
      )

      return {
        _id: record.id,
        text: record.content,
        renderEvent: () => msgText,
        createdAt: record.createdAt,
        type: record.type,
        user: { _id: role },
      }
      })

    transformedMessages.push(
      ...credentials.map((record: CredentialExchangeRecord) => {
        const role = getCredentialEventRole(record)
        const userLabel = role === Role.me ? t('Chat.UserYou') : theirLabel
        const actionLabel = t(getCredentialEventLabel(record) as any)

        return {
          _id: record.id,
          text: actionLabel,
          renderEvent: () => <ChatEvent role={role} userLabel={userLabel} actionLabel={actionLabel} />,
          createdAt: record.createdAt,
          type: record.type,
          user: { _id: role },
          messageOpensCallbackType: callbackTypeForMessage(record),
          onDetails: () => {
            const navMap: { [key in CredentialState]?: () => void } = {
              [CredentialState.Done]: () => {
                navigation.navigate(Stacks.ContactStack as any, {
                  screen: Screens.CredentialDetails,
                  params: { credentialId: record.id },
                })
              },
              [CredentialState.OfferReceived]: () => {
                // if we are in the contact stack, use the parent navigator
                if (navigation.getParent()) {
                  navigation.getParent()?.navigate(Stacks.ConnectionStack, {
                    screen: Screens.Connection,
                    params: { credentialId: record.id },
                  })
                } else {
                  // if we are in the root stack, use the current navigator
                  navigation.navigate(Stacks.ConnectionStack as any, {
                    screen: Screens.Connection,
                    params: { credentialId: record.id },
                  })
                }
              },
            }
            const nav = navMap[record.state]
            if (nav) {
              nav()
            }
          },
        }
      })
    )

    transformedMessages.push(
      ...proofs.map((record: ProofExchangeRecord) => {
        const role = getProofEventRole(record)
        const userLabel = role === Role.me ? t('Chat.UserYou') : theirLabel
        const actionLabel = t(getProofEventLabel(record) as any)

        return {
          _id: record.id,
          text: actionLabel,
          renderEvent: () => <ChatEvent role={role} userLabel={userLabel} actionLabel={actionLabel} />,
          createdAt: record.createdAt,
          type: record.type,
          user: { _id: role },
          messageOpensCallbackType: callbackTypeForMessage(record),
          onDetails: () => {
            const toProofDetails = () => {
              navigation.navigate(Stacks.ContactStack as any, {
                screen: Screens.ProofDetails,
                params: {
                  recordId: record.id,
                  isHistory: true,
                  senderReview:
                    record.state === ProofState.PresentationSent ||
                    (record.state === ProofState.Done && record.isVerified === undefined),
                },
              })
            }
            const navMap: { [key in ProofState]?: () => void } = {
              [ProofState.Done]: toProofDetails,
              [ProofState.PresentationSent]: toProofDetails,
              [ProofState.PresentationReceived]: toProofDetails,
              [ProofState.RequestReceived]: () => {
                // if we are in the contact stack, use the parent navigator
                if (navigation.getParent()) {
                  navigation.getParent()?.navigate(Stacks.ConnectionStack, {
                    screen: Screens.Connection,
                    params: { proofId: record.id },
                  })
                } else {
                  // if we are in the root stack, use the current navigator
                  navigation.navigate(Stacks.ConnectionStack as any, {
                    screen: Screens.Connection,
                    params: { proofId: record.id },
                  })
                }
              },
            }
            const nav = navMap[record.state]
            if (nav) {
              nav()
            }
          },
        }
      })
    )

    // Add workflow messages
    transformedMessages.push(
      ...workflows.map((record: WorkflowInstanceRecord) => {
        // Workflows from the peer appear on the left, ours on the right
        const role = Role.them
        const userLabel = theirLabel
        const templateName = ((record as any).templateId ?? record.id)
          .replace(/[-_]/g, ' ')
          .replace(/\b\w/g, (c: string) => c.toUpperCase())
        const status = (record as any).status ?? 'Active'
        const actionLabel = `Started workflow: ${templateName}`

        return {
          _id: `workflow-${record.id}`,
          text: actionLabel,
          renderEvent: () => <ChatEvent role={role} userLabel={userLabel} actionLabel={`${templateName} (${status})`} />,
          createdAt: record.createdAt,
          type: 'WorkflowInstanceRecord',
          user: { _id: role },
          messageOpensCallbackType: CallbackType.Workflow,
          onDetails: () => {
            navigation.navigate(Screens.WorkflowDetails as any, { instanceId: record.id })
          },
        }
      })
    )

    const connectedMessage = connection
      ? {
          _id: 'connected',
          text: `${t('Chat.YouConnected')} ${theirLabel}`,
          renderEvent: () => (
            <ThemedText style={theme.rightText}>
              {t('Chat.YouConnected')}
              <ThemedText style={[theme.rightText, theme.rightTextHighlighted]}> {theirLabel}</ThemedText>
            </ThemedText>
          ),
          createdAt: connection.createdAt,
          user: { _id: Role.me },
        }
      : undefined

    // Filter out messages with empty text (unhandled credential/proof states)
    const filtered = transformedMessages.filter((m: any) => m.text && m.text.trim() !== '')
    setMessages(
      connectedMessage
        ? [...filtered.sort((a: any, b: any) => b.createdAt - a.createdAt), connectedMessage]
        : filtered.sort((a: any, b: any) => b.createdAt - a.createdAt)
    )
  }, [ColorPalette, basicMessages, theme, credentials, t, navigation, proofs, workflows, theirLabel, connection])

  return messages
}
