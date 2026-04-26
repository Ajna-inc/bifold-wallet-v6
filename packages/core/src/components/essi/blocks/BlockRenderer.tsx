import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { HeadingBlock } from './HeadingBlock'
import { TextBlock } from './TextBlock'
import { CalloutBlock } from './CalloutBlock'
import { DividerBlock } from './DividerBlock'
import { InputBlock } from './InputBlock'
import { TextareaBlock } from './TextareaBlock'
import { NumberBlock } from './NumberBlock'
import { DateBlock } from './DateBlock'
import { SelectBlock } from './SelectBlock'
import { RadioBlock } from './RadioBlock'
import { CheckboxBlock } from './CheckboxBlock'
import { RatingBlock } from './RatingBlock'
import { SignatureBlock } from './SignatureBlock'
import { FileBlock } from './FileBlock'
import { ProgressBlock } from './ProgressBlock'

export interface BlockDef {
  kind: string
  id?: string
  // Content
  text?: string
  tone?: 'info' | 'warn' | 'danger' | 'success'
  // Input
  label?: string
  required?: boolean
  help?: string
  placeholder?: string
  prefix?: string
  suffix?: string
  rows?: number
  accept?: 'file' | 'photos'
  multi?: boolean
  options?: Array<{ value: string; label: string; sub?: string; badge?: string; default?: boolean }>
  // Progress
  value?: number
  // Generic data
  [key: string]: unknown
}

interface BlockRendererProps {
  block: BlockDef
  value?: any
  onChange?: (value: any) => void
}

/**
 * Routes a block definition to the matching visual component.
 * Used by both the WorkflowRunner and inline form rendering.
 */
export const BlockRenderer: React.FC<BlockRendererProps> = ({ block, value, onChange }) => {
  switch (block.kind) {
    // ── Content ──
    case 'heading':
      return <HeadingBlock text={block.text || ''} />
    case 'text':
      return <TextBlock text={block.text || ''} />
    case 'callout':
      return <CalloutBlock text={block.text || ''} tone={block.tone} />
    case 'divider':
      return <DividerBlock />
    case 'progress':
      return <ProgressBlock label={block.label} value={typeof block.value === 'number' ? block.value : 0} />

    // ── Data Entry ──
    case 'input':
      return <InputBlock label={block.label} required={block.required} help={block.help} placeholder={block.placeholder} value={value} onChange={onChange} />
    case 'textarea':
      return <TextareaBlock label={block.label} required={block.required} placeholder={block.placeholder} rows={block.rows} value={value} onChange={onChange} />
    case 'number':
      return <NumberBlock label={block.label} required={block.required} prefix={block.prefix} suffix={block.suffix} value={value} onChange={onChange} />
    case 'date':
      return <DateBlock label={block.label} required={block.required} placeholder={block.placeholder} value={value} onChange={onChange} />
    case 'select':
      return <SelectBlock label={block.label} required={block.required} placeholder={block.placeholder} options={block.options} value={value} onChange={onChange} />
    case 'radio':
      return <RadioBlock label={block.label} required={block.required} options={block.options || []} value={value} onChange={onChange} />
    case 'checkbox':
      return <CheckboxBlock label={block.label} required={block.required} options={block.options || []} value={value} onChange={onChange} />
    case 'rating':
      return <RatingBlock label={block.label} value={value} onChange={onChange} />
    case 'signature':
      return <SignatureBlock label={block.label} required={block.required} value={value} onChange={onChange} />
    case 'file':
      return <FileBlock label={block.label} required={block.required} help={block.help} accept={block.accept} multi={block.multi} value={value} onChange={onChange} />

    // ── Unknown ──
    default:
      return (
        <View style={styles.unknown}>
          <Text style={styles.unknownText}>Unknown block: {block.kind}</Text>
        </View>
      )
  }
}

const styles = StyleSheet.create({
  unknown: { padding: 8, borderRadius: 8, backgroundColor: palette.surface3 },
  unknownText: { fontSize: 11, fontFamily: 'Menlo', color: palette.danger },
})
