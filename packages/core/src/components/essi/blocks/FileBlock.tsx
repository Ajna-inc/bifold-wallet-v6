import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'

import { palette } from '../../../theme/essi'
import { ESSIIcon } from '../ESSIIcon'
import { BlockLabel } from './BlockLabel'

interface FileItem {
  name: string
  size?: string
}

interface FileBlockProps {
  label?: string
  required?: boolean
  help?: string
  accept?: 'file' | 'photos'
  multi?: boolean
  value?: FileItem | FileItem[] | null
  onChange?: (v: FileItem | FileItem[] | null) => void
}

export const FileBlock: React.FC<FileBlockProps> = ({
  label, required, help, accept = 'file', multi, value, onChange,
}) => {
  const files: FileItem[] = Array.isArray(value) ? value : value ? [value] : []

  const handleAdd = () => {
    // In production this would open DocumentPicker or ImagePicker
    const mock: FileItem = accept === 'photos'
      ? { name: `IMG_${Date.now()}.jpg`, size: '2.4 MB' }
      : { name: 'document.pdf', size: '1.2 MB' }
    if (multi) {
      onChange?.([...files, mock])
    } else {
      onChange?.(mock)
    }
  }

  const handleRemove = (i: number) => {
    const next = files.filter((_, j) => j !== i)
    onChange?.(multi ? next : next[0] || null)
  }

  return (
    <View>
      <BlockLabel label={label} required={required} help={help} />
      {/* Dropzone */}
      <Pressable onPress={handleAdd} style={styles.dropzone}>
        <View style={styles.dropzoneIcon}>
          <ESSIIcon name={accept === 'photos' ? 'cam' : 'upload'} size={18} color={palette.accentInk} strokeWidth={1.8} />
        </View>
        <Text style={styles.dropzoneTitle}>
          {accept === 'photos' ? (multi ? 'Add photos' : 'Take a photo') : (multi ? 'Add files' : 'Drop or browse')}
        </Text>
        <Text style={styles.dropzoneHint}>
          {accept === 'photos' ? 'JPG/HEIC · up to 10 MB' : 'PDF · up to 5 MB'}
        </Text>
      </Pressable>

      {/* Attached files */}
      {files.length > 0 ? (
        <View style={styles.fileList}>
          {files.map((f, i) => (
            <View key={`${f.name}-${i}`} style={styles.fileRow}>
              <View style={styles.fileIcon}>
                <Text style={styles.fileIconText}>PDF</Text>
              </View>
              <View style={styles.fileInfo}>
                <Text style={styles.fileName} numberOfLines={1}>{f.name}</Text>
                <Text style={styles.fileSize}>{f.size} · Encrypted</Text>
              </View>
              <Pressable onPress={() => handleRemove(i)} hitSlop={8}>
                <ESSIIcon name="x" size={13} color={palette.textMuted as string} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  dropzone: {
    padding: 22, borderRadius: 14,
    backgroundColor: palette.surface,
    borderWidth: 0.5, borderStyle: 'dashed',
    borderColor: palette.borderStrong as string,
    alignItems: 'center', gap: 8,
  },
  dropzoneIcon: {
    width: 40, height: 40, borderRadius: 10,
    backgroundColor: palette.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  dropzoneTitle: { fontSize: 13.5, fontWeight: '600', color: palette.text, letterSpacing: -0.1 },
  dropzoneHint: { fontSize: 11.5, color: palette.textMuted as string, fontFamily: 'Menlo' },
  fileList: { marginTop: 8, gap: 6 },
  fileRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10,
    backgroundColor: palette.surface2,
    borderRadius: 10, borderWidth: 0.5, borderColor: palette.border as string,
  },
  fileIcon: {
    width: 28, height: 32, borderRadius: 4,
    backgroundColor: palette.surface, borderWidth: 0.5, borderColor: palette.borderStrong as string,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  fileIconText: { fontSize: 8, fontWeight: '700', fontFamily: 'Menlo', color: palette.textMuted as string },
  fileInfo: { flex: 1, minWidth: 0 },
  fileName: { fontSize: 13, fontWeight: '600', color: palette.text },
  fileSize: { fontSize: 11, color: palette.textMuted as string, fontFamily: 'Menlo' },
})
