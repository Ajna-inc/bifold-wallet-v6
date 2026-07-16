/**
 * ESSIChat — chat thread for one connection.
 *
 * Layout:
 *   ┌──────────────── header (back · avatar+name · video/info) ────────────────┐
 *   │                          FlatList<ChatItem>                              │
 *   │     (text bubbles, system events, action cards, day separators)         │
 *   └──────────────── composer (TextInput + send) ─────────────────────────────┘
 *
 * Rendering and direction logic live in `useChatItems` (hooks) and
 * `ChatItems` (components). This screen only wires data → render.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  FlatList,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useAgent, useBasicMessagesByConnectionId, useConnectionById } from '@credo-ts/react-hooks'
import {
  DidCommBasicMessageRepository as BasicMessageRepository,
  DidCommConnectionRecord as ConnectionRecord,
} from '@credo-ts/didcomm'
import { CommonActions, useIsFocused, useNavigation } from '@react-navigation/native'
import { StackNavigationProp, StackScreenProps } from '@react-navigation/stack'

import type { BifoldAgent } from '../../utils/agent'
import { useNetwork } from '../../contexts/network'
import { useStore } from '../../contexts/store'
import { useConnectionCapabilities } from '../../hooks/useConnectionCapabilities'
import { useChatItems, ChatItem, ActionCardItem, NavTarget } from '../../hooks/useChatItems'
import { BasicMessageMetadata, basicMessageCustomMetadata } from '../../types/metadata'
import { ContactStackParams, RootStackParams, Screens, Stacks } from '../../types/navigators'
import { getConnectionName } from '../../utils/helpers'
import { palette, spacing, typography, radius } from '../../theme/essi'
import { ESSIIcon } from '../../components/essi/ESSIIcon'
import {
  TextBubble,
  SystemEvent,
  ActionCard,
  DaySeparator,
} from '../../components/essi/ChatItems'

type ESSIChatProps = StackScreenProps<ContactStackParams, Screens.Chat>

const ESSIChat: React.FC<ESSIChatProps> = ({ route }) => {
  if (!route?.params) {
    throw new Error('Chat route params were not set properly')
  }

  const { connectionId } = route.params
  const [store] = useStore()
  const { t } = useTranslation()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent
  const navigation = useNavigation<StackNavigationProp<ContactStackParams & RootStackParams>>()
  const connection = useConnectionById(connectionId) as ConnectionRecord
  const basicMessages = useBasicMessagesByConnectionId(connectionId)
  const items = useChatItems(connectionId)
  const isFocused = useIsFocused()
  const { silentAssertConnectedNetwork } = useNetwork()
  const insets = useSafeAreaInsets()
  const { capabilities, refresh } = useConnectionCapabilities(connectionId)
  const [draft, setDraft] = useState('')
  const listRef = useRef<FlatList<ChatItem>>(null)

  const [theirLabel, setTheirLabel] = useState(() => {
    const name = getConnectionName(connection, store.preferences.alternateContactNames)
    return /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(name) ? (connection?.theirLabel || 'Contact') : name
  })

  useEffect(() => {
    const name = getConnectionName(connection, store.preferences.alternateContactNames)
    setTheirLabel(/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(name) ? (connection?.theirLabel || 'Contact') : name)
  }, [isFocused, connection, store.preferences.alternateContactNames])

  // Mark unseen basic messages as seen while the chat is open.
  useEffect(() => {
    basicMessages.forEach((msg) => {
      const meta = msg.metadata.get(BasicMessageMetadata.customMetadata) as basicMessageCustomMetadata
      if (agent && !meta?.seen) {
        msg.metadata.set(BasicMessageMetadata.customMetadata, { ...meta, seen: true })
        const repo = agent.context.dependencyManager.resolve(BasicMessageRepository)
        repo.update(agent.context, msg)
      }
    })
  }, [basicMessages, agent])

  // ─────────────────────────── handlers ───────────────────────────

  const handleBackPress = () => {
    if (navigation.canGoBack()) {
      navigation.goBack()
    } else {
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: Stacks.TabStack }],
        })
      )
    }
  }

  const handleInfoPress = () => navigation.navigate(Screens.ContactDetails, { connectionId })

  const handleRefreshCapabilities = useCallback(async () => {
    try {
      await refresh()
    } catch {
      // capability refresh errors handled in the hook
    }
  }, [refresh])

  const sendDraft = useCallback(async () => {
    const text = draft.trim()
    if (!text || !agent) return
    setDraft('')
    try {
      await agent.basicMessages.sendMessage(connectionId, text)
    } catch {
      // restore the draft so the user can retry
      setDraft(text)
    }
  }, [agent, connectionId, draft])

  const handleActionPress = useCallback(
    (card: ActionCardItem) => navigateToTarget(navigation as any, card.navTarget),
    [navigation]
  )

  // ─────────────────────────── render ───────────────────────────

  const renderItem = useCallback(
    ({ item }: { item: ChatItem }) => {
      switch (item.kind) {
        case 'text':
          return <TextBubble item={item} />
        case 'event':
          return <SystemEvent item={item} />
        case 'actionCard':
          return <ActionCard item={item} onPress={handleActionPress} />
        case 'daySeparator':
          return <DaySeparator label={item.label} />
      }
    },
    [handleActionPress]
  )

  // Inverted FlatList → newest at the bottom. We pass items reversed; the
  // stable `id` on each item prevents re-mounts when grouping flags change.
  const data = React.useMemo(() => items.slice().reverse(), [items])

  const composerEnabled = silentAssertConnectedNetwork()

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable onPress={handleBackPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ESSIIcon name="chevL" size={22} color={palette.text} />
        </Pressable>
        <View style={styles.headerCenter}>
          <View style={styles.avatarSmall}>
            <ESSIIcon name="users" size={16} color={palette.text} />
          </View>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {theirLabel}
          </Text>
        </View>
        <View style={styles.headerRight}>
          {capabilities.supportsWebRTC && (
            <Pressable
              onPress={() => navigation.navigate(Screens.VideoCall, { connectionId })}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.headerButton}
            >
              <ESSIIcon name="cam" size={22} color={palette.text} />
            </Pressable>
          )}
          {!capabilities.supportsWebRTC && !capabilities.isLoading && (
            <Pressable
              onPress={handleRefreshCapabilities}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.headerButton}
            >
              <ESSIIcon name="motion" size={20} color={palette.textMuted as string} />
            </Pressable>
          )}
          <Pressable onPress={handleInfoPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <ESSIIcon name="info" size={22} color={palette.text} />
          </Pressable>
        </View>
      </View>

      {/* Chat body + composer */}
      <KeyboardAvoidingView
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 60 : 0}
      >
        <FlatList
          ref={listRef}
          inverted
          data={data}
          keyExtractor={(it) => `${it.kind}:${it.id}`}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
        />

        <View style={styles.composer}>
          <View style={styles.composerInputWrap}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('Contacts.TypeHere') ?? 'Message'}
              placeholderTextColor={palette.textMuted as string}
              style={styles.composerInput}
              multiline
              maxLength={2000}
              editable={composerEnabled === true}
              accessibilityLabel="Message"
            />
          </View>
          <Pressable
            onPress={sendDraft}
            disabled={!draft.trim() || !composerEnabled}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={({ pressed }) => [
              styles.sendButton,
              (!draft.trim() || !composerEnabled) && styles.sendButtonDisabled,
              pressed && { opacity: 0.8 },
            ]}
            accessibilityLabel="Send"
          >
            <ESSIIcon
              name="arrow"
              size={18}
              color={draft.trim() && composerEnabled ? '#fff' : (palette.textMuted as string)}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  )
}

