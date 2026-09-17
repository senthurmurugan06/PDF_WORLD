// ============================================================
// Remove Pages - Type Definitions
// ============================================================

// --- Page Selection ---
export type PageSelectionMode =
  | "manual"
  | "all"
  | "odd"
  | "even"
  | "first"
  | "last"
  | "range"
  | "everyN"
  | "everyNth"
  | "blank"
  | "invert"

export interface PageRange {
  readonly start: number
  readonly end: number
}

// --- Page State ---
export type PageState = "active" | "removed" | "restored"

export interface RemovePageInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly thumbnail: string | null
  readonly rotation: number
  readonly isSelected: boolean
  readonly state: PageState
  readonly isBlank: boolean
  readonly originalIndex: number
}

// --- Document Info ---
export interface RemovePdfDocument {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly pages: readonly RemovePageInfo[]
  readonly selectedPages: readonly number[]
  readonly removedPages: readonly number[]
  readonly bookmarks: readonly RemoveBookmark[]
  readonly metadata: RemoveDocumentMetadata
  readonly status: RemovePdfFileStatus
  readonly uploadedAt: number
  readonly error: string | null
  readonly password: string | null
}

export type RemovePdfFileStatus =
  | "pending"
  | "loading"
  | "loaded"
  | "processing"
  | "processed"
  | "error"

export interface RemoveDocumentMetadata {
  readonly title: string | null
  readonly author: string | null
  readonly subject: string | null
  readonly keywords: readonly string[]
  readonly creationDate: Date | null
  readonly modificationDate: Date | null
}

export interface RemoveBookmark {
  readonly title: string
  readonly pageIndex: number
  readonly level: number
}

// --- History (Undo/Redo) ---
export interface HistoryEntry {
  readonly id: string
  readonly type: "remove" | "restore" | "rotate" | "reorder" | "duplicate"
  readonly timestamp: number
  readonly description: string
  readonly affectedPages: readonly number[]
  readonly previousStates: readonly PageState[]
  readonly newStates: readonly PageState[]
}

// --- Trash Bin ---
export interface TrashEntry {
  readonly pageIndex: number
  readonly documentId: string
  readonly removedAt: number
  readonly thumbnail: string | null
}

// --- Compression ---
export type RemoveCompressionLevel = "none" | "medium" | "high" | "lossless"

export const REMOVE_COMPRESSION_OPTIONS: readonly {
  value: RemoveCompressionLevel
  label: string
  description: string
}[] = [
  { value: "none", label: "No Compression", description: "Keep original quality" },
  { value: "medium", label: "Medium", description: "Balanced quality and size" },
  { value: "high", label: "High", description: "Smaller file, reduced quality" },
  { value: "lossless", label: "Lossless", description: "Compress without quality loss" },
]

// --- Naming ---
export type RemoveNamingPattern = "original" | "sequential" | "custom" | "numbered"

export const REMOVE_NAMING_OPTIONS: readonly {
  value: RemoveNamingPattern
  label: string
  description: string
}[] = [
  { value: "original", label: "Original Name", description: "Use original filename" },
  { value: "sequential", label: "Sequential", description: "name_1, name_2, ..." },
  { value: "numbered", label: "Numbered", description: "1.pdf, 2.pdf, ..." },
  { value: "custom", label: "Custom", description: "Custom prefix/suffix" },
]

// --- Output Format ---
export type RemoveOutputFormat = "individual" | "zip"

// --- Settings ---
export interface RemovePagesSettings {
  readonly compression: RemoveCompressionLevel
  readonly namingPattern: RemoveNamingPattern
  readonly customPrefix: string
  readonly customSuffix: string
  readonly outputFormat: RemoveOutputFormat
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
  readonly preservePassword: boolean
  readonly removePassword: boolean
  readonly autoDetectBlanks: boolean
  readonly blankThreshold: number
}

export const DEFAULT_REMOVE_PAGES_SETTINGS: RemovePagesSettings = {
  compression: "none",
  namingPattern: "original",
  customPrefix: "",
  customSuffix: "",
  outputFormat: "individual",
  preserveMetadata: true,
  preserveBookmarks: true,
  preservePassword: true,
  removePassword: false,
  autoDetectBlanks: false,
  blankThreshold: 10,
}

// --- Output File ---
export interface RemoveOutputFile {
  readonly id: string
  readonly name: string
  readonly pageIndices: readonly number[]
  readonly estimatedSize: number
  readonly blob: Blob | null
  readonly url: string | null
}

// --- Conversion Result ---
export interface RemoveConversionResult {
  readonly files: readonly RemoveOutputFile[]
  readonly totalSize: number
  readonly totalPages: number
  readonly removedCount: number
}

// --- Conversion Job ---
export type RemoveJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled"

export interface RemoveConversionJob {
  readonly id: string
  readonly documentId: string
  readonly documentName: string
  readonly status: RemoveJobStatus
  readonly progress: number
  readonly message: string
  readonly result: RemoveConversionResult | null
  readonly error: string | null
  readonly startedAt: number | null
  readonly completedAt: number | null
}

// --- Batch Progress ---
export interface RemoveBatchProgress {
  readonly totalFiles: number
  readonly completedFiles: number
  readonly currentFileIndex: number
  readonly currentFileName: string
  readonly overallProgress: number
  readonly fileProgress: number
}

// --- Engine Document Data ---
export interface RemoveEngineDocumentData {
  readonly pageCount: number
  readonly pageWidths: readonly number[]
  readonly pageHeights: readonly number[]
  readonly metadata: RemoveDocumentMetadata
  readonly password: string | null
  readonly bookmarks: readonly RemoveBookmark[]
}
