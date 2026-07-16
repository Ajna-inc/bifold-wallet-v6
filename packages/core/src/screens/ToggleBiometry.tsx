import React, { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

import BiometryControl from '../components/inputs/BiometryControl'
import { TOKENS, useServices } from '../container-api'
import { useAuth } from '../contexts/auth'
import { DispatchAction } from '../contexts/reducers/store'
import { useStore } from '../contexts/store'
import { HistoryCardType, HistoryRecord } from '../modules/history/types'
import { useAppAgent } from '../utils/agent'
import VerifyPINModal from '../components/modals/VerifyPINModal'
import { PINEntryUsage } from './PINVerify'

const ToggleBiometry: React.FC = () => {
  const [store, dispatch] = useStore()
  const { agent } = useAppAgent()
  const { t } = useTranslation()
  const [logger, historyManagerCurried, historyEnabled, historyEventsLogger] = useServices([
    TOKENS.UTIL_LOGGER,
    TOKENS.FN_LOAD_HISTORY,
    TOKENS.HISTORY_ENABLED,
    TOKENS.HISTORY_EVENTS_LOGGER,
  ])
  const { commitWalletToKeychain, disableBiometrics } = useAuth()
  const [biometryEnabled, setBiometryEnabled] = useState(store.preferences.useBiometry)
  const [canSeeCheckPIN, setCanSeeCheckPIN] = useState<boolean>(false)

  const logHistoryRecord = useCallback(
    (type: HistoryCardType) => {
      try {
        if (!(agent && historyEnabled)) {
          logger.trace(
            `[${ToggleBiometry.name}]:[logHistoryRecord] Skipping history log, either history function disabled or agent undefined!`
          )
          return
        }
        const historyManager = historyManagerCurried(agent)

        /** Save history record for card accepted */
        const recordData: HistoryRecord = {
          type: type,
          message: type,
          createdAt: new Date(),
        }
        historyManager.saveHistory(recordData)
      } catch (err: unknown) {
        logger.error(`[${ToggleBiometry.name}]:[logHistoryRecord] Error saving history: ${err}`)
      }
    },
    [agent, historyEnabled, logger, historyManagerCurried]
  )

  const onSwitchToggleAllowed = useCallback(() => {
    setCanSeeCheckPIN(true)
    if (
      historyEventsLogger.logToggleBiometry &&
      store.onboarding.didAgreeToTerms &&
      store.onboarding.didConsiderBiometry
    ) {
      const type = HistoryCardType.ActivateBiometry
      logHistoryRecord(type)
    }
  }, [
    historyEventsLogger.logToggleBiometry,
    logHistoryRecord,
    store.onboarding.didAgreeToTerms,
    store.onboarding.didConsiderBiometry,
  ])

  const handleBiometryToggle = useCallback(
    (newValue: boolean) => {
      if (newValue === biometryEnabled) return

      // Optimistically show the new toggle position before PIN verification
      setBiometryEnabled(newValue)
      onSwitchToggleAllowed()
    },
    [biometryEnabled, onSwitchToggleAllowed]
  )

  const onAuthenticationComplete = useCallback(
    (status: boolean) => {
      if (status) {
        // biometryEnabled is already the optimistic new value set in handleBiometryToggle
        if (biometryEnabled) {
          commitWalletToKeychain(biometryEnabled).then(() => {
            dispatch({
              type: DispatchAction.USE_BIOMETRY,
              payload: [biometryEnabled],
            })
          })
        } else {
          disableBiometrics().then(() => {
            dispatch({
              type: DispatchAction.USE_BIOMETRY,
              payload: [biometryEnabled],
            })
          })
        }

        if (
          historyEventsLogger.logToggleBiometry &&
          store.onboarding.didAgreeToTerms &&
          store.onboarding.didConsiderBiometry
        ) {
          const type = HistoryCardType.DeactivateBiometry
          logHistoryRecord(type)
        }
      } else {
        // PIN cancelled or failed — revert to the saved store value
        setBiometryEnabled(store.preferences.useBiometry)
      }
      setCanSeeCheckPIN(false)
    },
    [
      biometryEnabled,
      commitWalletToKeychain,
      disableBiometrics,
      dispatch,
      historyEventsLogger.logToggleBiometry,
      logHistoryRecord,
      store.onboarding.didAgreeToTerms,
      store.onboarding.didConsiderBiometry,
      store.preferences.useBiometry,
    ]
  )

  const onBackPressed = useCallback(() => {
    // Revert optimistic toggle when user cancels the PIN modal
    setBiometryEnabled(store.preferences.useBiometry)
    setCanSeeCheckPIN(false)
  }, [store.preferences.useBiometry])

  return (
    <BiometryControl biometryEnabled={biometryEnabled} onBiometryToggle={handleBiometryToggle}>
      <VerifyPINModal
        onAuthenticationComplete={onAuthenticationComplete}
        onBackPressed={onBackPressed}
        onCancelAuth={onBackPressed}
        PINVerifyModalUsage={PINEntryUsage.ChangeBiometrics}
        title={t('Screens.EnterPIN')}
        visible={canSeeCheckPIN}
      />
    </BiometryControl>
  )
}

export default ToggleBiometry
