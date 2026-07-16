/**
 * Chat item renderers for ESSIChat. One component per `ChatItem.kind`.
 *
 *   text         → bubble (in/out colored, grouping-aware)
 *   event        → centered system line ("Credential issued")
 *   actionCard   → full-width attention card (offer / proof request / workflow)
 *   daySeparator → centered chip ("Today" / "May 3")
 */
import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette, spacing, typography, radius } from '../../theme/essi'
import { ESSIIcon } from './ESSIIcon'
import type { ActionCardItem, EventItem, TextItem } from '../../hooks/useChatItems'
import { formatChatTime } from '../../hooks/useChatItems'

// ───────────────────────────── Text bubble ─────────────────────────────

export const TextBubble: React.FC<{ item: TextItem }> = ({ item }) => {
  const isOut = item.direction === 'out'
  return (
    <View style={[styles.row, isOut ? styles.rowRight : styles.rowLeft]}>
      <View
        style={[
          styles.bubble,
          isOut ? styles.bubbleOut : styles.bubbleIn,
          // Tail only on the LAST bubble of a same-sender group, on the
          // appropriate side. Grouped bubbles get rounded corners.
          item.isLastInGroup
            ? isOut
              ? styles.tailOut
              : styles.tailIn
            : null,
          // Grouped bubbles sit closer together than ungrouped ones.
          item.isGrouped ? styles.tightGap : null,
        ]}
      >
        <Text style={[styles.bubbleText, isOut ? styles.bubbleTextOut : styles.bubbleTextIn]}>
          {item.text}
        </Text>
        {item.isLastInGroup && (
          <Text style={[styles.timeText, isOut ? styles.timeTextOut : styles.timeTextIn]}>
            {formatChatTime(item.createdAt)}
          </Text>
        )}
      </View>
    </View>
  )
}

// ───────────────────────────── System event ─────────────────────────────

export const SystemEvent: React.FC<{ item: EventItem }> = ({ item }) => (
  <View style={styles.eventRow}>
    <Text style={styles.eventText}>
      {item.text} <Text style={styles.eventDot}>·</Text> {formatChatTime(item.createdAt)}
    </Text>
  </View>
)

// ───────────────────────────── Action card ─────────────────────────────

export const ActionCard: React.FC<{
  item: ActionCardItem
  onPress: (item: ActionCardItem) => void
}> = ({ item, onPress }) => (
  <Pressable
    onPress={() => onPress(item)}
    style={({ pressed }) => [styles.cardOuter, pressed && styles.cardPressed]}
    accessibilityRole="button"
  >
    <View style={styles.cardIcon}>
      <ESSIIcon name={item.icon} size={20} color={palette.accent} />
    </View>
    <View style={styles.cardBody}>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {item.title}
      </Text>
      {item.body ? (
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {item.body}
        </Text>
      ) : null}
      <Text style={styles.cardTime}>{formatChatTime(item.createdAt)}</Text>
    </View>
    <View style={styles.cardCta}>
      <Text style={styles.cardCtaText}>{item.ctaLabel}</Text>
      <ESSIIcon name="chev" size={16} color={palette.text} />
    </View>
  </Pressable>
)

// ───────────────────────────── Day separator ─────────────────────────────

export const DaySeparator: React.FC<{ label: string }> = ({ label }) => (
  <View style={styles.dayRow}>
    <View style={styles.dayLine} />
    <Text style={styles.dayLabel}>{label}</Text>
    <View style={styles.dayLine} />
  </View>
)

// ───────────────────────────── Styles ─────────────────────────────

const BUBBLE_MAX_WIDTH_PCT = '78%' as const

const styles = StyleSheet.create({
  // text bubble
  row: {
    paddingHorizontal: spacing.gutter,
    marginVertical: spacing.xxs,
    flexDirection: 'row',
  },
  rowLeft: { justifyContent: 'flex-start' },
  rowRight: { justifyContent: 'flex-end' },
  tightGap: { marginVertical: 1 },
  bubble: {
    maxWidth: BUBBLE_MAX_WIDTH_PCT,
    minWidth: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  bubbleIn: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border as string,
  },
  bubbleOut: {
    backgroundColor: palette.accent,
  },
  tailIn: { borderBottomLeftRadius: radius.xs },
  tailOut: { borderBottomRightRadius: radius.xs },
  bubbleText: { ...typography.body },
  bubbleTextIn: { color: palette.text },
  bubbleTextOut: { color: '#FFFFFF' },
  timeText: {
    ...typography.caption,
    marginTop: 2,
    alignSelf: 'flex-end',
  },
  timeTextIn: { color: palette.textMuted as string },
  timeTextOut: { color: 'rgba(255,255,255,0.78)' },

  // system event
  eventRow: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  eventText: {
    ...typography.caption,
    color: palette.textMuted as string,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  eventDot: { color: palette.textDim as string },

  // action card
  cardOuter: {
    marginHorizontal: spacing.gutter,
    marginVertical: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border as string,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardPressed: { opacity: 0.85 },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, minWidth: 0 },
  cardTitle: { ...typography.bodyBold, color: palette.text },
  cardSubtitle: { ...typography.caption, color: palette.textMuted as string, marginTop: 2 },
  cardTime: { ...typography.caption, color: palette.textDim as string, marginTop: 2 },
  cardCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: spacing.sm,
  },
  cardCtaText: { ...typography.bodyBold, color: palette.text, fontSize: 13 },

  // day separator
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  dayLine: { flex: 1, height: 1, backgroundColor: palette.border as string },
  dayLabel: {
    ...typography.caption,
    color: palette.textMuted as string,
    paddingHorizontal: spacing.sm,
  },
})
