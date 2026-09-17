// ============================================================
// Organize PDF - Type Definitions
// ============================================================

// --- Page State ---
export type OrganizePageState = "active" | "removed"

export interface OrganizePageInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly thumbnail: string | null
  readonly rotation: number
  readonly originalIndex: number
  readonly state: OrganizePageState
  readonly isBlank: boolean
}

// --- Document Info ---
export type OrganizePdfFileStatus =
  | "pending"
  | "loading"
  | "loaded"
  | "processing"
  | "processed"
  | "error"

export interface OrganizeDocumentMetadata {
  readonly title: string | null
  readonly author: string | null
  readonly subject: string | null
  readonly keywords: readonly string[]
  readonly creationDate: Date | null
  readonly modificationDate: Date | null
}

export interface OrganizeBookmark {
  readonly title: string
  readonly pageIndex: number
  readonly level: number
}

export interface OrganizePdfDocument {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly pages: readonly OrganizePageInfo[]
  readonly bookmarks: readonly OrganizeBookmark[]
  readonly metadata: OrganizeDocumentMetadata
  readonly status: OrganizePdfFileStatus
  readonly uploadedAt: number
  readonly error: string | null
  readonly password: string | null
}

// --- History (Undo/Redo) ---
export type OrganizeHistoryActionType =
  | "delete"
  | "insert"
  | "move"
  | "rotate"
  | "duplicate"
  | "replace"
  | "merge"
  | "split"
  | "restore"
  | "reorder"

export interface OrganizeHistoryEntry {
  readonly id: string
  readonly type: OrganizeHistoryActionType
  readonly timestamp: number
  readonly description: string
  readonly documentId: string
  readonly affectedPageIndices: readonly number[]
  readonly previousPageOrder: readonly number[]
  readonly newPageOrder: readonly number[]
  readonly previousRotations: readonly number[]
  readonly newRotations: readonly number[]
}

// --- Trash Bin ---
export interface OrganizeTrashEntry {
  readonly pageIndex: number
  readonly documentId: string
  readonly removedAt: number
  readonly thumbnail: string | null
}

// --- Context Menu ---
export interface OrganizeContextMenuState {
  readonly isOpen: boolean
  readonly x: number
  readonly y: number
  readonly pageIndex: number
  readonly docId: string
}

// --- Selection ---
export type OrganizeSelectionMode = "single" | "multi"

// --- Compression ---
export type OrganizeCompressionLevel = "none" | "medium" | "high" | "lossless"

export const ORGANIZE_COMPRESSION_OPTIONS: readonly {
  value: OrganizeCompressionLevel
  label: string
  description: string
}[] = [
  { value: "none", label: "No Compression", description: "Keep original quality" },
  { value: "medium", label: "Medium", description: "Balanced quality and size" },
  { value: "high", label: "High", description: "Smaller file, reduced quality" },
  { value: "lossless", label: "Lossless", description: "Compress without quality loss" },
]

// --- Naming ---
export type OrganizeNamingPattern = "original" | "sequential" | "custom" | "numbered"

export const ORGANIZE_NAMING_OPTIONS: readonly {
  value: OrganizeNamingPattern
  label: string
  description: string
}[] = [
  { value: "original", label: "Original Name", description: "Use original filename" },
  { value: "sequential", label: "Sequential", description: "name_1, name_2, ..." },
  { value: "numbered", label: "Numbered", description: "1.pdf, 2.pdf, ..." },
  { value: "custom", label: "Custom", description: "Custom prefix/suffix" },
]

// --- Output Format ---
export type OrganizeOutputFormat = "individual" | "zip"

// --- Settings ---
export interface OrganizePdfSettings {
  readonly compression: OrganizeCompressionLevel
  readonly namingPattern: OrganizeNamingPattern
  readonly customPrefix: string
  readonly customSuffix: string
  readonly outputFormat: OrganizeOutputFormat
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
  readonly preservePassword: boolean
  readonly removePassword: boolean
}

export const DEFAULT_ORGANIZE_SETTINGS: OrganizePdfSettings = {
  compression: "none",
  namingPattern: "original",
  customPrefix: "",
  customSuffix: "",
  outputFormat: "individual",
  preserveMetadata: true,
  preserveBookmarks: true,
  preservePassword: true,
  removePassword: false,
}

// --- Output File ---
export interface OrganizeOutputFile {
  readonly id: string
  readonly name: string
  readonly pageIndices: readonly number[]
  readonly estimatedSize: number
  readonly blob: Blob | null
  readonly url: string | null
}

// --- Conversion Result ---
export interface OrganizeConversionResult {
  readonly files: readonly OrganizeOutputFile[]
  readonly totalSize: number
  readonly totalPages: number
  readonly documentCount: number
}

// --- Conversion Job ---
export type OrganizeJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled"

export interface OrganizeConversionJob {
  readonly id: string
  readonly documentId: string
  readonly documentName: string
  readonly status: OrganizeJobStatus
  readonly progress: number
  readonly message: string
  readonly result: OrganizeConversionResult | null
  readonly error: string | null
  readonly startedAt: number | null
  readonly completedAt: number | null
}

// --- Batch Progress ---
export interface OrganizeBatchProgress {
  readonly totalFiles: number
  readonly completedFiles: number
  readonly currentFileIndex: number
  readonly currentFileName: string
  readonly overallProgress: number
  readonly fileProgress: number
}

// --- Engine Document Data ---
export interface OrganizeEngineDocumentData {
  readonly pageCount: number
  readonly pageWidths: readonly number[]
  readonly pageHeights: readonly number[]
  readonly metadata: OrganizeDocumentMetadata
  readonly password: string | null
  readonly bookmarks: readonly OrganizeBookmark[]
}

// --- Document Statistics ---
export interface OrganizeDocumentStats {
  readonly originalPages: number
  readonly currentPages: number
  readonly deletedPages: number
  readonly insertedPages: number
  readonly duplicatedPages: number
  readonly estimatedOutputSize: number
}