// ─────────────────────────── nav helper ───────────────────────────

function navigateToTarget(nav: any, target: NavTarget) {
  switch (target.type) {
    case 'credentialOffer':
      // ContactStack doesn't register CredentialOffer; route through the global
      // CredentialOfferPopup mounted in MainStack instead.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('../../hooks/useWorkflowCredentialPopup').showCredentialPopup(target.credentialId, 'offer')
      return
    case 'credentialDetails':
      nav.navigate(Screens.ESSICredentialDetails, { credentialId: target.credentialId })
      return
    case 'proofRequest':
      nav.navigate(Screens.ProofRequest, { proofId: target.proofId })
      return
    case 'proofDetails':
      nav.navigate(Screens.ProofDetails, { recordId: target.proofId })
      return
    case 'workflow':
      nav.navigate(Screens.WorkflowDetails, { instanceId: target.instanceId })
      return
    case 'calendarDetail':
      nav.navigate(Screens.CalendarDetail, { eventId: target.eventId })
      return
  }
}

// ─────────────────────────── styles ───────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: palette.border as string,
    backgroundColor: palette.surface,
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: spacing.md,
  },
  avatarSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: palette.surface3,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  headerTitle: {
    ...typography.bodyBold,
    color: palette.text,
    maxWidth: 200,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerButton: {
    padding: spacing.xxs,
  },
  chatContainer: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  listContent: {
    paddingVertical: spacing.sm,
    flexGrow: 1,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: palette.border as string,
    backgroundColor: palette.surface,
  },
  composerInputWrap: {
    flex: 1,
    backgroundColor: palette.surface3,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  composerInput: {
    ...typography.body,
    color: palette.text,
    maxHeight: 120,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: palette.surface3,
  },
})

export default ESSIChat
