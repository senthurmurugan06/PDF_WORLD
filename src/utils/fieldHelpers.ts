// ============================================================
// PDF Forms - Field Helper Utilities
// ============================================================

import type {
  FormField,
  FormFieldType,
  FieldOption,
  FieldPosition,
  FieldAppearance,
  ValidationRule,
  DetectedFormField,
} from "@/types/pdfForms"
import { DEFAULT_FIELD_APPEARANCE } from "@/types/pdfForms"

// --- ID Generation ---
let fieldCounter = 0

export function generateFieldId(): string {
  fieldCounter += 1
  return `field-${Date.now()}-${fieldCounter}`
}

export function generateOptionId(): string {
  return `opt-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
}

// --- Default Positions ---
const DEFAULT_POSITIONS: Record<FormFieldType, Partial<FieldPosition>> = {
  text: { width: 200, height: 32 },
  multilineText: { width: 250, height: 100 },
  checkbox: { width: 20, height: 20 },
  radio: { width: 20, height: 20 },
  dropdown: { width: 200, height: 32 },
  listBox: { width: 200, height: 120 },
  signature: { width: 250, height: 80 },
  date: { width: 160, height: 32 },
  email: { width: 220, height: 32 },
  phone: { width: 160, height: 32 },
  number: { width: 120, height: 32 },
  password: { width: 200, height: 32 },
  url: { width: 250, height: 32 },
  currency: { width: 140, height: 32 },
  time: { width: 120, height: 32 },
  fileUpload: { width: 250, height: 40 },
  image: { width: 150, height: 150 },
  button: { width: 120, height: 36 },
  submitButton: { width: 120, height: 36 },
  resetButton: { width: 120, height: 36 },
}

// --- Field Creation ---
export function createFormField(
  type: FormFieldType,
  page: number,
  position?: Partial<FieldPosition>,
  name?: string
): FormField {
  const now = Date.now()
  const defaultPos = DEFAULT_POSITIONS[type]

  return {
    id: generateFieldId(),
    type,
    name: name || generateFieldName(type),
    page,
    placeholder: "",
    tooltip: "",
    defaultValue: "",
    value: "",
    required: false,
    readOnly: false,
    hidden: false,
    disabled: false,
    position: {
      x: position?.x ?? 100,
      y: position?.y ?? 100,
      width: position?.width ?? defaultPos.width ?? 200,
      height: position?.height ?? defaultPos.height ?? 32,
      rotation: position?.rotation ?? 0,
    },
    appearance: { ...DEFAULT_FIELD_APPEARANCE },
    validation: [],
    options: type === "dropdown" || type === "listBox" || type === "radio"
      ? [createFieldOption("Option 1", "option1"), createFieldOption("Option 2", "option2")]
      : [],
    tabIndex: 0,
    createdAt: now,
    updatedAt: now,
  }
}

function generateFieldName(type: FormFieldType): string {
  const prefix = type.charAt(0).toUpperCase() + type.slice(1)
  return `${prefix}_${Date.now()}`
}

// --- Option Creation ---
export function createFieldOption(label: string, value?: string): FieldOption {
  return {
    id: generateOptionId(),
    label,
    value: value || label.toLowerCase().replace(/\s+/g, "_"),
  }
}

// --- Field Updates ---
export function updateFieldPosition(
  field: FormField,
  position: Partial<FieldPosition>
): FormField {
  return {
    ...field,
    position: { ...field.position, ...position },
    updatedAt: Date.now(),
  }
}

export function updateFieldAppearance(
  field: FormField,
  appearance: Partial<FieldAppearance>
): FormField {
  return {
    ...field,
    appearance: { ...field.appearance, ...appearance },
    updatedAt: Date.now(),
  }
}

export function updateFieldValue(
  field: FormField,
  value: string
): FormField {
  return {
    ...field,
    value,
    updatedAt: Date.now(),
  }
}

export function updateFieldValidation(
  field: FormField,
  validation: readonly ValidationRule[]
): FormField {
  return {
    ...field,
    validation,
    updatedAt: Date.now(),
  }
}

// --- Field Duplication ---
export function duplicateField(
  field: FormField,
  offsetX = 20,
  offsetY = 20
): FormField {
  const now = Date.now()
  return {
    ...field,
    id: generateFieldId(),
    name: `${field.name}_copy`,
    value: field.defaultValue,
    position: {
      ...field.position,
      x: field.position.x + offsetX,
      y: field.position.y + offsetY,
    },
    options: field.options.map((opt) => ({ ...opt, id: generateOptionId() })),
    createdAt: now,
    updatedAt: now,
  }
}

// --- Field Alignment ---
export function alignFieldToField(
  source: FormField,
  target: FormField,
  direction: "left" | "center" | "right" | "top" | "middle" | "bottom"
): FormField {
  let newPosition = { ...source.position }

  switch (direction) {
    case "left":
      newPosition.x = target.position.x
      break
    case "center":
      newPosition.x = target.position.x + (target.position.width - source.position.width) / 2
      break
    case "right":
      newPosition.x = target.position.x + target.position.width - source.position.width
      break
    case "top":
      newPosition.y = target.position.y
      break
    case "middle":
      newPosition.y = target.position.y + (target.position.height - source.position.height) / 2
      break
    case "bottom":
      newPosition.y = target.position.y + target.position.height - source.position.height
      break
  }

  return { ...source, position: newPosition, updatedAt: Date.now() }
}

// --- Snap to Grid ---
export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize
}

export function snapFieldToGrid(
  field: FormField,
  gridSize: number
): FormField {
  return {
    ...field,
    position: {
      ...field.position,
      x: snapToGrid(field.position.x, gridSize),
      y: snapToGrid(field.position.y, gridSize),
    },
    updatedAt: Date.now(),
  }
}

// --- Bounds Check ---
export interface FieldBounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export function getFieldBounds(field: FormField): FieldBounds {
  return {
    x: field.position.x,
    y: field.position.y,
    width: field.position.width,
    height: field.position.height,
  }
}

export function isPointInField(
  px: number,
  py: number,
  field: FormField
): boolean {
  const { x, y, width, height } = getFieldBounds(field)
  return px >= x && px <= x + width && py >= y && py <= y + height
}

export function doFieldsOverlap(a: FormField, b: FormField): boolean {
  const ab = getFieldBounds(a)
  const bb = getFieldBounds(b)
  return !(
    ab.x + ab.width <= bb.x ||
    bb.x + bb.width <= ab.x ||
    ab.y + ab.height <= bb.y ||
    bb.y + bb.height <= ab.y
  )
}

// --- Sorting ---
export function sortFieldsByTabOrder(
  fields: readonly FormField[]
): readonly FormField[] {
  return [...fields].sort((a, b) => a.tabIndex - b.tabIndex)
}

export function sortFieldsByPosition(
  fields: readonly FormField[],
  direction: "horizontal" | "vertical" = "vertical"
): readonly FormField[] {
  return [...fields].sort((a, b) => {
    if (direction === "vertical") {
      if (Math.abs(a.position.y - b.position.y) < 10) {
        return a.position.x - b.position.x
      }
      return a.position.y - b.position.y
    }
    if (Math.abs(a.position.x - b.position.x) < 10) {
      return a.position.y - b.position.y
    }
    return a.position.x - b.position.x
  })
}

// --- Detection from PDF Annotations ---
export function convertDetectedToFormField(
  detected: DetectedFormField
): FormField {
  const now = Date.now()
  return {
    id: generateFieldId(),
    type: detected.type,
    name: detected.name,
    page: detected.page,
    placeholder: "",
    tooltip: "",
    defaultValue: detected.defaultValue,
    value: detected.defaultValue,
    required: detected.required,
    readOnly: false,
    hidden: false,
    disabled: false,
    position: {
      x: detected.x,
      y: detected.y,
      width: detected.width,
      height: detected.height,
      rotation: 0,
    },
    appearance: { ...DEFAULT_FIELD_APPEARANCE },
    validation: detected.required
      ? [{ type: "required", message: "This field is required" }]
      : [],
    options: detected.options.map((opt) => ({
      id: generateOptionId(),
      label: opt.label,
      value: opt.value,
    })),
    tabIndex: 0,
    createdAt: now,
    updatedAt: now,
  }
}

// --- Field Type Checks ---
export function isInputField(type: FormFieldType): boolean {
  return [
    "text", "multilineText", "email", "phone", "number",
    "password", "url", "currency", "date", "time",
  ].includes(type)
}

export function isChoiceField(type: FormFieldType): boolean {
  return ["checkbox", "radio", "dropdown", "listBox"].includes(type)
}

export function isButtonField(type: FormFieldType): boolean {
  return ["button", "submitButton", "resetButton"].includes(type)
}

export function hasOptions(type: FormFieldType): boolean {
  return ["radio", "dropdown", "listBox"].includes(type)
}

// --- Tab Index Management ---
export function reassignTabIndices(
  fields: readonly FormField[]
): readonly FormField[] {
  const sorted = sortFieldsByPosition(fields)
  return sorted.map((field, index) => ({
    ...field,
    tabIndex: index + 1,
  }))
}
