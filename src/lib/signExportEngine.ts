// ============================================================
// Sign PDF - Export Engine (Pluggable Abstraction)
// ============================================================
//
// Interface: SignExportEngine
// Implementation: ClientSignExportEngine
//
// Handles PDF export with embedded signatures, fields, and metadata.
// Uses pdf-lib for PDF manipulation and @pdfsmaller/pdf-encrypt for encryption.
//
// Future replacement: Server-side, LibreOffice, Aspose, etc.
// ============================================================

import { PDFDocument, rgb, StandardFonts } from "pdf-lib"
import type { PDFFont } from "pdf-lib"
import type { PlacedField, SignExportSettings } from "@/types/signPdf"

export interface SignExportOptions {
  readonly fields: readonly PlacedField[]
  readonly settings: SignExportSettings
  readonly signerName: string
}

export interface SignExportEngine {
  exportPdf(
    file: File,
    options: SignExportOptions
  ): Promise<Blob>

  dispose(): void
}

export class ClientSignExportEngine implements SignExportEngine {
  async exportPdf(
    file: File,
    options: SignExportOptions
  ): Promise<Blob> {
    const arrayBuffer = await file.arrayBuffer()
    const srcDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const font = await srcDoc.embedFont(StandardFonts.Helvetica)
    const boldFont = await srcDoc.embedFont(StandardFonts.HelveticaBold)

    const fieldsByPage = new Map<number, PlacedField[]>()
    for (const field of options.fields) {
      const existing = fieldsByPage.get(field.pageIndex) ?? []
      fieldsByPage.set(field.pageIndex, [...existing, field])
    }

    for (const [pageIndex, pageFields] of fieldsByPage) {
      if (pageIndex >= srcDoc.getPageCount()) continue
      const page = srcDoc.getPage(pageIndex)
      const { height } = page.getSize()

      for (const field of pageFields) {
        const fieldY = height - field.y - field.height

        if (field.imageDataUrl && (field.type === "signature" || field.type === "initials" || field.type === "stamp")) {
          try {
            const imgBytes = await fetch(field.imageDataUrl).then((r) => r.arrayBuffer())
            const img = await srcDoc.embedPng(imgBytes)
            page.drawImage(img, {
              x: field.x,
              y: fieldY,
              width: field.width,
              height: field.height,
              opacity: field.appearance.opacity,
            })
          } catch {
            this.drawFallback(page, field, fieldY, font, boldFont)
          }
        } else {
          this.drawText(page, field, fieldY, font)
        }
      }
    }

    if (options.settings.flattenSignatures) {
      try {
        const form = srcDoc.getForm()
        form.flatten()
      } catch {
        // Some forms can't be flattened
      }
    }

    if (options.settings.preserveMetadata) {
      srcDoc.setTitle(srcDoc.getTitle() || "")
      srcDoc.setProducer("PDFWorld Sign")
    }

    const pdfBytes = await srcDoc.save()

    return new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" })
  }

  private drawText(
    page: ReturnType<PDFDocument["getPage"]>,
    field: PlacedField,
    fieldY: number,
    font: PDFFont
  ): void {
    if (!field.value) return
    const fontSize = Math.min(field.height * 0.7, 14)

    page.drawText(field.value, {
      x: field.x + 4,
      y: fieldY + field.height / 2 - fontSize / 2,
      size: fontSize,
      font,
      color: rgb(0, 0, 0),
    })
  }

  private drawFallback(
    page: ReturnType<PDFDocument["getPage"]>,
    field: PlacedField,
    fieldY: number,
    font: PDFFont,
    boldFont: PDFFont
  ): void {
    const useFont = field.type === "stamp" ? boldFont : font
    const fontSize = Math.min(field.height * 0.6, 12)

    if (field.type === "stamp" && field.value) {
      page.drawRectangle({
        x: field.x,
        y: fieldY,
        width: field.width,
        height: field.height,
        borderColor: rgb(0.8, 0.2, 0.2),
        borderWidth: 2,
      })
      page.drawText(field.value, {
        x: field.x + field.width / 2 - (field.value.length * fontSize) / 4,
        y: fieldY + field.height / 2 - fontSize / 2,
        size: fontSize,
        font: useFont,
        color: rgb(0.8, 0.2, 0.2),
      })
    } else if (field.value) {
      page.drawText(field.value, {
        x: field.x + 4,
        y: fieldY + field.height / 2 - fontSize / 2,
        size: fontSize,
        font: useFont,
        color: rgb(0, 0, 0),
      })
    }
  }

  dispose(): void {
    // Cleanup
  }
}

export function createSignExportEngine(): SignExportEngine {
  return new ClientSignExportEngine()
}
