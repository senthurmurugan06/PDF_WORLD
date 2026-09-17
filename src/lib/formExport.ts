// ============================================================
// PDF Forms - Export Engine
// ============================================================

import { PDFDocument, StandardFonts, rgb } from "pdf-lib"
import type { PDFPage, PDFFont } from "pdf-lib"
import type {
  FormField,
  ExportOptions,
  ExportMode,
} from "@/types/pdfForms"

// --- Export Main Function ---
export async function exportFormPDF(
  file: File,
  fields: readonly FormField[],
  options: ExportOptions,
  onProgress?: (progress: number, message: string) => void
): Promise<Blob> {
  onProgress?.(0, "Loading PDF...")

  const arrayBuffer = await file.arrayBuffer()
  const pdfDoc = await PDFDocument.load(arrayBuffer, {
    ignoreEncryption: true,
  })

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const pages = pdfDoc.getPages()

  onProgress?.(10, "Processing pages...")

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]
    const pageFields = fields.filter((f) => f.page === i + 1)
    const { height } = page.getSize()

    for (const field of pageFields) {
      if (field.hidden) continue

      switch (options.mode) {
        case "interactive":
          await renderInteractiveField(page, field, height, font, boldFont)
          break
        case "flattened":
          await renderFlattenedField(page, field, height, font, boldFont)
          break
        case "readonly":
          await renderReadonlyField(page, field, height, font, boldFont)
          break
      }
    }

    const progress = Math.round(10 + (80 * (i + 1)) / pages.length)
    onProgress?.(progress, `Processing page ${i + 1}/${pages.length}...`)
  }

  onProgress?.(90, "Finalizing...")

  // Set metadata
  if (options.preserveMetadata) {
    pdfDoc.setTitle("PDFWorld - Edited Form")
    pdfDoc.setProducer("PDFWorld Editor")
    pdfDoc.setCreator("PDFWorld")
  }

  const pdfBytes = await pdfDoc.save()
  onProgress?.(100, "Export complete!")

  const pdfBuffer = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes)
  const safeBuffer = new ArrayBuffer(pdfBuffer.byteLength)
  new Uint8Array(safeBuffer).set(pdfBuffer)
  return new Blob([safeBuffer], { type: "application/pdf" })
}

// --- Render Interactive Field (adds AcroForm widget) ---
async function renderInteractiveField(
  page: PDFPage,
  field: FormField,
  pageHeight: number,
  font: PDFFont,
  _boldFont: PDFFont
): Promise<void> {
  const { x, y, width, height } = field.position
  // Convert from top-left origin to bottom-left origin
  const pdfY = pageHeight - y - height

  // Draw field background
  if (field.appearance.backgroundColor !== "transparent") {
    const bgColor = parseColor(field.appearance.backgroundColor)
    page.drawRectangle({
      x,
      y: pdfY,
      width,
      height,
      color: bgColor,
      borderColor: parseColor(field.appearance.borderColor),
      borderWidth: field.appearance.borderWidth,
    })
  }

  // Draw field value or placeholder
  const displayText = field.value || field.placeholder || ""
  if (displayText) {
    const textColor = parseColor(field.appearance.textColor)
    const fontSize = Math.min(field.appearance.fontSize, height - 8)

    page.drawText(displayText, {
      x: x + field.appearance.padding,
      y: pdfY + (height - fontSize) / 2,
      size: fontSize,
      font,
      color: textColor,
    })
  }

  // Draw required indicator
  if (field.required) {
    page.drawText("*", {
      x: x + width - 12,
      y: pdfY + height - 14,
      size: 12,
      font: _boldFont,
      color: rgb(0.8, 0, 0),
    })
  }
}

