// ============================================================
// PDF Forms Workspace - Type Definitions
// ============================================================

// --- Field Types ---
export type FormFieldType =
  | "text"
  | "multilineText"
  | "checkbox"
  | "radio"
  | "dropdown"
  | "listBox"
  | "signature"
  | "date"
  | "email"
  | "phone"
  | "number"
  | "password"
  | "url"
  | "currency"
  | "time"
  | "fileUpload"
  | "image"
  | "button"
  | "submitButton"
  | "resetButton"

// --- Editor Modes ---
export type EditorMode = "fill" | "edit" | "create"

// --- Workspace View Modes ---
export type ViewMode = "edit" | "preview"

// --- Theme ---
export type ThemeMode = "light" | "dark"

// --- Alignment ---
export type AlignmentDirection =
  | "left"
  | "center"
  | "right"
  | "top"
  | "middle"
  | "bottom"

export type DistributionDirection = "horizontal" | "vertical"

export type LayerOrder = "forward" | "backward" | "front" | "back"

// --- Validation Rule Types ---
export type ValidationRuleType =
  | "required"
  | "minLength"
  | "maxLength"
  | "minNumber"
  | "maxNumber"
  | "pattern"
  | "email"
  | "phone"
  | "url"
  | "number"
  | "date"
  | "custom"

// --- Font Families ---
export const FORM_FONT_FAMILIES = [
  "Helvetica",
  "Arial",
  "Times New Roman",
  "Georgia",
  "Courier New",
  "Verdana",
  "Trebuchet MS",
  "Impact",
] as const

export type FormFontFamily = (typeof FORM_FONT_FAMILIES)[number]

// --- Field Option (for dropdown, listbox, radio) ---
export interface FieldOption {
  readonly id: string
  readonly label: string
  readonly value: string
}

// --- Validation Rule ---
export interface ValidationRule {
  readonly type: ValidationRuleType
  readonly value?: string | number
  readonly message: string
  readonly customRegex?: string
}

// --- Field Appearance ---
export interface FieldAppearance {
  readonly fontFamily: FormFontFamily
  readonly fontSize: number
  readonly fontWeight: "normal" | "bold"
  readonly fontStyle: "normal" | "italic"
  readonly textColor: string
  readonly backgroundColor: string
  readonly borderColor: string
  readonly borderWidth: number
  readonly cornerRadius: number
  readonly padding: number
  readonly opacity: number
  readonly alignment: "left" | "center" | "right"
}

// --- Field Position ---
export interface FieldPosition {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly rotation: number
}

// --- Form Field ---
export interface FormField {
  readonly id: string
  readonly type: FormFieldType
  readonly name: string
  readonly page: number
  readonly placeholder: string
  readonly tooltip: string
  readonly defaultValue: string
  readonly value: string
  readonly required: boolean
  readonly readOnly: boolean
  readonly hidden: boolean
  readonly disabled: boolean
  readonly position: FieldPosition
  readonly appearance: FieldAppearance
  readonly validation: readonly ValidationRule[]
  readonly options: readonly FieldOption[]
  readonly tabIndex: number
  readonly createdAt: number
  readonly updatedAt: number
}

// --- PDF Page Form Data ---
export interface PageFormData {
  readonly pageId: string
  readonly pageNumber: number
  readonly fields: readonly FormField[]
}

// --- PDF Document Form Data ---
export interface DocumentFormData {
  readonly documentId: string
  readonly fileName: string
  readonly pages: readonly PageFormData[]
  readonly totalFields: number
  readonly createdAt: number
  readonly updatedAt: number
}

// --- Auto-Detected Field (from PDF annotation parsing) ---
export interface DetectedFormField {
  readonly type: FormFieldType
  readonly name: string
  readonly page: number
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly defaultValue: string
  readonly options: readonly FieldOption[]
  readonly required: boolean
}

// --- Field Template ---
export interface FieldTemplate {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly category: string
  readonly icon: string
  readonly fields: readonly Omit<FormField, "id" | "createdAt" | "updatedAt">[]
}

// --- Form Template ---
export interface FormTemplate {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly category: string
  readonly icon: string
  readonly fields: readonly Omit<FormField, "id" | "createdAt" | "updatedAt">[]
}

// --- Clipboard Data ---
export interface FieldClipboardData {
  readonly fields: readonly FormField[]
  readonly operation: "copy" | "cut"
}

// --- Export Options ---
export type ExportMode = "interactive" | "flattened" | "readonly"

export interface ExportOptions {
  readonly mode: ExportMode
  readonly preserveFonts: boolean
  readonly preserveImages: boolean
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
  readonly quality: number
}

// --- Keyboard Shortcut ---
export interface KeyboardShortcut {
  readonly key: string
  readonly ctrl?: boolean
  readonly shift?: boolean
  readonly alt?: boolean
  readonly description: string
  readonly action: string
}

// --- Field Drag State ---
export interface FieldDragState {
  readonly isDragging: boolean
  readonly fieldId: string | null
  readonly startX: number
  readonly startY: number
  readonly offsetX: number
  readonly offsetY: number
}

