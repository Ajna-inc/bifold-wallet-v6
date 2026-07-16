// Field/signature types — kept identical to the web frontend types so vault
// metadata round-trips between web and mobile. See essi.studio_owf
// frontend/app/components/pdf-signing/types.ts.
export type FieldType =
  | 'signature'
  | 'initials'
  | 'date'
  | 'name'
  | 'note'
  | 'stamp'
  | 'text'
  | 'number'
  | 'drawing'
  | 'formula'
  | 'email'

export interface SigningField {
  id: string
  type: FieldType
  page: number // 0-indexed
  x: number // % of page width
  y: number // % of page height (top-down)
  width: number // % of page width
  height: number // % of page height
  required: boolean
  label?: string
}

export interface SignatureAdoption {
  type: 'typed' | 'drawn' | 'uploaded'
  dataUrl: string // PNG data URL
  name?: string
  fontFamily?: string
}

export type FieldCompletionState = Record<string, SignatureAdoption | string>

export const DEFAULT_FIELD_SIZES: Record<FieldType, { width: number; height: number }> = {
  signature: { width: 20, height: 6 },
  initials: { width: 10, height: 6 },
  date: { width: 15, height: 4 },
  name: { width: 20, height: 4 },
  note: { width: 30, height: 10 },
  stamp: { width: 18, height: 10 },
  text: { width: 20, height: 4 },
  number: { width: 12, height: 4 },
  drawing: { width: 22, height: 12 },
  formula: { width: 24, height: 6 },
  email: { width: 24, height: 4 },
}

export const FIELD_LABELS: Record<FieldType, string> = {
  signature: 'Sign Here',
  initials: 'Initial Here',
  date: 'Date',
  name: 'Name',
  note: 'Note',
  stamp: 'Stamp',
  text: 'Text',
  number: 'Number',
  drawing: 'Drawing',
  formula: 'Formula',
  email: 'Email',
}
