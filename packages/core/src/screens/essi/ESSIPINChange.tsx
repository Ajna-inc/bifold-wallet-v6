import React, { useState, useRef } from 'react'
import { View, Text, StyleSheet, Alert } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useTranslation } from 'react-i18next'
import { useAgent } from '@credo-ts/react-hooks'

import { ESSIScreen, ESSICodeInput, ESSIProgressDots, ESSIKeypad } from '../../components/essi'
import { ESSICodeInputRef } from '../../components/essi/ESSICodeInput'
import { palette, spacing, typography } from '../../theme/essi'
import { testIdWithKey } from '../../utils/testable'
import { useAuth } from '../../contexts/auth'
import { Screens } from '../../types/navigators'
import type { BifoldAgent } from '../../utils/agent'

enum Step {
  VERIFY = 0,
  NEW = 1,
  CONFIRM = 2,
}

const TITLES = ['Enter current PIN', 'Create new PIN', 'Confirm new PIN']
const SUBTITLES = [
  'Verify your identity to change your PIN',
  'Choose a new 6-digit PIN',
  'Enter the new PIN again to confirm',
]

const ESSIPINChange: React.FC = () => {
  const { t } = useTranslation()
  const navigation = useNavigation<StackNavigationProp<any>>()
  const { agent: rawAgent } = useAgent()
  const agent = rawAgent as unknown as BifoldAgent | undefined
  const { checkWalletPIN, rekeyWallet } = useAuth()

  const [step, setStep] = useState<Step>(Step.VERIFY)
  const [oldPIN, setOldPIN] = useState('')
  const [newPIN, setNewPIN] = useState('')
  const [processing, setProcessing] = useState(false)
  const codeInputRef = useRef<ESSICodeInputRef>(null)

  const handleVerifyComplete = async (pin: string) => {
    setProcessing(true)
    try {
      const valid = await checkWalletPIN(pin)
      if (!valid) {
        Alert.alert('Incorrect PIN', 'The PIN you entered is incorrect.', [
          { text: 'OK', onPress: () => codeInputRef.current?.reset() },
        ])
        setProcessing(false)
        return
      }
      setOldPIN(pin)
      setProcessing(false)
      setTimeout(() => setStep(Step.NEW), 300)
    } catch {
      Alert.alert('Error', 'Failed to verify PIN.')
      setProcessing(false)
    }
  }

  const handleNewPINComplete = (pin: string) => {
    if (pin.length < 6) {
      Alert.alert('PIN too short', 'PIN must be at least 6 digits.')
      return
    }
    setNewPIN(pin)
    setTimeout(() => setStep(Step.CONFIRM), 300)
  }

  const handleConfirmComplete = async (pin: string) => {
    if (pin !== newPIN) {
      Alert.alert('PINs do not match', 'The PINs you entered do not match. Try again.', [
        {
          text: 'OK', onPress: () => {
            setStep(Step.NEW)
            setNewPIN('')
          },
        },
      ])
      return
    }

    setProcessing(true)
    try {
      await rekeyWallet(agent as any, oldPIN, newPIN, false)
      Alert.alert('PIN Changed', 'Your PIN has been updated successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ])
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to change PIN.')
    }
    setProcessing(false)
  }

  const handlePINComplete = (pin: string) => {
    switch (step) {
      case Step.VERIFY: handleVerifyComplete(pin); break
      case Step.NEW: handleNewPINComplete(pin); break
      case Step.CONFIRM: handleConfirmComplete(pin); break
    }
  }

  return (
    <ESSIScreen
      headerTitle="Change PIN"
      headerLeft="back"
      onHeaderLeftPress={() => navigation.goBack()}
      testID={testIdWithKey('ESSIPINChange')}
    >
      <View style={styles.container}>
        <ESSIProgressDots total={3} current={step} />

        <View style={styles.content}>
          <Text style={styles.title}>{TITLES[step]}</Text>
          <Text style={styles.subtitle}>{SUBTITLES[step]}</Text>

          <View style={styles.codeContainer}>
            <ESSICodeInput
              ref={codeInputRef}
              length={6}
              onComplete={handlePINComplete}
              secureTextEntry
              useCustomKeypad
            />
          </View>
        </View>

        <View style={styles.keypadContainer}>
          <ESSIKeypad
            onDigitPress={(digit: string) => codeInputRef.current?.addDigit(digit)}
            onDeletePress={() => codeInputRef.current?.deleteDigit()}
            disabled={processing}
          />
        </View>
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
  },
  title: {
    ...typography.headline,
    color: palette.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: palette.textMuted as string,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  codeContainer: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  keypadContainer: {
    paddingBottom: spacing.lg,
  },
})

export default ESSIPINChange
