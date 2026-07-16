import React, { useMemo, useState } from 'react'
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Alert, Dimensions } from 'react-native'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { StackNavigationProp } from '@react-navigation/stack'
import { useAgent, useConnections } from '@credo-ts/react-hooks'
import RNFS from 'react-native-fs'

import { ESSIScreen, ESSIPageTitle, ESSIButton, ESSIIcon, ESSISurface, ESSISectionLabel, ESSIAvatar } from '../../components/essi'
import { palette, spacing, typography } from '../../theme/essi'
import { Screens } from '../../types/navigators'
import { DEFAULT_FIELD_SIZES, type FieldType, type SigningField, requestSigning } from '../../modules/signing'
import { Buffer } from 'buffer'
import PdfPreview from '../../components/essi/signing/PdfPreview'
import FieldOverlay from '../../components/essi/signing/FieldOverlay'

const FIELD_TYPES: FieldType[] = ['signature', 'initials', 'date', 'name']

interface RouteParams {
  uri: string
  fileName: string
}

const ESSIPdfFieldPlacement: React.FC = () => {
  const navigation = useNavigation<StackNavigationProp<any>>()
  const route = useRoute<RouteProp<Record<string, RouteParams>, string>>()
  const { uri, fileName } = route.params || ({} as RouteParams)
  const { agent } = useAgent()
  const { records: connectionRecords } = useConnections()
  const completedConnections = useMemo(
    () => (connectionRecords || []).filter((c: any) => c.state === 'completed'),
    [connectionRecords]
  )

  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageWidth, setPageWidth] = useState(0)
  const [pageHeight, setPageHeight] = useState(0)
  const [fields, setFields] = useState<SigningField[]>([])
  const [connectionId, setConnectionId] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)

  const screenWidth = Dimensions.get('window').width - spacing.lg * 2
  const previewHeight = Math.round(screenWidth * 1.41) // A4 aspect

  const addField = (type: FieldType) => {
    const size = DEFAULT_FIELD_SIZES[type]
    const id = `f-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setFields((prev) => [
      ...prev,
      {
        id,
        type,
        page: page - 1,
        x: 10,
        y: 10,
        width: size.width,
        height: size.height,
        required: true,
        label: type,
      },
    ])
  }

  const updateField = (next: SigningField) => {
    setFields((prev) => prev.map((f) => (f.id === next.id ? next : f)))
  }
  const deleteField = (id: string) => setFields((prev) => prev.filter((f) => f.id !== id))

  const sendForSigning = async () => {
    if (!agent) return
    if (!connectionId) {
      Alert.alert('Recipient required', 'Pick a contact to send the document to.')
      return
    }
    if (fields.length === 0) {
      Alert.alert('No fields', 'Drag at least one field onto the page.')
      return
    }
    setSubmitting(true)
    try {
      const filePath = uri.replace('file://', '')
      const b64 = await RNFS.readFile(filePath, 'base64')
      const pdfBytes = new Uint8Array(Buffer.from(b64, 'base64'))
      const { sessionId } = await requestSigning(agent, connectionId, pdfBytes, {
        fields,
        title: fileName,
        description: 'Sent from ESSI Wallet',
      })
      Alert.alert('Sent', `Signing request created (session ${sessionId.slice(0, 8)}…).`)
      navigation.navigate(Screens.ESSIPdfSigningHome as any)
    } catch (err: any) {
      Alert.alert('Send failed', String(err?.message || err))
    } finally {
      setSubmitting(false)
    }
  }

  const fieldsOnPage = useMemo(() => fields.filter((f) => f.page === page - 1), [fields, page])

  return (
    <ESSIScreen headerLeft="back" onHeaderLeftPress={() => navigation.goBack()} scrollable noPad>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <ESSIPageTitle title="Place fields" subtitle={`Step 2 of 3 · page ${page}/${totalPages}`} />
      </View>

      <View style={[styles.previewWrap, { height: previewHeight, marginHorizontal: spacing.lg }]}>
        <PdfPreview
          uri={uri}
          page={page}
          onLoadComplete={(num, w, h) => {
            setTotalPages(num)
            setPageWidth(w)
            setPageHeight(h)
          }}
          onPageChanged={(p) => setPage(p)}
          style={styles.preview}
        />
        <View style={styles.overlay} pointerEvents="box-none">
          {fieldsOnPage.map((f) => (
            <FieldOverlay
              key={f.id}
              field={f}
              pageWidthPx={screenWidth}
              pageHeightPx={previewHeight}
              onChange={updateField}
              onDelete={() => deleteField(f.id)}
            />
          ))}
        </View>
      </View>

      <View style={styles.toolbar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolRow}>
          {FIELD_TYPES.map((t) => (
            <Pressable key={t} style={styles.toolBtn} onPress={() => addField(t)}>
              <ESSIIcon name="plus" size={14} color={palette.text} />
              <Text style={styles.toolLabel}>{t}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        <ESSISectionLabel label="Send to" />
        {completedConnections.length === 0 ? (
          <ESSISurface style={styles.emptyConn}>
            <Text style={styles.connEmptyText}>No contacts yet — connect with someone first.</Text>
          </ESSISurface>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.guestScroll}>
            {completedConnections.map((conn: any) => {
              const selected = connectionId === conn.id
              return (
                <Pressable
                  key={conn.id}
                  style={[styles.guestChip, selected && styles.guestChipSelected]}
                  onPress={() => setConnectionId(selected ? '' : conn.id)}
                >
                  <ESSIAvatar name={conn.theirLabel || 'Contact'} size={20} />
                  <Text style={[styles.guestChipText, selected && { color: palette.accentInk }]}>
                    {conn.theirLabel || 'Contact'}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>
        )}

        <View style={styles.actions}>
          {submitting ? (
            <ActivityIndicator color={palette.accent} />
          ) : (
            <ESSIButton title="Send for signing" onPress={sendForSigning} disabled={!connectionId} />
          )}
        </View>
      </View>
    </ESSIScreen>
  )
}

const styles = StyleSheet.create({
  previewWrap: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  preview: { flex: 1 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  toolbar: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  toolRow: { gap: 8 },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: palette.surface3,
  },
  toolLabel: { ...typography.caption, color: palette.text, fontWeight: '600' as any, textTransform: 'capitalize' as any },
  emptyConn: { padding: 14 },
  connEmptyText: { fontSize: 13, color: palette.textMuted as string },
  guestScroll: { marginBottom: spacing.sm },
  guestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: palette.surface3,
    marginRight: 8,
  },
  guestChipSelected: { backgroundColor: palette.accentSoft as string },
  guestChipText: { fontSize: 13, color: palette.text, fontWeight: '500' as any },
  actions: { marginTop: spacing.lg, marginBottom: spacing.xl },
})

export default ESSIPdfFieldPlacement
