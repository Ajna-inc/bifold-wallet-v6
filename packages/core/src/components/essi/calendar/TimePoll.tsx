import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native'
import { palette } from '../../../theme/essi/essi-colors'
import { ESSIIcon } from '../ESSIIcon'

export interface TimeSlot {
  option_id: string
  day: string
  time: string
  votes: number
  note?: string
}

interface TimePollProps {
  slots: TimeSlot[]
  picked: string | null
  onPick: (optionId: string) => void
  compact?: boolean
  disabled?: boolean
}

const TimePoll: React.FC<TimePollProps> = ({ slots, picked, onPick, compact, disabled }) => {
  const maxVotes = Math.max(...slots.map((s) => s.votes), 1)

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      {slots.map((slot) => {
        const active = picked === slot.option_id
        const voteShare = slot.votes / maxVotes

        return (
          <TouchableOpacity
            key={slot.option_id}
            style={[
              styles.slotButton,
              active
                ? { backgroundColor: palette.accentSoft, borderColor: 'transparent' }
                : { backgroundColor: palette.surface, borderColor: palette.border },
              compact && styles.slotButtonCompact,
            ]}
            onPress={() => onPick(slot.option_id)}
            disabled={disabled}
            activeOpacity={0.7}
          >
            {/* Vote share background bar */}
            <View
              style={[
                styles.voteBar,
                {
                  width: `${voteShare * 100}%`,
                  backgroundColor: active ? palette.accent : palette.surface3,
                  opacity: 0.3,
                },
              ]}
            />

            {/* Radio indicator */}
            <View
              style={[
                styles.radio,
                active
                  ? { borderColor: palette.accent, backgroundColor: palette.accent }
                  : { borderColor: palette.textDim, backgroundColor: 'transparent' },
              ]}
            >
              {active && <View style={styles.radioDot} />}
            </View>

            {/* Time info */}
            <View style={styles.slotContent}>
              <Text
                style={[
                  styles.slotDay,
                  { color: active ? palette.accentInk : palette.text },
                ]}
              >
                {slot.day}
              </Text>
              <Text
                style={[
                  styles.slotTime,
                  { color: active ? palette.accentInk : palette.textMuted },
                ]}
              >
                {slot.time}
              </Text>
            </View>

            {/* Vote count */}
            {slot.votes > 0 && (
              <View style={styles.voteCount}>
                <ESSIIcon name="users" size={12} color={active ? palette.accentInk : palette.textDim} />
                <Text style={[styles.voteText, { color: active ? palette.accentInk : palette.textDim }]}>
                  {slot.votes}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  containerCompact: {
    gap: 4,
  },
  slotButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 0.5,
    overflow: 'hidden',
  },
  slotButtonCompact: {
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  voteBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 12,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  slotContent: {
    flex: 1,
  },
  slotDay: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  slotTime: {
    fontSize: 11,
    fontFamily: 'monospace',
    marginTop: 1,
  },
  voteCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  voteText: {
    fontSize: 11,
    fontWeight: '500',
  },
})

export default TimePoll
