// ============================================================
// PDF Forms - Export Engine
// ============================================================

import {
  PDFDocument,
  StandardFonts,
  rgb,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
} from "pdf-lib"
import type { PDFPage, PDFFont, PDFForm } from "pdf-lib"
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

  const form = pdfDoc.getForm()
  const existingNames = new Set(form.getFields().map((f) => f.getName()))

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]
    const pageFields = fields.filter((f) => f.page === i + 1)
    const { height } = page.getSize()

    for (const field of pageFields) {
      if (field.hidden) continue

      if (options.mode === "flattened" && !existingNames.has(field.name)) {
        // Editor-created field with no widget in the source PDF:
        // burn its value into the page content.
        await renderFlattenedField(page, field, height, font, boldFont)
      } else {
        // Set (or create) the real AcroForm field so the filled
        // value persists in the widget when the file is reopened.
        // Drawing the value as page text left the widget empty.
        applyFieldValue(form, page, field, height, font, options.mode)
      }
    }

    const progress = Math.round(10 + (80 * (i + 1)) / pages.length)
    onProgress?.(progress, `Processing page ${i + 1}/${pages.length}...`)
  }

  // Generate appearance streams so readers show the values without
  // needing NeedAppearances regeneration.
  try {
    form.updateFieldAppearances(font)
  } catch {
    // Some exotic field types cannot generate appearances; their
    // values are still stored in the field dictionary.
  }
  if (options.mode === "flattened") {
    form.flatten()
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

// --- Apply a field's value to the AcroForm (creating the widget
// if the editor added a field the source PDF does not have) ---
function applyFieldValue(
  form: PDFForm,
  page: PDFPage,
  field: FormField,
  pageHeight: number,
  font: PDFFont,
  mode: ExportMode
): void {
  const { x, y, width, height } = field.position
  const pdfY = pageHeight - y - height
  const readOnly = mode === "readonly" || field.readOnly
  const widgetOptions = {
    x,
    y: pdfY,
    width,
    height,
    font,
    textColor: parseColor(field.appearance.textColor),
    backgroundColor:
      field.appearance.backgroundColor === "transparent"
        ? undefined
        : parseColor(field.appearance.backgroundColor),
    borderColor: parseColor(field.appearance.borderColor),
    borderWidth: field.appearance.borderWidth,
  }

  const existing = form.getFields().find((f) => f.getName() === field.name)

  if (field.type === "checkbox") {
    const box =
      existing instanceof PDFCheckBox
        ? existing
        : existing
          ? null
          : form.createCheckBox(field.name)
    if (box) {
      if (!existing) box.addToPage(page, widgetOptions)
      if (field.value === "true" || field.value === "Yes") box.check()
      else box.uncheck()
      if (readOnly) box.enableReadOnly()
      else box.disableReadOnly()
    }
    return
  }

  if (field.type === "dropdown" || field.type === "listBox") {
    const optionsList = field.options.map((o) => o.value)
    if (existing instanceof PDFDropdown || existing instanceof PDFOptionList) {
      if (field.value && existing.getOptions().includes(field.value)) {
        existing.select(field.value)
      }
      if (readOnly) existing.enableReadOnly()
      else existing.disableReadOnly()
    } else if (!existing) {
      const dropdown = form.createDropdown(field.name)
      if (optionsList.length > 0) dropdown.addOptions(optionsList)
      dropdown.addToPage(page, widgetOptions)
      if (field.value && optionsList.includes(field.value)) {
        dropdown.select(field.value)
      }
      if (readOnly) dropdown.enableReadOnly()
    }
    return
  }

  if (field.type === "radio" && existing instanceof PDFRadioGroup) {
    if (field.value && existing.getOptions().includes(field.value)) {
      existing.select(field.value)
    }
    if (readOnly) existing.enableReadOnly()
    else existing.disableReadOnly()
    return
  }

  // Text-like fields (text, multiline, date, email, number, ...)
  const textField =
    existing instanceof PDFTextField
      ? existing
      : existing
        ? null
        : form.createTextField(field.name)
  if (!textField) return
  if (!existing) {
    textField.addToPage(page, widgetOptions)
    textField.setFontSize(
      Math.min(field.appearance.fontSize, Math.max(height - 8, 8)),
    )
    if (field.type === "multilineText") textField.enableMultiline()
  }
  textField.setText(field.value || undefined)
  if (readOnly) textField.enableReadOnly()
  else textField.disableReadOnly()
  if (field.required) textField.enableRequired()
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
