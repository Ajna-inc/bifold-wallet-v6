import React from 'react'
import { View, Text, StyleSheet, ScrollView, StatusBar, Pressable } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { palette, spacing, typography } from '../../theme/essi'
import { ESSIIcon } from './ESSIIcon'

interface ESSIScreenProps {
  children: React.ReactNode
  headerTitle?: string
  headerLeft?: React.ReactNode | 'back'
  headerRight?: React.ReactNode
  onHeaderLeftPress?: () => void
  scrollable?: boolean
  /** Remove default content padding (for full-bleed content) */
  noPad?: boolean
  testID?: string
}

export const ESSIScreen: React.FC<ESSIScreenProps> = ({
  children,
  headerTitle,
  headerLeft,
  headerRight,
  onHeaderLeftPress,
  scrollable = true,
  noPad = false,
  testID,
}) => {
  const renderHeaderLeft = () => {
    if (headerLeft === 'back') {
      return (
        <Pressable
          onPress={onHeaderLeftPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          testID={`${testID}-back-button`}
        >
          <ESSIIcon name="chevL" size={24} color={palette.text} />
        </Pressable>
      )
    }
    return headerLeft
  }

  const renderHeaderRight = () => {
    if (typeof headerRight === 'string') {
      return <Text style={styles.headerRightText}>{headerRight}</Text>
    }
    return headerRight
  }

  const content = scrollable ? (
    <ScrollView
      testID={`${testID}-scroll`}
      style={styles.scrollView}
      contentContainerStyle={[styles.contentContainer, noPad && styles.noPad]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View testID={`${testID}-view`} style={[styles.nonScrollContainer, noPad && styles.noPad]}>
      {children}
    </View>
  )

  return (
    <View style={styles.container} testID={testID}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.bg} translucent={false} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
        {(headerTitle || headerLeft || headerRight) && (
          <View style={styles.header}>
            <View style={styles.headerLeft}>{renderHeaderLeft()}</View>
            {headerTitle && (
              <Text style={styles.headerTitle} numberOfLines={1}>
                {headerTitle}
              </Text>
            )}
            <View style={styles.headerRight}>{renderHeaderRight()}</View>
          </View>
        )}
        {content}
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  headerLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  headerTitle: {
    ...typography.headline,
    color: palette.text,
    flex: 2,
    textAlign: 'center',
  },
  headerRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  headerRightText: {
    ...typography.body,
    color: palette.text,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    // Tab bar is now part of the layout flow (no longer position:absolute),
    // so screens don't need extra bottom reservation for it.
    padding: spacing.gutter,
    flexGrow: 1,
  },
  nonScrollContainer: {
    flex: 1,
    padding: spacing.gutter,
  },
  noPad: {
    padding: 0,
  },
})
