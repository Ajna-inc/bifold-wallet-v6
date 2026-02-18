import React, { useEffect, useRef } from 'react'
import { View, StyleSheet, TouchableOpacity, Text, SafeAreaView, Vibration, Animated, StatusBar } from 'react-native'
import { StackScreenProps } from '@react-navigation/stack'
import FeatherIcon from 'react-native-vector-icons/Feather'
import { useConnectionById, useAgent } from '@credo-ts/react-hooks'

import { RootStackParams, Screens } from '../../types/navigators'
import { palette, spacing, typography, radius } from '../../theme/essi'
import { useStore } from '../../contexts/store'
import { getConnectionName } from '../../utils/helpers'

type Props = StackScreenProps<RootStackParams, Screens.IncomingCall>

const ESSIIncomingCall: React.FC<Props> = ({ route, navigation }) => {
  const { connectionId, threadId, sdp, callerLabel, iceServers } = route.params
  const connection = useConnectionById(connectionId)
  const [store] = useStore()
  const { agent } = useAgent()
  const contactName = callerLabel || (connection ? getConnectionName(connection, store.preferences.alternateContactNames) : 'Unknown Caller')

  // Animation for pulsing effect
  const pulseAnim = useRef(new Animated.Value(1)).current

  useEffect(() => {
    // Vibrate pattern: vibrate, pause, vibrate...
    const vibrationPattern = [0, 1000, 500, 1000, 500, 1000]
    Vibration.vibrate(vibrationPattern, true)

    // Pulsing animation for avatar
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    )
    pulse.start()

    return () => {
      Vibration.cancel()
      pulse.stop()
    }
  }, [pulseAnim])

  const handleAccept = () => {
    console.log('[ESSIIncomingCall] Accepting call with ICE servers:', iceServers?.length || 0)
    Vibration.cancel()
    navigation.replace(Screens.VideoCall, {
      connectionId,
      threadId,
      isIncoming: true,
      remoteSdp: sdp,
      iceServers,
    })
  }

  const handleReject = async () => {
    console.log('[ESSIIncomingCall] Rejecting call')
    Vibration.cancel()
    try {
      await agent?.modules.webrtc.endCall({
        connectionId,
        threadId,
        reason: 'rejected',
      })
    } catch (err) {
      console.error('[ESSIIncomingCall] Error rejecting call:', err)
    }
    navigation.goBack()
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={palette.background} />

      <View style={styles.content}>
        {/* Animated Avatar */}
        <Animated.View style={[styles.avatarContainer, { transform: [{ scale: pulseAnim }] }]}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <FeatherIcon name="user" size={64} color={palette.text} />
            </View>
          </View>
        </Animated.View>

        {/* Caller Info */}
        <Text style={styles.callerName}>{contactName}</Text>
        <Text style={styles.callType}>Incoming Video Call</Text>

        {/* Call indicator */}
        <View style={styles.callingIndicator}>
          <View style={styles.dot} />
          <View style={[styles.dot, styles.dotDelay1]} />
          <View style={[styles.dot, styles.dotDelay2]} />
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        <View style={styles.actions}>
          <View style={styles.actionItem}>
            <TouchableOpacity
              style={[styles.actionButton, styles.rejectButton]}
              onPress={handleReject}
              activeOpacity={0.7}
            >
              <FeatherIcon name="phone-off" size={32} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.actionLabel}>Decline</Text>
          </View>

          <View style={styles.actionItem}>
            <TouchableOpacity
              style={[styles.actionButton, styles.acceptButton]}
              onPress={handleAccept}
              activeOpacity={0.7}
            >
              <FeatherIcon name="phone" size={32} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.actionLabel}>Accept</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
  },
  avatarContainer: {
    marginBottom: spacing.xl,
  },
  avatarRing: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 3,
    borderColor: palette.primary,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  avatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: palette.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callerName: {
    ...typography.h1,
    color: palette.text,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  callType: {
    ...typography.body,
    color: palette.muted,
    marginBottom: spacing.lg,
  },
  callingIndicator: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.primary,
    opacity: 0.3,
  },
  dotDelay1: {
    opacity: 0.6,
  },
  dotDelay2: {
    opacity: 1,
  },
  actionsContainer: {
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.gutter,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-start',
    width: '100%',
  },
  actionItem: {
    alignItems: 'center',
    minWidth: 110,
  },
  actionButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  rejectButton: {
    backgroundColor: '#ff3b30',
  },
  acceptButton: {
    backgroundColor: '#34c759',
  },
  actionLabel: {
    ...typography.caption,
    color: palette.muted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
})

export default ESSIIncomingCall
