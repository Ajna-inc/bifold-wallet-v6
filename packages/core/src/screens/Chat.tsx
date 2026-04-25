import { DidCommBasicMessageRepository, DidCommConnectionRecord } from '@credo-ts/didcomm'
import { useAgent, useBasicMessagesByConnectionId, useConnectionById } from '@credo-ts/react-hooks'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import { useHeaderHeight } from '@react-navigation/elements'
import { StackNavigationProp, StackScreenProps } from '@react-navigation/stack'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GiftedChat, IMessage } from 'react-native-gifted-chat'
import { SafeAreaView } from 'react-native-safe-area-context'
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native'

import InfoIcon from '../components/buttons/InfoIcon'
import ActionSlider from '../components/chat/ActionSlider'
import { ChatMessage } from '../components/chat/ChatMessage'
import { renderComposer, renderInputToolbar, renderSend } from '../components/chat'
import { renderActions } from '../components/chat/ChatActions'
import { useNetwork } from '../contexts/network'
import { useStore } from '../contexts/store'
import { useTheme } from '../contexts/theme'
import { useChatMessagesByConnection } from '../hooks/chat-messages'
import { useKemKeyExchange } from '../hooks/useKemKeyExchange'
import { Role } from '../types/chat'
import { BasicMessageMetadata, basicMessageCustomMetadata } from '../types/metadata'
import { RootStackParams, ContactStackParams, Screens, Stacks } from '../types/navigators'
import type { BifoldAgent } from '../utils/agent'
import { getConnectionName } from '../utils/helpers'

type ChatProps = StackScreenProps<ContactStackParams, Screens.Chat> | StackScreenProps<RootStackParams, Screens.Chat>

