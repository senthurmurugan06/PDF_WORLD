// ============================================================
// Unlock PDF - Domain Types
// ============================================================

// --- Status Types ---

export type PdfFileStatus =
  | "pending"
  | "analyzing"
  | "analyzed"
  | "awaitingPassword"
  | "validating"
  | "unlocked"
  | "unlocking"
  | "exporting"
  | "completed"
  | "error"

export type JobStatus =
  | "queued"
  | "analyzing"
  | "awaitingPassword"
  | "unlocking"
  | "exporting"
  | "completed"
  | "failed"
  | "cancelled"

export type SecurityLevel = "none" | "password" | "permission" | "encrypted"

export type EncryptionAlgorithm =
  | "none"
  | "RC4-40"
  | "RC4-128"
  | "AES-128"
  | "AES-256"
  | "AES-256-CBC"
  | "unknown"

export type EncryptionStrength =
  | "none"
  | "weak"
  | "medium"
  | "strong"
  | "very-strong"

export type DigitalSignatureStatus =
  | "unsigned"
  | "signed"
  | "certified"
  | "valid"
  | "invalid"
  | "expired"
  | "unknown"

// --- Permission Types ---

export interface PermissionFlags {
  readonly printing: boolean
  readonly highQualityPrinting: boolean
  readonly editing: boolean
  readonly copying: boolean
  readonly extracting: boolean
  readonly annotations: boolean
  readonly formFilling: boolean
  readonly accessibility: boolean
  readonly documentAssembly: boolean
}

export const DEFAULT_PERMISSIONS: PermissionFlags = {
  printing: true,
  highQualityPrinting: true,
  editing: true,
  copying: true,
  extracting: true,
  annotations: true,
  formFilling: true,
  accessibility: true,
  documentAssembly: true,
}

export const RESTRICTED_PERMISSIONS: PermissionFlags = {
  printing: false,
  highQualityPrinting: false,
  editing: false,
  copying: false,
  extracting: false,
  annotations: false,
  formFilling: false,
  accessibility: false,
  documentAssembly: false,
}

// --- Permission Labels ---

export const PERMISSION_LABELS: Record<keyof PermissionFlags, string> = {
  printing: "Printing",
  highQualityPrinting: "High Quality Printing",
  editing: "Editing",
  copying: "Copy Text",
  extracting: "Extract Pages",
  annotations: "Annotations",
  formFilling: "Form Filling",
  accessibility: "Accessibility",
  documentAssembly: "Document Assembly",
}

// --- Security Info ---

export interface SecurityInfo {
  readonly hasUserPassword: boolean
  readonly hasOwnerPassword: boolean
  readonly userPasswordLength: number
  readonly ownerPasswordLength: number
  readonly algorithm: EncryptionAlgorithm
  readonly strength: EncryptionStrength
  readonly pdfVersion: string
  readonly signatureStatus: DigitalSignatureStatus
  readonly signatureInfo: SignatureInfo | null
  readonly permissionFlags: PermissionFlags
  readonly securityHandler: string
  readonly isFormAcrobat: boolean
}

export interface SignatureInfo {
  readonly signer: string
  readonly reason: string
  readonly location: string
  readonly date: string
  readonly contactInfo: string
  readonly certificateValid: boolean
  readonly signatureValid: boolean
}

// --- Export Settings ---

export type ExportFormat = "pdf" | "pdfa" | "zip"

export interface ExportSettings {
  readonly format: ExportFormat
  readonly prefix: string
  readonly suffix: string
  readonly customName: string
  readonly sequentialNaming: boolean
  readonly startIndex: number
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
  readonly preserveSignatures: boolean
}

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  format: "pdf",
  prefix: "",
  suffix: "_unlocked",
  customName: "",
  sequentialNaming: false,
  startIndex: 1,
  preserveMetadata: true,
  preserveBookmarks: true,
  preserveSignatures: false,
}

// --- File Info ---

export interface PdfFileInfo {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly status: PdfFileStatus
  readonly error: string | null
  readonly password: string | null
  readonly securityInfo: SecurityInfo | null
  readonly isUnlocked: boolean
  readonly unlockedBlob: Blob | null
  readonly thumbnails: readonly string[]
  readonly currentPage: number
  readonly zoom: number
}

// --- Conversion Job ---

export interface ConversionJob {
  readonly id: string
  readonly fileId: string
  readonly fileName: string
  readonly status: JobStatus
  readonly progress: number
  readonly message: string
  readonly error: string | null
  readonly result: ConversionResult | null
}

// --- Conversion Result ---

export interface ConversionResult {
  readonly files: readonly OutputFile[]
  readonly totalSize: number
  readonly totalCount: number
}

export interface OutputFile {
  readonly id: string
  readonly name: string
  readonly blob: Blob | null
  readonly url: string | null
  readonly size: number
}

// --- Store Types ---

export interface UnlockPdfState {
  readonly files: readonly PdfFileInfo[]
  readonly jobs: readonly ConversionJob[]
  readonly settings: ExportSettings
  readonly isProcessing: boolean
  readonly totalProgress: number
  readonly currentMessage: string
  readonly error: string | null
  readonly selectedFileId: string | null
  readonly previewFileId: string | null
  readonly passwordPromptFileId: string | null
  readonly sessionPasswords: Record<string, string>
}

export interface UnlockPdfActions {
  addFile: (file: File, password?: string) => Promise<void>
  removeFile: (id: string) => void
  clearFiles: () => void
  setFilePassword: (fileId: string, password: string) => void
  validatePassword: (fileId: string) => Promise<boolean>
  unlockFile: (fileId: string) => Promise<void>
  unlockAll: () => Promise<void>
  cancelUnlock: (fileId: string) => void
  cancelAll: () => void
  retryFile: (fileId: string) => Promise<void>
  downloadFile: (fileId: string) => void
  downloadAll: () => void
  updateSettings: (settings: Partial<ExportSettings>) => void
  selectFile: (fileId: string | null) => void
  setPreviewFile: (fileId: string | null) => void
  setPasswordPromptFile: (fileId: string | null) => void
  setCurrentPage: (fileId: string, page: number) => void
  setZoom: (fileId: string, zoom: number) => void
  reset: () => void
}

export type UnlockPdfStore = UnlockPdfState & { actions: UnlockPdfActions }

// --- Default State ---

export const DEFAULT_UNLOCK_STATE: UnlockPdfState = {
  files: [],
  jobs: [],
  settings: { ...DEFAULT_EXPORT_SETTINGS },
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  selectedFileId: null,
  previewFileId: null,
  passwordPromptFileId: null,
  sessionPasswords: {},
}
