// ============================================================
// Split PDF - Type Definitions
// ============================================================

// --- Split Modes ---
export type SplitMode =
  | "custom"
  | "byRange"
  | "byGroups"
  | "everyNPages"
  | "equalParts"
  | "extractSelected"
  | "byBookmarks"
  | "byBlankPages"
  | "oddPages"
  | "evenPages"
  | "firstPage"
  | "lastPage"

export interface SplitModeInfo {
  readonly value: SplitMode
  readonly label: string
  readonly description: string
  readonly icon: string
}

export const SPLIT_MODES: readonly SplitModeInfo[] = [
  { value: "byRange", label: "Split by Page Range", description: "Split PDF into custom page ranges", icon: "range" },
  { value: "everyNPages", label: "Split Every N Pages", description: "Split PDF every N pages", icon: "interval" },
  { value: "equalParts", label: "Split into Equal Parts", description: "Split PDF into equal number of parts", icon: "equal" },
  { value: "extractSelected", label: "Extract Selected Pages", description: "Extract specific pages from PDF", icon: "extract" },
  { value: "byBookmarks", label: "Split by Bookmarks", description: "Split PDF at bookmark locations", icon: "bookmark" },
  { value: "byBlankPages", label: "Split by Blank Pages", description: "Split PDF at blank page separators", icon: "blank" },
  { value: "oddPages", label: "Split Odd Pages", description: "Extract only odd-numbered pages", icon: "odd" },
  { value: "evenPages", label: "Split Even Pages", description: "Extract only even-numbered pages", icon: "even" },
  { value: "firstPage", label: "Split First Page", description: "Extract the first page only", icon: "first" },
  { value: "lastPage", label: "Split Last Page", description: "Extract the last page only", icon: "last" },
]

// --- Page Selection ---
export type PageSelectionMode = "all" | "current" | "first" | "last" | "odd" | "even" | "custom"

// --- Compression ---
export type CompressionLevel = "none" | "medium" | "high" | "lossless"

export const COMPRESSION_OPTIONS: readonly { value: CompressionLevel; label: string; description: string }[] = [
  { value: "none", label: "No Compression", description: "Keep original quality" },
  { value: "medium", label: "Medium Compression", description: "Balanced quality and file size" },
  { value: "high", label: "High Compression", description: "Smaller file size, reduced quality" },
  { value: "lossless", label: "Lossless", description: "Compress without quality loss" },
]

// --- Output Naming ---
export type NamingPattern = "original" | "sequential" | "numbered" | "custom" | "pages"

export const NAMING_PATTERNS: readonly { value: NamingPattern; label: string; description: string }[] = [
  { value: "original", label: "Original Name", description: "Use original filename" },
  { value: "sequential", label: "Sequential", description: "filename_1, filename_2, ..." },
  { value: "numbered", label: "Numbered", description: "1.pdf, 2.pdf, 3.pdf, ..." },
  { value: "custom", label: "Custom Pattern", description: "Use custom prefix/suffix" },
  { value: "pages", label: "Page Range", description: "filename_pages_1-5" },
]

// --- Bookmark ---
export interface Bookmark {
  readonly title: string
  readonly pageIndex: number
  readonly level: number
  readonly children: readonly Bookmark[]
}

// --- Page Info ---
export interface PageInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly thumbnail: string | null
  readonly rotation: number
  readonly isSelected: boolean
  readonly groupId: string | null
}

// --- Split Group ---
export interface SplitGroup {
  readonly id: string
  readonly name: string
  readonly pageIndices: readonly number[]
  readonly color: string
}

// --- Split Range ---
export interface SplitRange {
  readonly start: number
  readonly end: number
  readonly label: string
}

// --- Output File ---
export interface OutputFile {
  readonly id: string
  readonly name: string
  readonly pageIndices: readonly number[]
  readonly groupId: string | null
  readonly estimatedSize: number
  readonly blob: Blob | null
  readonly url: string | null
}

// --- Conversion Settings ---
export interface SplitSettings {
  readonly splitMode: SplitMode
  readonly splitRanges: readonly SplitRange[]
  readonly everyNPages: number
  readonly equalParts: number
  readonly pageSelection: PageSelectionMode
  readonly customPageRange: string
  readonly compression: CompressionLevel
  readonly namingPattern: NamingPattern
  readonly customPrefix: string
  readonly customSuffix: string
  readonly outputFormat: "individual" | "zip"
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
  readonly preservePassword: boolean
  readonly removePassword: boolean
}

export const DEFAULT_SPLIT_SETTINGS: SplitSettings = {
  splitMode: "custom",
  splitRanges: [],
  everyNPages: 1,
  equalParts: 2,
  pageSelection: "all",
  customPageRange: "",
  compression: "none",
  namingPattern: "sequential",
  customPrefix: "",
  customSuffix: "",
  outputFormat: "individual",
  preserveMetadata: true,
  preserveBookmarks: true,
  preservePassword: true,
  removePassword: false,
}

// --- PDF File Status ---
export type PdfFileStatus = "pending" | "loading" | "loaded" | "processing" | "processed" | "error"

// --- PDF File Info ---
export interface PdfFileInfo {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly pages: readonly PageInfo[]
  readonly selectedPages: readonly number[]
  readonly groups: readonly SplitGroup[]
  readonly bookmarks: readonly Bookmark[]
  readonly status: PdfFileStatus
  readonly uploadedAt: number
  readonly error: string | null
  readonly password: string | null
}

// --- Conversion Job Status ---
export type ConversionJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled"

// --- Conversion Job ---
export interface ConversionJob {
  readonly id: string
  readonly fileId: string
  readonly fileName: string
  readonly status: ConversionJobStatus
  readonly progress: number
  readonly message: string
  readonly result: ConversionResult | null
  readonly error: string | null
  readonly startedAt: number | null
  readonly completedAt: number | null
}

// --- Conversion Result ---
export interface ConversionResult {
  readonly files: readonly OutputFile[]
  readonly totalSize: number
  readonly totalPages: number
  readonly groupCount: number
}

// --- Batch Progress ---
export interface BatchProgress {
  readonly totalFiles: number
  readonly completedFiles: number
  readonly currentFileIndex: number
  readonly currentFileName: string
  readonly overallProgress: number
  readonly fileProgress: number
}

// --- Engine Document Data ---
export interface EngineDocumentData {
  readonly pageCount: number
  readonly pageWidths: readonly number[]
  readonly pageHeights: readonly number[]
  readonly metadata: EngineMetadata
  readonly password: string | null
  readonly bookmarks: readonly Bookmark[]
}

export interface EngineMetadata {
  readonly title: string | null
  readonly author: string | null
  readonly subject: string | null
  readonly keywords: readonly string[]
  readonly creationDate: Date | null
  readonly modificationDate: Date | null
}
