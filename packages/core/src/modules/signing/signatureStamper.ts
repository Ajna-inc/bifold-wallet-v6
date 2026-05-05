// Mobile port of frontend/lib/signing/signatureStamper.ts. Embeds visible
// signature/initials/date/name onto the PDF before the PKCS#7 step.
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

import type { SigningField } from './types'

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? dataUrl
  const binary = globalThis.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export async function stampSignaturesOnPdf(
  pdfBytes: Uint8Array,
  fields: SigningField[],
  completions: Record<string, string>,
  signerName: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes)
  const pages = pdfDoc.getPages()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)

  for (const field of fields) {
    const completion = completions[field.id]
    if (!completion) continue
    const pdfPage = pages[field.page]
    if (!pdfPage) continue

    const { width: pageWidth, height: pageHeight } = pdfPage.getSize()

    const x = (field.x / 100) * pageWidth
    const w = (field.width / 100) * pageWidth
    const h = (field.height / 100) * pageHeight
    const y = pageHeight - (field.y / 100) * pageHeight - h

    if (field.type === 'signature' || field.type === 'initials') {
      try {
        const imgBytes = dataUrlToBytes(completion)
        const img = await pdfDoc.embedPng(imgBytes)
        const dims = img.scaleToFit(w, h)
        const imgX = x + (w - dims.width) / 2
        const imgY = y + (h - dims.height) / 2
        pdfPage.drawImage(img, { x: imgX, y: imgY, width: dims.width, height: dims.height })
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn(`[stamp] Failed to stamp ${field.type} field ${field.id}:`, err)
      }
    } else if (field.type === 'date') {
      const dateText = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
      const fontSize = Math.min(h * 0.6, 14)
      pdfPage.drawText(dateText, {
        x: x + 4,
        y: y + h / 2 - fontSize / 3,
        size: fontSize,
        font,
        color: rgb(0, 0, 0),
      })
    } else if (field.type === 'name') {
      const fontSize = Math.min(h * 0.6, 14)
      pdfPage.drawText(signerName, {
        x: x + 4,
        y: y + h / 2 - fontSize / 3,
        size: fontSize,
        font,
        color: rgb(0, 0, 0),
      })
    }
  }

  return pdfDoc.save()
}
