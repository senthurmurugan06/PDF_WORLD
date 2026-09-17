// ============================================================
// Extract Pages - Type Definitions
// ============================================================

// --- Extraction Mode ---
export type ExtractionMode =
  | "selected"
  | "range"
  | "multipleRanges"
  | "odd"
  | "even"
  | "first"
  | "last"
  | "everyNth"
  | "byBookmarks"
  | "blankPages"

export interface ExtractionRange {
  readonly start: number
  readonly end: number
  readonly label: string
}

// --- Page State ---
export type ExtractionPageState = "active" | "extracted"

export interface ExtractionPageInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly thumbnail: string | null
  readonly rotation: number
  readonly isSelected: boolean
  readonly state: ExtractionPageState
  readonly isBlank: boolean
  readonly originalIndex: number
}

// --- Extraction Group ---
export interface ExtractionGroup {
  readonly id: string
  readonly name: string
  readonly pageIndices: readonly number[]
  readonly color: string
  readonly createdAt: number
}

// --- Document Info ---
export interface ExtractionPdfDocument {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly pages: readonly ExtractionPageInfo[]
  readonly selectedPages: readonly number[]
  readonly groups: readonly ExtractionGroup[]
  readonly bookmarks: readonly ExtractionBookmark[]
  readonly metadata: ExtractionDocumentMetadata
  readonly status: ExtractionPdfFileStatus
  readonly uploadedAt: number
  readonly error: string | null
  readonly password: string | null
}

export type ExtractionPdfFileStatus =
  | "pending"
  | "loading"
  | "loaded"
  | "processing"
  | "processed"
  | "error"

export interface ExtractionDocumentMetadata {
  readonly title: string | null
  readonly author: string | null
  readonly subject: string | null
  readonly keywords: readonly string[]
  readonly creationDate: Date | null
  readonly modificationDate: Date | null
}

export interface ExtractionBookmark {
  readonly title: string
  readonly pageIndex: number
  readonly level: number
}

// --- History ---
export interface ExtractionHistoryEntry {
  readonly id: string
  readonly type: "select" | "deselect" | "createGroup" | "deleteGroup" | "movePages" | "reorder"
  readonly timestamp: number
  readonly description: string
}

// --- Compression ---
export type ExtractionCompressionLevel = "none" | "medium" | "high" | "lossless"

export const EXTRACTION_COMPRESSION_OPTIONS: readonly {
  value: ExtractionCompressionLevel
  label: string
  description: string
}[] = [
  { value: "none", label: "No Compression", description: "Keep original quality" },
  { value: "medium", label: "Medium", description: "Balanced quality and size" },
  { value: "high", label: "High", description: "Smaller file, reduced quality" },
  { value: "lossless", label: "Lossless", description: "Compress without quality loss" },
]

// --- Naming ---
export type ExtractionNamingPattern = "original" | "sequential" | "custom" | "numbered" | "grouped"

export const EXTRACTION_NAMING_OPTIONS: readonly {
  value: ExtractionNamingPattern
  label: string
  description: string
}[] = [
  { value: "original", label: "Original Name", description: "Use original filename" },
  { value: "sequential", label: "Sequential", description: "extracted_1, extracted_2, ..." },
  { value: "numbered", label: "Numbered", description: "1.pdf, 2.pdf, ..." },
  { value: "custom", label: "Custom", description: "Custom prefix/suffix" },
  { value: "grouped", label: "By Group", description: "group_name.pdf" },
]

// --- Output Format ---
export type ExtractionOutputMode = "single" | "separatePerPage" | "separatePerRange" | "separatePerGroup"
export type ExtractionDownloadFormat = "pdf" | "zip"

// --- Settings ---
export interface ExtractionPagesSettings {
  readonly extractionMode: ExtractionMode
  readonly outputMode: ExtractionOutputMode
  readonly downloadFormat: ExtractionDownloadFormat
  readonly compression: ExtractionCompressionLevel
  readonly namingPattern: ExtractionNamingPattern
  readonly customPrefix: string
  readonly customSuffix: string
  readonly everyNth: number
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
  readonly preservePassword: boolean
  readonly removePassword: boolean
  readonly autoDetectBlanks: boolean
  readonly blankThreshold: number
}

export const DEFAULT_EXTRACTION_SETTINGS: ExtractionPagesSettings = {
  extractionMode: "selected",
  outputMode: "single",
  downloadFormat: "pdf",
  compression: "none",
  namingPattern: "original",
  customPrefix: "",
  customSuffix: "",
  everyNth: 2,
  preserveMetadata: true,
  preserveBookmarks: true,
  preservePassword: true,
  removePassword: false,
  autoDetectBlanks: false,
  blankThreshold: 10,
}

// --- Output File ---
export interface ExtractionOutputFile {
  readonly id: string
  readonly name: string
  readonly pageIndices: readonly number[]
  readonly groupId: string | null
  readonly estimatedSize: number
  readonly blob: Blob | null
  readonly url: string | null
}

// --- Conversion Result ---
export interface ExtractionConversionResult {
  readonly files: readonly ExtractionOutputFile[]
  readonly totalSize: number
  readonly totalPages: number
  readonly extractedCount: number
}

// --- Conversion Job ---
export type ExtractionJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled"

export interface ExtractionConversionJob {
  readonly id: string
  readonly documentId: string
  readonly documentName: string
  readonly status: ExtractionJobStatus
  readonly progress: number
  readonly message: string
  readonly result: ExtractionConversionResult | null
  readonly error: string | null
  readonly startedAt: number | null
  readonly completedAt: number | null
}

// --- Batch Progress ---
export interface ExtractionBatchProgress {
  readonly totalFiles: number
  readonly completedFiles: number
  readonly currentFileIndex: number
  readonly currentFileName: string
  readonly overallProgress: number
  readonly fileProgress: number
}

// --- Engine Document Data ---
export interface ExtractionEngineDocumentData {
  readonly pageCount: number
  readonly pageWidths: readonly number[]
  readonly pageHeights: readonly number[]
  readonly metadata: ExtractionDocumentMetadata
  readonly password: string | null
  readonly bookmarks: readonly ExtractionBookmark[]
}