const Chat: React.FC<ChatProps> = ({ route }) => {
  if (!route?.params) {
    throw new Error('Chat route params were not set properly')
  }

  const { connectionId } = route.params
  const [store] = useStore()
  const { t } = useTranslation()
  const { agent } = useAgent()
  const navigation = useNavigation<StackNavigationProp<RootStackParams | ContactStackParams>>()
  const connection = useConnectionById(connectionId) as DidCommConnectionRecord
  const basicMessages = useBasicMessagesByConnectionId(connectionId)
  const chatMessages = useChatMessagesByConnection(connection)
  const isFocused = useIsFocused()
  const { assertNetworkConnected, silentAssertConnectedNetwork } = useNetwork()
  const [showActionSlider, setShowActionSlider] = useState(false)
  const { ChatTheme: theme, Assets, ColorPalette } = useTheme()
  const [theirLabel, setTheirLabel] = useState(getConnectionName(connection, store.preferences.alternateContactNames))
  const headerHeight = useHeaderHeight()
  const {
    status: kemStatus,
    isExchanging,
    isAccepting,
    error: kemError,
    exchangeKeys,
    acceptKeyExchange,
  } = useKemKeyExchange(connectionId)

  // This useEffect is for properly rendering changes to the alt contact name, useMemo did not pick them up
  useEffect(() => {
    setTheirLabel(getConnectionName(connection, store.preferences.alternateContactNames))
  }, [isFocused, connection, store.preferences.alternateContactNames])

  useEffect(() => {
    assertNetworkConnected()
  }, [assertNetworkConnected])

  useEffect(() => {
    navigation.setOptions({
      title: theirLabel,
      headerRight: () => <InfoIcon connectionId={connection?.id as string} />,
    })
  }, [navigation, theirLabel, connection])

  // when chat is open, mark messages as seen
  useEffect(() => {
    basicMessages.forEach((msg) => {
      const meta = msg.metadata.get(BasicMessageMetadata.customMetadata) as basicMessageCustomMetadata
      if (agent && !meta?.seen) {
        msg.metadata.set(BasicMessageMetadata.customMetadata, { ...meta, seen: true })
        const basicMessageRepository = agent.context.dependencyManager.resolve(DidCommBasicMessageRepository)
        basicMessageRepository.update(agent.context, msg)
      }
    })
  }, [basicMessages, agent])

  const onSend = useCallback(
    async (messages: IMessage[]) => {
      if (!agent) return
      const bifoldAgent = agent as unknown as BifoldAgent
      await bifoldAgent.basicMessages.sendMessage(connectionId, messages[0].text)
    },
    [agent, connectionId]
  )

  const onSendRequest = useCallback(async () => {
    navigation.navigate(Stacks.ProofRequestsStack as any, {
      screen: Screens.ProofRequests,
      params: { connectionId },
    })
  }, [navigation, connectionId])

  const actions = useMemo(() => {
    return store.preferences.useVerifierCapability
      ? [
          {
            text: t('Verifier.SendProofRequest'),
            onPress: () => {
              setShowActionSlider(false)
              onSendRequest()
            },
            icon: () => <Assets.svg.iconInfoSentDark height={30} width={30} />,
          },
        ]
      : undefined
  }, [store.preferences.useVerifierCapability, t, onSendRequest, Assets])

  const onDismiss = useCallback(() => {
    setShowActionSlider(false)
  }, [])

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1, paddingTop: 20 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? undefined : 'padding'}
        keyboardVerticalOffset={headerHeight}
      >
        {(kemStatus.hasPendingRequest ||
          !kemStatus.hasLocalKey ||
          (kemStatus.hasLocalKey && !kemStatus.hasPeerKey) ||
          kemStatus.ready) && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
              paddingVertical: 8,
              backgroundColor: ColorPalette.grayscale.white,
              borderBottomWidth: 1,
              borderBottomColor: ColorPalette.grayscale.mediumGrey,
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              {kemStatus.hasPendingRequest && (
                <Text style={{ color: ColorPalette.grayscale.black }}>{t('KEM.PendingRequest')}</Text>
              )}
              {!kemStatus.hasLocalKey && !kemStatus.hasPendingRequest && (
                <Text style={{ color: ColorPalette.grayscale.black }}>{t('KEM.ExchangePrompt')}</Text>
              )}
              {kemStatus.hasLocalKey && !kemStatus.hasPeerKey && (
                <Text style={{ color: ColorPalette.grayscale.black }}>{t('KEM.WaitingForPeer')}</Text>
              )}
              {kemStatus.ready && (
                <Text style={{ color: ColorPalette.grayscale.black }}>{t('KEM.ExchangeComplete')}</Text>
              )}
              {kemError && <Text style={{ color: ColorPalette.grayscale.mediumGrey }}>{kemError.message}</Text>}
            </View>
            {kemStatus.hasPendingRequest && (
              <Pressable
                onPress={acceptKeyExchange}
                disabled={isAccepting || !silentAssertConnectedNetwork()}
                style={{
                  backgroundColor: ColorPalette.brand.primary,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 16,
                  opacity: isAccepting || !silentAssertConnectedNetwork() ? 0.6 : 1,
                }}
              >
                <Text style={{ color: ColorPalette.grayscale.white, fontWeight: '600' }}>
                  {isAccepting ? t('KEM.Sending') : t('KEM.AcceptKeyExchange')}
                </Text>
              </Pressable>
            )}
            {!kemStatus.hasLocalKey && !kemStatus.hasPendingRequest && (
              <Pressable
                onPress={exchangeKeys}
                disabled={isExchanging || !silentAssertConnectedNetwork()}
                style={{
                  backgroundColor: ColorPalette.brand.primary,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 16,
                  opacity: isExchanging || !silentAssertConnectedNetwork() ? 0.6 : 1,
                }}
              >
                <Text style={{ color: ColorPalette.grayscale.white, fontWeight: '600' }}>
                  {isExchanging ? t('KEM.Sending') : t('KEM.ExchangeKeys')}
                </Text>
              </Pressable>
            )}
          </View>
        )}
        <GiftedChat
          keyboardShouldPersistTaps={'handled'}
          messages={chatMessages}
          showAvatarForEveryMessage={true}
          alignTop
          renderAvatar={() => null}
          messageIdGenerator={(msg) => msg?._id.toString() || '0'}
          renderMessage={(props) => <ChatMessage messageProps={props} />}
          renderInputToolbar={(props) => renderInputToolbar(props, theme)}
          renderSend={(props) => renderSend(props, theme)}
          renderComposer={(props) => renderComposer(props, theme, t('Contacts.TypeHere'))}
          disableComposer={!silentAssertConnectedNetwork()}
          onSend={onSend}
          user={{
            _id: Role.me,
          }}
          renderActions={(props) => renderActions(props, theme, actions)}
          onPressActionButton={actions ? () => setShowActionSlider(true) : undefined}
        />
        {showActionSlider && <ActionSlider onDismiss={onDismiss} actions={actions} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

export default Chat
