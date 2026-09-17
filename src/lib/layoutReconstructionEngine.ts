// ============================================================
// Translate PDF - Layout Reconstruction Engine
// Rebuilds PDF layout after translation
// ============================================================

import { PDFDocument, rgb, StandardFonts } from "pdf-lib"
import type { TranslatedPage } from "@/types/translatePdf"

export interface LayoutReconstructionEngine {
  rebuildPdf(
    pages: readonly TranslatedPage[],
    originalFile: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob>
  cancel(): void
  dispose(): void
}

class ClientLayoutReconstructionEngine implements LayoutReconstructionEngine {
  private cancelled = false

  async rebuildPdf(
    pages: readonly TranslatedPage[],
    originalFile: File,
    onProgress?: (progress: number, message: string) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    this.cancelled = false

    const arrayBuffer = await originalFile.arrayBuffer()
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
    const italicFont = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)

    const pdfPages = pdfDoc.getPages()

    for (let i = 0; i < pages.length; i++) {
      if (this.cancelled || signal?.aborted) {
        throw new Error("Layout rebuild cancelled")
      }

      onProgress?.(
        ((i + 1) / pages.length) * 100,
        `Rebuilding page ${i + 1} of ${pages.length}...`
      )

      const page = pages[i]
      const pdfPage = pdfPages[i]

      if (!pdfPage || !page) continue

      const { width, height } = pdfPage.getSize()

      for (const block of page.blocks) {
        if (this.cancelled || signal?.aborted) {
          throw new Error("Layout rebuild cancelled")
        }

        const selectedFont = block.isBold
          ? boldFont
          : block.isItalic
          ? italicFont
          : font

        const fontSize = Math.max(8, Math.min(block.fontSize, 24))
        const text = block.text || ""

        if (!text.trim()) continue

        try {
          const maxY = height - block.y
          const x = Math.max(10, Math.min(block.x, width - 50))
          const y = Math.max(10, Math.min(maxY, height - 10))

          const textWidth = selectedFont.widthOfTextAtSize(text, fontSize)
          const availableWidth = width - x - 10

          if (textWidth > availableWidth && availableWidth > 0) {
            const words = text.split(" ")
            let line = ""
            let lineY = y

            for (const word of words) {
              const testLine = line ? `${line} ${word}` : word
              const testWidth = selectedFont.widthOfTextAtSize(testLine, fontSize)

              if (testWidth > availableWidth && line) {
                pdfPage.drawText(line, {
                  x,
                  y: lineY,
                  size: fontSize,
                  font: selectedFont,
                  color: rgb(0, 0, 0),
                })
                line = word
                lineY -= fontSize * 1.4
              } else {
                line = testLine
              }
            }

            if (line) {
              pdfPage.drawText(line, {
                x,
                y: lineY,
                size: fontSize,
                font: selectedFont,
                color: rgb(0, 0, 0),
              })
            }
          } else {
            pdfPage.drawText(text.slice(0, 100), {
              x,
              y,
              size: fontSize,
              font: selectedFont,
              color: rgb(0, 0, 0),
            })
          }
        } catch {
          // Skip blocks that can't be rendered
        }
      }
    }

    const pdfBytes = await pdfDoc.save()
    return new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" })
  }

  cancel(): void {
    this.cancelled = true
  }

  dispose(): void {
    this.cancelled = false
  }
}

export function createLayoutReconstructionEngine(): LayoutReconstructionEngine {
  return new ClientLayoutReconstructionEngine()
}
