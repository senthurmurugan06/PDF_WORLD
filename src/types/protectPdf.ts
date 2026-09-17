// ============================================================
// Protect PDF - Domain Types
// ============================================================

// --- Status Types ---

export type PdfFileStatus =
  | "pending"
  | "analyzing"
  | "analyzed"
  | "awaitingPassword"
  | "configuring"
  | "encrypting"
  | "exporting"
  | "completed"
  | "error"
  | "configuring"
  | "encrypting"
  | "exporting"
  | "completed"
  | "error"

export type JobStatus =
  | "queued"
  | "configuring"
  | "encrypting"
  | "exporting"
  | "completed"
  | "failed"
  | "cancelled"

// --- Password Types ---

export type PasswordStrength = "none" | "weak" | "fair" | "good" | "strong" | "very-strong"

export interface PasswordConfig {
  readonly userPassword: string
  readonly ownerPassword: string
  readonly confirmUserPassword: string
  readonly confirmOwnerPassword: string
  readonly showUserPassword: boolean
  readonly showOwnerPassword: boolean
  readonly userPasswordStrength: PasswordStrength
  readonly ownerPasswordStrength: PasswordStrength
  readonly userPasswordEntropy: number
  readonly ownerPasswordEntropy: number
}

export const DEFAULT_PASSWORD_CONFIG: PasswordConfig = {
  userPassword: "",
  ownerPassword: "",
  confirmUserPassword: "",
  confirmOwnerPassword: "",
  showUserPassword: false,
  showOwnerPassword: false,
  userPasswordStrength: "none",
  ownerPasswordStrength: "none",
  userPasswordEntropy: 0,
  ownerPasswordEntropy: 0,
}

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

export const PERMISSION_LABELS: Record<keyof PermissionFlags, string> = {
  printing: "Printing",
  highQualityPrinting: "High Quality Printing",
  editing: "Edit Document",
  copying: "Copy Text",
  extracting: "Page Extraction",
  annotations: "Commenting",
  formFilling: "Form Filling",
  accessibility: "Accessibility",
  documentAssembly: "Document Assembly",
}

export type PermissionPreset =
  | "read-only"
  | "view-only"
  | "print-only"
  | "custom"

export interface PermissionPresetConfig {
  readonly label: string
  readonly description: string
  readonly permissions: PermissionFlags
}

export const PERMISSION_PRESETS: Record<PermissionPreset, PermissionPresetConfig> = {
  "read-only": {
    label: "Read Only",
    description: "No printing, editing, or copying allowed",
    permissions: {
      printing: false,
      highQualityPrinting: false,
      editing: false,
      copying: false,
      extracting: false,
      annotations: false,
      formFilling: false,
      accessibility: true,
      documentAssembly: false,
    },
  },
  "view-only": {
    label: "View Only",
    description: "Can view but not interact with the document",
    permissions: {
      printing: false,
      highQualityPrinting: false,
      editing: false,
      copying: false,
      extracting: false,
      annotations: false,
      formFilling: false,
      accessibility: true,
      documentAssembly: false,
    },
  },
  "print-only": {
    label: "Print Only",
    description: "Can print but not edit or copy",
    permissions: {
      printing: true,
      highQualityPrinting: true,
      editing: false,
      copying: false,
      extracting: false,
      annotations: false,
      formFilling: false,
      accessibility: true,
      documentAssembly: false,
    },
  },
  custom: {
    label: "Custom Permissions",
    description: "Configure each permission individually",
    permissions: DEFAULT_PERMISSIONS,
  },
}

// --- Encryption Types ---

export type EncryptionAlgorithm = "aes-128" | "aes-256"

export interface EncryptionConfig {
  readonly algorithm: EncryptionAlgorithm
  readonly compatibilityMode: boolean
}

export const DEFAULT_ENCRYPTION_CONFIG: EncryptionConfig = {
  algorithm: "aes-256",
  compatibilityMode: false,
}

