import React from 'react'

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

interface SchemaProperty {
  type: string
  title?: string
  description?: string
  enum?: string[]
  format?: string
  'x-widget'?: string
  items?: { type: string; enum?: string[] }
  minimum?: number
  maximum?: number
}

interface SchemaFieldRendererProps {
  /** JSON Schema property definition */
  schema: SchemaProperty
  /** Field key / name */
  fieldKey: string
  /** Display label (falls back to fieldKey) */
  label?: string
  /** Whether the field is required */
  required?: boolean
  /** Current value */
  value: any
  /** Change handler */
  onChange: (value: any) => void
}

/**
 * Maps a single JSON Schema property to the appropriate block component.
 * Inspects `type`, `format`, `enum`, and custom `x-widget` extensions.
 */
export const SchemaFieldRenderer: React.FC<SchemaFieldRendererProps> = ({
  schema,
  fieldKey,
  label,
  required,
  value,
  onChange,
}) => {
  const displayLabel = label || schema.title || fieldKey.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())

  // Custom widget override
  if (schema['x-widget']) {
    switch (schema['x-widget']) {
      case 'rating':
        return <RatingBlock label={displayLabel} value={value} onChange={onChange} />
      case 'signature':
        return <SignatureBlock label={displayLabel} required={required} value={value} onChange={onChange} />
      case 'file':
        return <FileBlock label={displayLabel} required={required} value={value} onChange={onChange} />
      case 'textarea':
        return <TextareaBlock label={displayLabel} required={required} value={value} onChange={onChange} />
    }
  }

  // Enum → Radio (≤5 options) or Select (>5)
  if (schema.enum && schema.enum.length > 0) {
    const options = schema.enum.map((v) => ({ value: v, label: v }))
    if (options.length <= 5) {
      return <RadioBlock label={displayLabel} required={required} options={options} value={value} onChange={onChange} />
    }
    return <SelectBlock label={displayLabel} required={required} options={options} value={value} onChange={onChange} />
  }

  // Type-based mapping
  switch (schema.type) {
    case 'number':
    case 'integer':
      return <NumberBlock label={displayLabel} required={required} value={value} onChange={onChange} />

    case 'boolean':
      return (
        <CheckboxBlock
          label={displayLabel}
          required={required}
          options={[{ value: 'true', label: displayLabel }]}
          value={value ? ['true'] : []}
          onChange={(v) => onChange(v.includes('true'))}
        />
      )

    case 'array':
      if (schema.items?.enum) {
        const options = schema.items.enum.map((v) => ({ value: v, label: v }))
        return <CheckboxBlock label={displayLabel} required={required} options={options} value={value || []} onChange={onChange} />
      }
      return <InputBlock label={displayLabel} required={required} value={value} onChange={onChange} />

    case 'string':
    default:
      // Check format
      if (schema.format === 'date' || schema.format === 'date-time') {
        return <DateBlock label={displayLabel} required={required} value={value} onChange={onChange} />
      }
      if (schema.format === 'email') {
        return <InputBlock label={displayLabel} required={required} value={value} onChange={onChange} keyboardType="email-address" />
      }
      if (schema.format === 'uri' || schema.format === 'url') {
        return <InputBlock label={displayLabel} required={required} value={value} onChange={onChange} keyboardType="url" />
      }
      if (schema.format === 'phone' || schema.format === 'tel') {
        return <InputBlock label={displayLabel} required={required} value={value} onChange={onChange} keyboardType="phone-pad" />
      }
      // Default string → text input
      return <InputBlock label={displayLabel} required={required} value={value} onChange={onChange} placeholder={schema.description} />
  }
}
