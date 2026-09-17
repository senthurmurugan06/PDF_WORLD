// ============================================================
// PDF Forms - Core Form Engine
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import type {
  FormField,
  FormFieldType,
  DetectedFormField,
  FieldOption,
  DocumentFormData,
  PageFormData,
} from "@/types/pdfForms"
import { generateOptionId, convertDetectedToFormField } from "@/utils/fieldHelpers"

// --- PDF Annotation Type Mapping ---
const PDF_ANNOTATION_TYPE_MAP: Record<string, FormFieldType> = {
  Tx: "text",
  Btn: "checkbox",
  Ch: "dropdown",
  Sig: "signature",
}

// --- Detect Form Fields from PDF ---
export async function detectFormFields(
  pdfDoc: pdfjsLib.PDFDocumentProxy
): Promise<readonly DetectedFormField[]> {
  const detected: DetectedFormField[] = []

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum)
    const annotations = await page.getAnnotations()

    for (const annot of annotations) {
      if (!annot.fieldType) continue

      const fieldType = PDF_ANNOTATION_TYPE_MAP[annot.fieldType] || "text"
      const isRequired = !!(annot.fieldFlags & 1) // Required flag
      const isMultiLine = !!(annot.fieldFlags & 4096) // MultiLine flag
      const isCombo = !!(annot.fieldFlags & 131072) // Combo flag (dropdown vs listbox)

      // Parse options for choice fields
      const options: FieldOption[] = []
      if (annot.options && Array.isArray(annot.options)) {
        for (const opt of annot.options) {
          options.push({
            id: generateOptionId(),
            label: opt.displayValue || opt.exportValue || String(opt),
            value: opt.exportValue || String(opt),
          })
        }
      }

      // Determine specific type based on flags
      let specificType = fieldType
      if (fieldType === "text") {
        if (isMultiLine) specificType = "multilineText"
        // Check field name for hints
        const name = (annot.fieldName || "").toLowerCase()
        if (name.includes("email")) specificType = "email"
        else if (name.includes("phone") || name.includes("tel")) specificType = "phone"
        else if (name.includes("date")) specificType = "date"
        else if (name.includes("number") || name.includes("num")) specificType = "number"
        else if (name.includes("password") || name.includes("pwd")) specificType = "password"
        else if (name.includes("url") || name.includes("website")) specificType = "url"
        else if (name.includes("signature") || name.includes("sign")) specificType = "signature"
      } else if (fieldType === "checkbox") {
        if (annot.fieldFlags & 32768) {
          // Radio flag
          specificType = "radio"
        }
      } else if (fieldType === "dropdown") {
        specificType = isCombo ? "dropdown" : "listBox"
      }

      // Convert PDF coordinates (bottom-left origin) to top-left origin
      const rect = annot.rect || [0, 0, 0, 0]
      const pageHeight = page.getViewport({ scale: 1 }).height

      detected.push({
        type: specificType,
        name: annot.fieldName || `Field_${pageNum}_${detected.length + 1}`,
        page: pageNum,
        x: rect[0],
        y: pageHeight - rect[3],
        width: rect[2] - rect[0],
        height: rect[3] - rect[1],
        defaultValue: annot.fieldValue ? String(annot.fieldValue) : "",
        options,
        required: isRequired,
      })
    }
  }

  return detected
}

// --- Parse Existing PDF Form Fields ---
export async function parsePDFFormFields(
  pdfDoc: pdfjsLib.PDFDocumentProxy
): Promise<readonly FormField[]> {
  const detected = await detectFormFields(pdfDoc)
  return detected.map(convertDetectedToFormField)
}

// --- Create Document Form Data ---
export function createDocumentFormData(
  fileName: string,
  pages: readonly PageFormData[]
): DocumentFormData {
  const totalFields = pages.reduce((sum, p) => sum + p.fields.length, 0)
  return {
    documentId: `doc-${Date.now()}`,
    fileName,
    pages,
    totalFields,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

// --- Create Page Form Data ---
export function createPageFormData(
  pageNumber: number,
  fields: readonly FormField[]
): PageFormData {
  return {
    pageId: `page-${pageNumber}`,
    pageNumber,
    fields,
  }
}

// --- Get Fields by Page ---
export function getFieldsByPage(
  fields: readonly FormField[],
  pageNumber: number
): readonly FormField[] {
  return fields.filter((f) => f.page === pageNumber)
}

// --- Get Field by ID ---
export function getFieldById(
  fields: readonly FormField[],
  fieldId: string
): FormField | undefined {
  return fields.find((f) => f.id === fieldId)
}

// --- Search Fields ---
export function searchFields(
  fields: readonly FormField[],
  query: string
): readonly FormField[] {
  const q = query.toLowerCase()
  return fields.filter(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      f.placeholder.toLowerCase().includes(q) ||
      f.type.toLowerCase().includes(q)
  )
}

// --- Get Field Statistics ---
export function getFieldStatistics(fields: readonly FormField[]): {
  readonly total: number
  readonly byType: Record<string, number>
  readonly required: number
  readonly optional: number
  readonly filled: number
  readonly empty: number
} {
  const byType: Record<string, number> = {}
  let required = 0
  let optional = 0
  let filled = 0
  let empty = 0

  for (const field of fields) {
    byType[field.type] = (byType[field.type] || 0) + 1
    if (field.required) required++
    else optional++
    if (field.value) filled++
    else empty++
  }

  return {
    total: fields.length,
    byType,
    required,
    optional,
    filled,
    empty,
  }
}

// --- Generate Field Name ---
export function generateUniqueFieldName(
  existingFields: readonly FormField[],
  type: FormFieldType
): string {
  const prefix = type.charAt(0).toUpperCase() + type.slice(1)
  const existing = existingFields.filter((f) =>
    f.name.startsWith(prefix)
  )

  if (existing.length === 0) return prefix

  let maxNum = 0
  for (const f of existing) {
    const match = f.name.match(/_(\d+)$/)
    if (match) {
      const num = parseInt(match[1], 10)
      if (num > maxNum) maxNum = num
    }
  }

  return `${prefix}_${maxNum + 1}`
}

// --- Check for Duplicate Names ---
export function hasDuplicateNames(fields: readonly FormField[]): boolean {
  const names = new Set<string>()
  for (const f of fields) {
    if (names.has(f.name)) return true
    names.add(f.name)
  }
  return false
}

// --- Get Next Tab Index ---
export function getNextTabIndex(fields: readonly FormField[]): number {
  if (fields.length === 0) return 1
  return Math.max(...fields.map((f) => f.tabIndex)) + 1
}
