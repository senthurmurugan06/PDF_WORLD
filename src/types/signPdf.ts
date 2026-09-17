// ============================================================
// Sign PDF - Domain Types
// ============================================================

// --- Status Types ---

export type SignPdfFileStatus =
  | "pending"
  | "loading"
  | "loaded"
  | "signing"
  | "completed"
  | "error"

export type SignPdfJobStatus =
  | "queued"
  | "processing"
  | "exporting"
  | "completed"
  | "failed"
  | "cancelled"

export type SignatureTool =
  | "signature"
  | "initials"
  | "text"
  | "date"
  | "stamp"
  | "checkbox"
  | "name"
  | "company"
  | "title"
  | "email"
  | "freetext"

export type SignatureInputMode = "draw" | "type" | "upload"

export type StampType =
  | "approved"
  | "rejected"
  | "draft"
  | "confidential"
  | "paid"
  | "received"
  | "reviewed"
  | "custom"

// --- Signature Types ---

export interface SignatureStroke {
  readonly points: readonly { readonly x: number; readonly y: number; readonly pressure?: number }[]
  readonly color: string
  readonly width: number
}

export interface SavedSignature {
  readonly id: string
  readonly name: string
  readonly type: "signature" | "initials"
  readonly imageDataUrl: string
  readonly strokes: readonly SignatureStroke[]
  readonly createdAt: number
  readonly mode: SignatureInputMode
}

export interface SignatureAppearance {
  readonly color: string
  readonly opacity: number
  readonly scale: number
  readonly rotation: number
  readonly borderWidth: number
  readonly borderColor: string
  readonly shadowEnabled: boolean
  readonly transparentBackground: boolean
}

export const DEFAULT_SIGNATURE_APPEARANCE: SignatureAppearance = {
  color: "#000000",
  opacity: 1,
  scale: 1,
  rotation: 0,
  borderWidth: 0,
  borderColor: "#000000",
  shadowEnabled: false,
  transparentBackground: true,
}

// --- Field Types ---

export interface PlacedField {
  readonly id: string
  readonly type: SignatureTool
  readonly pageIndex: number
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly rotation: number
  readonly value: string
  readonly imageDataUrl?: string
  readonly appearance: SignatureAppearance
  readonly locked: boolean
  readonly signerName?: string
  readonly createdAt: number
  readonly stencil?: string
}

export interface FieldDefaults {
  readonly signature: { width: number; height: number }
  readonly initials: { width: number; height: number }
  readonly text: { width: number; height: number }
  readonly date: { width: number; height: number }
  readonly stamp: { width: number; height: number }
  readonly checkbox: { width: number; height: number }
  readonly name: { width: number; height: number }
  readonly company: { width: number; height: number }
  readonly title: { width: number; height: number }
  readonly email: { width: number; height: number }
  readonly freetext: { width: number; height: number }
}

export const DEFAULT_FIELD_DEFAULTS: FieldDefaults = {
  signature: { width: 200, height: 80 },
  initials: { width: 80, height: 40 },
  text: { width: 200, height: 30 },
  date: { width: 150, height: 30 },
  stamp: { width: 150, height: 60 },
  checkbox: { width: 24, height: 24 },
  name: { width: 200, height: 30 },
  company: { width: 200, height: 30 },
  title: { width: 200, height: 30 },
  email: { width: 200, height: 30 },
  freetext: { width: 250, height: 100 },
}

// --- Audit Trail Types ---

export interface AuditEntry {
  readonly id: string
  readonly timestamp: number
  readonly action: string
  readonly signerName: string
  readonly signatureId?: string
  readonly documentHash: string
  readonly metadata: Readonly<Record<string, string>>
}

export interface AuditTrail {
  readonly entries: readonly AuditEntry[]
  readonly documentHash: string
  readonly createdAt: number
}

// --- Export Types ---

export type ExportFormat = "signed-pdf" | "zip"

export interface SignExportSettings {
  readonly format: ExportFormat
  readonly flattenSignatures: boolean
  readonly keepEditableFields: boolean
  readonly lockAfterSigning: boolean
  readonly passwordProtect: boolean
  readonly outputPassword: string
  readonly customFileName: string
  readonly preserveMetadata: boolean
}

export const DEFAULT_SIGN_EXPORT_SETTINGS: SignExportSettings = {
  format: "signed-pdf",
  flattenSignatures: true,
  keepEditableFields: false,
  lockAfterSigning: false,
  passwordProtect: false,
  outputPassword: "",
  customFileName: "",
  preserveMetadata: true,
}

// --- Toolbar Types ---

export type SignToolbarTool =
  | "select"
  | "signature"
  | "initials"
  | "text"
  | "date"
  | "stamp"
  | "checkbox"
  | "name"
  | "company"
  | "title"
  | "email"
  | "freetext"

// --- Stamp Types ---

export interface StampConfig {
  readonly type: StampType
  readonly label: string
  readonly color: string
  readonly borderColor: string
}