// --- Field Resize State ---
export interface FieldResizeState {
  readonly isResizing: boolean
  readonly fieldId: string | null
  readonly handle: "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | null
  readonly startX: number
  readonly startY: number
  readonly startWidth: number
  readonly startHeight: number
}

// --- Page Dimensions ---
export interface PageDimensions {
  readonly width: number
  readonly height: number
  readonly rotation: number
}

// --- PDF Metadata ---
export interface PDFMetadata {
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly keywords: string[]
  readonly creator: string
  readonly producer: string
  readonly creationDate: Date | null
  readonly modificationDate: Date | null
}

// --- Workspace State ---
export interface WorkspaceState {
  readonly isLoading: boolean
  readonly isSaving: boolean
  readonly isExporting: boolean
  readonly error: string | null
  readonly fileName: string
  readonly file_size: number
}

// --- Default Appearance ---
export const DEFAULT_FIELD_APPEARANCE: FieldAppearance = {
  fontFamily: "Helvetica",
  fontSize: 12,
  fontWeight: "normal",
  fontStyle: "normal",
  textColor: "#000000",
  backgroundColor: "#ffffff",
  borderColor: "#000000",
  borderWidth: 1,
  cornerRadius: 2,
  padding: 4,
  opacity: 1,
  alignment: "left",
}

// --- Field Type Labels ---
export const FIELD_TYPE_LABELS: Record<FormFieldType, string> = {
  text: "Text Field",
  multilineText: "Multi-line Text",
  checkbox: "Checkbox",
  radio: "Radio Button",
  dropdown: "Dropdown",
  listBox: "List Box",
  signature: "Signature",
  date: "Date",
  email: "Email",
  phone: "Phone",
  number: "Number",
  password: "Password",
  url: "URL",
  currency: "Currency",
  time: "Time",
  fileUpload: "File Upload",
  image: "Image",
  button: "Button",
  submitButton: "Submit Button",
  resetButton: "Reset Button",
}

// --- Field Type Icons ---
export const FIELD_TYPE_ICONS: Record<FormFieldType, string> = {
  text: "Type",
  multilineText: "AlignLeft",
  checkbox: "CheckSquare",
  radio: "CircleDot",
  dropdown: "ChevronDown",
  listBox: "List",
  signature: "PenTool",
  date: "Calendar",
  email: "Mail",
  phone: "Phone",
  number: "Hash",
  password: "Lock",
  url: "Link",
  currency: "DollarSign",
  time: "Clock",
  fileUpload: "Upload",
  image: "Image",
  button: "Square",
  submitButton: "Send",
  resetButton: "RotateCcw",
}

// --- Field Input Types (for HTML input element) ---
export const FIELD_INPUT_TYPES: Partial<Record<FormFieldType, string>> = {
  text: "text",
  email: "email",
  phone: "tel",
  number: "number",
  password: "password",
  url: "url",
  date: "date",
  time: "time",
  currency: "number",
}

// --- Keyboard Shortcuts List ---
export const KEYBOARD_SHORTCUTS: readonly KeyboardShortcut[] = [
  { key: "s", ctrl: true, description: "Save", action: "save" },
  { key: "z", ctrl: true, description: "Undo", action: "undo" },
  { key: "z", ctrl: true, shift: true, description: "Redo", action: "redo" },
  { key: "y", ctrl: true, description: "Redo", action: "redo" },
  { key: "c", ctrl: true, description: "Copy", action: "copy" },
  { key: "v", ctrl: true, description: "Paste", action: "paste" },
  { key: "Delete", description: "Delete", action: "delete" },
  { key: "Backspace", description: "Delete", action: "delete" },
  { key: "ArrowUp", description: "Move Up", action: "moveUp" },
  { key: "ArrowDown", description: "Move Down", action: "moveDown" },
  { key: "ArrowLeft", description: "Move Left", action: "moveLeft" },
  { key: "ArrowRight", description: "Move Right", action: "moveRight" },
  { key: "ArrowUp", shift: true, description: "Move Up 10px", action: "moveUp10" },
  { key: "ArrowDown", shift: true, description: "Move Down 10px", action: "moveDown10" },
  { key: "ArrowLeft", shift: true, description: "Move Left 10px", action: "moveLeft10" },
  { key: "ArrowRight", shift: true, description: "Move Right 10px", action: "moveRight10" },
  { key: "Tab", description: "Next Field", action: "nextField" },
  { key: "Tab", shift: true, description: "Previous Field", action: "prevField" },
  { key: "Escape", description: "Deselect", action: "deselect" },
  { key: "a", ctrl: true, description: "Select All", action: "selectAll" },
  { key: "d", ctrl: true, description: "Duplicate", action: "duplicate" },
] as const

// --- Grid Settings ---
export interface GridSettings {
  readonly visible: boolean
  readonly size: number
  readonly snapToGrid: boolean
}

export const DEFAULT_GRID_SETTINGS: GridSettings = {
  visible: false,
  size: 20,
  snapToGrid: false,
}