export const ENCRYPTION_ALGORITHMS: {
  readonly value: EncryptionAlgorithm
  readonly label: string
  readonly description: string
  readonly strength: string
}[] = [
  {
    value: "aes-128",
    label: "AES-128",
    description: "Compatible with Acrobat 6+ and Reader 6+",
    strength: "Strong",
  },
  {
    value: "aes-256",
    label: "AES-256",
    description: "Compatible with Acrobat 9+ and Reader 9+",
    strength: "Very Strong",
  },
]

// --- Export Settings ---

export type ExportFormat = "pdf" | "zip"

export interface ExportSettings {
  readonly format: ExportFormat
  readonly prefix: string
  readonly suffix: string
  readonly customName: string
  readonly sequentialNaming: boolean
  readonly startIndex: number
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
}

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  format: "pdf",
  prefix: "",
  suffix: "_protected",
  customName: "",
  sequentialNaming: false,
  startIndex: 1,
  preserveMetadata: true,
  preserveBookmarks: true,
}

// --- Protection Settings (combined) ---

export interface ProtectionSettings {
  readonly password: PasswordConfig
  readonly permissions: PermissionFlags
  readonly permissionPreset: PermissionPreset
  readonly encryption: EncryptionConfig
  readonly export: ExportSettings
}

export const DEFAULT_PROTECTION_SETTINGS: ProtectionSettings = {
  password: { ...DEFAULT_PASSWORD_CONFIG },
  permissions: { ...DEFAULT_PERMISSIONS },
  permissionPreset: "custom",
  encryption: { ...DEFAULT_ENCRYPTION_CONFIG },
  export: { ...DEFAULT_EXPORT_SETTINGS },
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
  readonly protectedBlob: Blob | null
  readonly thumbnails: readonly string[]
  readonly currentPage: number
  readonly zoom: number
  readonly sourcePassword: string | null
  readonly hasExistingProtection: boolean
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

export interface ProtectPdfState {
  readonly files: readonly PdfFileInfo[]
  readonly jobs: readonly ConversionJob[]
  readonly settings: ProtectionSettings
  readonly isProcessing: boolean
  readonly totalProgress: number
  readonly currentMessage: string
  readonly error: string | null
  readonly selectedFileId: string | null
  readonly previewFileId: string | null
  readonly sourcePasswordPromptFileId: string | null
}

export interface ProtectPdfActions {
  addFile: (file: File) => Promise<void>
  removeFile: (id: string) => void
  clearFiles: () => void
  setSourcePassword: (fileId: string, password: string) => void
  clearSourcePasswordPrompt: () => void
  analyzeFileWithPassword: (fileId: string, password: string) => Promise<void>
  setUserPassword: (password: string) => void
  setConfirmUserPassword: (password: string) => void
  setOwnerPassword: (password: string) => void
  setConfirmOwnerPassword: (password: string) => void
  toggleUserPasswordVisibility: () => void
  toggleOwnerPasswordVisibility: () => void
  setPermissionPreset: (preset: PermissionPreset) => void
  togglePermission: (permission: keyof PermissionFlags) => void
  setAllPermissions: (enabled: boolean) => void
  setEncryptionAlgorithm: (algorithm: EncryptionAlgorithm) => void
  setCompatibilityMode: (enabled: boolean) => void
  protectFile: (fileId: string) => Promise<void>
  protectAll: () => Promise<void>
  cancelProtect: (fileId: string) => void
  cancelAll: () => void
  retryFile: (fileId: string) => Promise<void>
  downloadFile: (fileId: string) => void
  downloadAll: () => void
  updateExportSettings: (settings: Partial<ExportSettings>) => void
  selectFile: (fileId: string | null) => void
  setPreviewFile: (fileId: string | null) => void
  setCurrentPage: (fileId: string, page: number) => void
  setZoom: (fileId: string, zoom: number) => void
  reset: () => void
}

export type ProtectPdfStore = ProtectPdfState & { actions: ProtectPdfActions }

// --- Default State ---

export const DEFAULT_PROTECT_STATE: ProtectPdfState = {
  files: [],
  jobs: [],
  settings: { ...DEFAULT_PROTECTION_SETTINGS },
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  selectedFileId: null,
  previewFileId: null,
  sourcePasswordPromptFileId: null,
}
