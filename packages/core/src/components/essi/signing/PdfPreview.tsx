// Thin wrapper around react-native-pdf for in-screen preview.
import React from 'react'
import { StyleSheet, View } from 'react-native'
import Pdf from 'react-native-pdf'

interface Props {
  uri: string
  page?: number
  onLoadComplete?: (numPages: number, w: number, h: number) => void
  onPageChanged?: (page: number, total: number) => void
  style?: any
}

export const PdfPreview: React.FC<Props> = ({ uri, page = 1, onLoadComplete, onPageChanged, style }) => {
  return (
    <View style={[styles.wrap, style]}>
      <Pdf
        source={{ uri, cache: true }}
        page={page}
        onLoadComplete={(numberOfPages: number, _filePath: string, dims?: { width: number; height: number }) =>
          onLoadComplete?.(numberOfPages, dims?.width || 0, dims?.height || 0)
        }
        onPageChanged={onPageChanged}
        trustAllCerts={false}
        style={styles.pdf}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#fff' },
  pdf: { flex: 1 },
})

export default PdfPreview