export const STAMP_CONFIGS: readonly StampConfig[] = [
  { type: "approved", label: "APPROVED", color: "#22c55e", borderColor: "#16a34a" },
  { type: "rejected", label: "REJECTED", color: "#ef4444", borderColor: "#dc2626" },
  { type: "draft", label: "DRAFT", color: "#f59e0b", borderColor: "#d97706" },
  { type: "confidential", label: "CONFIDENTIAL", color: "#ef4444", borderColor: "#dc2626" },
  { type: "paid", label: "PAID", color: "#22c55e", borderColor: "#16a34a" },
  { type: "received", label: "RECEIVED", color: "#3b82f6", borderColor: "#2563eb" },
  { type: "reviewed", label: "REVIEWED", color: "#8b5cf6", borderColor: "#7c3aed" },
]

// --- File Info ---

export interface SignPdfFileInfo {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly status: SignPdfFileStatus
  readonly error: string | null
  readonly signedBlob: Blob | null
  readonly thumbnails: readonly string[]
  readonly currentPage: number
  readonly zoom: number
  readonly renderedPages: Map<number, HTMLCanvasElement>
}

// --- Conversion Job ---

export interface SignPdfJob {
  readonly id: string
  readonly fileId: string
  readonly fileName: string
  readonly status: SignPdfJobStatus
  readonly progress: number
  readonly message: string
  readonly error: string | null
  readonly result: SignPdfResult | null
}

export interface SignPdfResultFile {
  readonly id: string
  readonly name: string
  readonly blob: Blob | null
  readonly url: string | null
  readonly size: number
}

export interface SignPdfResult {
  readonly files: readonly SignPdfResultFile[]
  readonly totalSize: number
  readonly totalCount: number
}

// --- Store Types ---

export interface SignPdfState {
  readonly files: readonly SignPdfFileInfo[]
  readonly jobs: readonly SignPdfJob[]
  readonly selectedFileId: string | null
  readonly activeTool: SignToolbarTool
  readonly placedFields: readonly PlacedField[]
  readonly selectedFieldId: string | null
  readonly savedSignatures: readonly SavedSignature[]
  readonly auditTrail: AuditTrail
  readonly exportSettings: SignExportSettings
  readonly isProcessing: boolean
  readonly totalProgress: number
  readonly currentMessage: string
  readonly error: string | null
  readonly showLeftSidebar: boolean
  readonly showRightSidebar: boolean
  readonly undoStack: readonly (readonly PlacedField[])[]
  readonly redoStack: readonly (readonly PlacedField[])[]
  readonly clipboard: readonly PlacedField[]
  readonly signatureAppearance: SignatureAppearance
  readonly currentSignerName: string
}

export interface SignPdfActions {
  addFile: (file: File) => Promise<void>
  removeFile: (id: string) => void
  clearFiles: () => void
  selectFile: (fileId: string | null) => void
  setActiveTool: (tool: SignToolbarTool) => void

  placeField: (field: Omit<PlacedField, "id" | "createdAt">) => void
  updateField: (fieldId: string, updates: Partial<Omit<PlacedField, "id">>) => void
  moveField: (fieldId: string, x: number, y: number, pageIndex: number) => void
  resizeField: (fieldId: string, width: number, height: number) => void
  rotateField: (fieldId: string, rotation: number) => void
  deleteField: (fieldId: string) => void
  duplicateField: (fieldId: string) => void
  selectField: (fieldId: string | null) => void
  lockField: (fieldId: string, locked: boolean) => void
  moveFieldToPage: (fieldId: string, pageIndex: number) => void
  alignField: (fieldId: string, alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => void
  clearAllFields: () => void

  saveSignature: (signature: Omit<SavedSignature, "id" | "createdAt">) => void
  deleteSignature: (id: string) => void
  setSignatureAppearance: (appearance: Partial<SignatureAppearance>) => void
  setCurrentSignerName: (name: string) => void

  pushUndo: () => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean

  setExportSettings: (settings: Partial<SignExportSettings>) => void
  signAll: () => Promise<void>
  signFile: (fileId: string) => Promise<void>
  retryFile: (fileId: string) => Promise<void>
  cancelAll: () => void
  downloadFile: (fileId: string) => void
  downloadAll: () => void

  toggleLeftSidebar: () => void
  toggleRightSidebar: () => void

  setPdfDocument: (fileId: string, doc: unknown) => void
  setCurrentPage: (fileId: string, page: number) => void
  setZoom: (fileId: string, zoom: number) => void
  setRenderedPage: (fileId: string, pageNum: number, canvas: HTMLCanvasElement) => void

  addAuditEntry: (action: string, signatureId?: string) => void
  reset: () => void
}

export type SignPdfStore = SignPdfState & { actions: SignPdfActions }

// --- Default State ---

export const DEFAULT_SIGN_PDF_STATE: SignPdfState = {
  files: [],
  jobs: [],
  selectedFileId: null,
  activeTool: "select",
  placedFields: [],
  selectedFieldId: null,
  savedSignatures: [],
  auditTrail: { entries: [], documentHash: "", createdAt: Date.now() },
  exportSettings: DEFAULT_SIGN_EXPORT_SETTINGS,
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  showLeftSidebar: true,
  showRightSidebar: true,
  undoStack: [],
  redoStack: [],
  clipboard: [],
  signatureAppearance: DEFAULT_SIGNATURE_APPEARANCE,
  currentSignerName: "",
}