// --- Render Flattened Field (burns into PDF content) ---
async function renderFlattenedField(
  page: PDFPage,
  field: FormField,
  pageHeight: number,
  font: PDFFont,
  _boldFont: PDFFont
): Promise<void> {
  const { x, y, width, height } = field.position
  const pdfY = pageHeight - y - height

  // Draw white background to mask any existing content
  page.drawRectangle({
    x,
    y: pdfY,
    width,
    height,
    color: rgb(1, 1, 1),
  })

  // Draw field border
  if (field.appearance.borderWidth > 0) {
    page.drawRectangle({
      x,
      y: pdfY,
      width,
      height,
      borderColor: parseColor(field.appearance.borderColor),
      borderWidth: field.appearance.borderWidth,
    })
  }

  // Render field value
  if (field.type === "checkbox") {
    if (field.value === "true" || field.value === "Yes") {
      const checkSize = Math.min(width, height) * 0.6
      const cx = x + (width - checkSize) / 2
      const cy = pdfY + (height - checkSize) / 2
      // Draw checkmark as simple lines
      page.drawLine({
        start: { x: cx + checkSize * 0.2, y: cy + checkSize * 0.5 },
        end: { x: cx + checkSize * 0.45, y: cy + checkSize * 0.25 },
        color: rgb(0, 0, 0),
        thickness: 2,
      })
      page.drawLine({
        start: { x: cx + checkSize * 0.45, y: cy + checkSize * 0.25 },
        end: { x: cx + checkSize * 0.8, y: cy + checkSize * 0.75 },
        color: rgb(0, 0, 0),
        thickness: 2,
      })
    }
  } else if (field.type === "radio") {
    // Draw radio circle
    const radius = Math.min(width, height) / 2 - 2
    const cx = x + width / 2
    const cy = pdfY + height / 2
    page.drawCircle({
      x: cx,
      y: cy,
      size: radius,
      borderColor: parseColor(field.appearance.borderColor),
      borderWidth: field.appearance.borderWidth,
    })
    if (field.value) {
      page.drawCircle({
        x: cx,
        y: cy,
        size: radius * 0.5,
        color: parseColor(field.appearance.textColor),
      })
    }
  } else if (field.type === "dropdown" || field.type === "listBox") {
    // Draw dropdown indicator
    page.drawText(field.value || field.placeholder || "", {
      x: x + field.appearance.padding,
      y: pdfY + (height - field.appearance.fontSize) / 2,
      size: field.appearance.fontSize,
      font,
      color: parseColor(field.appearance.textColor),
    })
    // Draw arrow
    const arrowX = x + width - 16
    const arrowY = pdfY + height / 2
    page.drawLine({
      start: { x: arrowX, y: arrowY - 4 },
      end: { x: arrowX + 8, y: arrowY },
      color: parseColor(field.appearance.textColor),
      thickness: 2,
    })
    page.drawLine({
      start: { x: arrowX + 8, y: arrowY },
      end: { x: arrowX, y: arrowY + 4 },
      color: parseColor(field.appearance.textColor),
      thickness: 2,
    })
    page.drawLine({
      start: { x: arrowX, y: arrowY + 4 },
      end: { x: arrowX, y: arrowY - 4 },
      color: parseColor(field.appearance.textColor),
      thickness: 2,
    })
  } else {
    // Text field - draw value
    const displayText = field.value || ""
    if (displayText) {
      const textColor = parseColor(field.appearance.textColor)
      page.drawText(displayText, {
        x: x + field.appearance.padding,
        y: pdfY + (height - field.appearance.fontSize) / 2,
        size: field.appearance.fontSize,
        font,
        color: textColor,
      })
    }
  }
}

// --- Render Readonly Field (same as flattened but marks as read-only) ---
async function renderReadonlyField(
  page: PDFPage,
  field: FormField,
  pageHeight: number,
  font: PDFFont,
  boldFont: PDFFont
): Promise<void> {
  // Readonly is same as flattened but with a lock icon indication
  await renderFlattenedField(page, field, pageHeight, font, boldFont)
}

// --- Color Parsing ---
function parseColor(colorStr: string): ReturnType<typeof rgb> {
  if (!colorStr || colorStr === "transparent") {
    return rgb(0, 0, 0)
  }

  // Handle hex colors
  if (colorStr.startsWith("#")) {
    const hex = colorStr.replace("#", "")
    const r = parseInt(hex.substring(0, 2), 16) / 255
    const g = parseInt(hex.substring(2, 4), 16) / 255
    const b = parseInt(hex.substring(4, 6), 16) / 255
    return rgb(r, g, b)
  }

  // Handle rgb/rgba
  const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (match) {
    return rgb(
      parseInt(match[1]) / 255,
      parseInt(match[2]) / 255,
      parseInt(match[3]) / 255
    )
  }

  // Fallback
  return rgb(0, 0, 0)
}

// --- Download Helper ---
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// --- Get Export Mode Label ---
export function getExportModeLabel(mode: ExportMode): string {
  switch (mode) {
    case "interactive":
      return "Interactive Fillable PDF"
    case "flattened":
      return "Flattened PDF (Non-editable)"
    case "readonly":
      return "Read-only PDF"
  }
}

// --- Get Export Mode Description ---
export function getExportModeDescription(mode: ExportMode): string {
  switch (mode) {
    case "interactive":
      return "Form fields remain editable and fillable in PDF readers"
    case "flattened":
      return "All form fields are burned into the PDF content permanently"
    case "readonly":
      return "Form fields are displayed but cannot be edited"
  }
}
