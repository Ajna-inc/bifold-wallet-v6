import React, { useState } from 'react'
import { View, Text, StyleSheet, ActivityIndicator, Alert, Pressable } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'

import { ESSIScreen, ESSIPageTitle, ESSISurface, ESSISectionLabel, ESSIButton, ESSITextField } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { KeyManager, type AlgorithmType } from '../../modules/signing'

const ALGORITHMS: AlgorithmType[] = ['RSA-2048', 'RSA-4096', 'ECDSA-P256']

const ESSIKeyCreate: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const [name, setName] = useState('')
  const [commonName, setCommonName] = useState('')
  const [organization, setOrganization] = useState('')
  const [country, setCountry] = useState('')
  const [email, setEmail] = useState('')
  const [algorithm, setAlgorithm] = useState<AlgorithmType>('RSA-2048')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const create = async () => {
    if (!name || !commonName) {
      Alert.alert('Missing fields', 'Name and Common Name are required.')
      return
    }
    if (!password || password.length < 6) {
      Alert.alert('Weak password', 'Use at least 6 characters.')
      return
    }
    setBusy(true)
    try {
      await KeyManager.generateKey(
        name,
        algorithm,
        {
          commonName,
          organization: organization || undefined,
          country: country || undefined,
          email: email || undefined,
          validityYears: 5,
        },
        password
      )
      navigation.goBack()
    } catch (err: any) {
      Alert.alert('Failed', String(err?.message || err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ESSIScreen headerLeft="back" onHeaderLeftPress={() => navigation.goBack()} scrollable>
      <ESSIPageTitle title="New signing key" subtitle="Self-signed certificate for PDF signing" />

      <ESSISectionLabel label="Identity" />
      <ESSITextField label="Name (label)" value={name} onChangeText={setName} placeholder="My signing key" />
      <ESSITextField label="Common Name" value={commonName} onChangeText={setCommonName} placeholder="Vinay Singh" />
      <ESSITextField label="Organization (optional)" value={organization} onChangeText={setOrganization} />
      <ESSITextField label="Country code (optional)" value={country} onChangeText={setCountry} placeholder="IN" />
      <ESSITextField label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" />

      <ESSISectionLabel label="Algorithm" />
      <ESSISurface padding={0}>
        {ALGORITHMS.map((a, i) => (
          <Pressable
            key={a}
            style={[styles.choice, i < ALGORITHMS.length - 1 && styles.choiceBorder, a === algorithm && styles.choiceActive]}
            onPress={() => setAlgorithm(a)}
          >
            <Text style={styles.choiceText}>{a}</Text>
          </Pressable>
        ))}
      </ESSISurface>

      <ESSISectionLabel label="Protect with password" />
      <ESSITextField label="Password" value={password} onChangeText={setPassword} secureTextEntry />

      <View style={styles.actions}>
        {busy ? <ActivityIndicator color={palette.accent} /> : <ESSIButton title="Generate key" onPress={create} />}
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  choice: { padding: 14 },
  choiceBorder: { borderBottomWidth: 0.5, borderBottomColor: palette.border as string },
  choiceActive: { backgroundColor: palette.surface3 },
  choiceText: { ...typography.body, color: palette.text },
  actions: { marginTop: spacing.lg, marginBottom: spacing.xl },
})

export default ESSIKeyCreate
