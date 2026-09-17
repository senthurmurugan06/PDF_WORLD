// ============================================================
// Compare PDF - Domain Types
// ============================================================

// --- Status Types ---

export type ComparePdfFileStatus =
  | "pending"
  | "loading"
  | "loaded"
  | "comparing"
  | "compared"
  | "error"

export type ComparePdfJobStatus =
  | "queued"
  | "comparing"
  | "generating-report"
  | "completed"
  | "failed"
  | "cancelled"

export type ComparisonMode =
  | "side-by-side"
  | "overlay"
  | "text"
  | "image"
  | "layout"
  | "annotation"

export type DifferenceCategory =
  | "text"
  | "image"
  | "layout"
  | "annotation"
  | "metadata"
  | "bookmark"
  | "page"
  | "table"

export type DifferenceSeverity = "added" | "removed" | "modified"

// --- Text Differences ---

export type TextChangeType =
  | "added"
  | "removed"
  | "modified"
  | "moved"
  | "font-change"
  | "formatting-change"
  | "spacing-change"
  | "case-change"

export interface TextDifference {
  readonly id: string
  readonly type: TextChangeType
  readonly pageNumber: number
  readonly originalText: string
  readonly revisedText: string
  readonly position: readonly number[]
  readonly confidence: number
}

// --- Image Differences ---

export type ImageChangeType =
  | "inserted"
  | "deleted"
  | "replaced"
  | "resized"
  | "color-changed"
  | "cropped"
  | "rotated"

export interface ImageDifference {
  readonly id: string
  readonly type: ImageChangeType
  readonly pageNumber: number
  readonly originalIndex: number
  readonly revisedIndex: number
  readonly similarity: number
}

// --- Layout Differences ---

export type LayoutChangeType =
  | "page-size"
  | "margin"
  | "column"
  | "alignment"
  | "header"
  | "footer"
  | "table"
  | "page-break"

export interface LayoutDifference {
  readonly id: string
  readonly type: LayoutChangeType
  readonly pageNumber: number
  readonly description: string
}

// --- Annotation Differences ---

export type AnnotationChangeType =
  | "highlight-added"
  | "highlight-removed"
  | "comment-added"
  | "comment-removed"
  | "comment-modified"
  | "shape-added"
  | "shape-removed"
  | "drawing-changed"
  | "signature-added"
  | "signature-removed"

export interface AnnotationDifference {
  readonly id: string
  readonly type: AnnotationChangeType
  readonly pageNumber: number
  readonly description: string
}

// --- Metadata Differences ---

export type MetadataChangeType = "added" | "removed" | "modified"

export interface MetadataDifference {
  readonly id: string
  readonly field: string
  readonly changeType: MetadataChangeType
  readonly originalValue: string
  readonly revisedValue: string
}

// --- Bookmark Differences ---

export type BookmarkChangeType = "added" | "removed" | "modified" | "moved"

export interface BookmarkDifference {
  readonly id: string
  readonly type: BookmarkChangeType
  readonly title: string
  readonly originalPage: number
  readonly revisedPage: number
  readonly level: number
}

// --- Page Differences ---

export type PageChangeType = "page-added" | "page-removed" | "page-reordered" | "page-size-changed"

export interface PageDifference {
  readonly id: string
  readonly type: PageChangeType
  readonly pageNumber: number
  readonly targetPageNumber?: number
  readonly description: string
}

// --- Table Differences ---

export type TableChangeType = "table-added" | "table-removed" | "table-modified" | "row-added" | "row-removed" | "cell-modified"

export interface TableDifference {
  readonly id: string
  readonly type: TableChangeType
  readonly pageNumber: number
  readonly tableIndex: number
  readonly description: string
}

// --- Unified Difference ---

export interface ComparisonDifference {
  readonly id: string
  readonly category: DifferenceCategory
  readonly severity: DifferenceSeverity
  readonly pageNumber: number
  readonly description: string
  readonly confidence: number
  readonly textDiff?: TextDifference
  readonly imageDiff?: ImageDifference
  readonly layoutDiff?: LayoutDifference
  readonly annotationDiff?: AnnotationDifference
  readonly metadataDiff?: MetadataDifference
  readonly bookmarkDiff?: BookmarkDifference
  readonly pageDiff?: PageDifference
  readonly tableDiff?: TableDifference
}

// --- Document Info ---

export interface ComparePdfDocumentInfo {
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly keywords: string
  readonly creator: string
  readonly producer: string
  readonly creationDate: string
  readonly modificationDate: string
  readonly pdfVersion: string
}

// --- Comparison Statistics ---

export interface ComparisonStatistics {
  readonly totalDifferences: number
  readonly addedItems: number
  readonly removedItems: number
  readonly modifiedItems: number
  readonly affectedPages: readonly number[]
  readonly similarityPercentage: number
  readonly textChanges: number
  readonly imageChanges: number
  readonly layoutChanges: number
  readonly annotationChanges: number
  readonly metadataChanges: number
  readonly bookmarkChanges: number
  readonly pageChanges: number
  readonly tableChanges: number
}

// --- File Info ---

export interface ComparePdfFileInfo {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly status: ComparePdfFileStatus
  readonly error: string | null
  readonly documentInfo: ComparePdfDocumentInfo | null
  readonly pageImages: readonly string[]
}

// --- Comparison Job ---

export interface ComparePdfJob {
  readonly id: string
  readonly originalFileId: string
  readonly revisedFileId: string
  readonly status: ComparePdfJobStatus
  readonly progress: number
  readonly message: string
  readonly error: string | null
  readonly result: ComparisonResult | null
}

// --- Comparison Result ---

export interface ComparisonResult {
  readonly differences: readonly ComparisonDifference[]
  readonly statistics: ComparisonStatistics
  readonly originalDocumentInfo: ComparePdfDocumentInfo
  readonly revisedDocumentInfo: ComparePdfDocumentInfo
  readonly createdAt: number
}

// --- Comparison Settings ---

export interface ComparisonSettings {
  readonly mode: ComparisonMode
  readonly enabledCategories: readonly DifferenceCategory[]
  readonly ignoreWhitespace: boolean
  readonly ignoreCase: boolean
  readonly ignorePunctuation: boolean
  readonly ignoreNumbers: boolean
  readonly textSensitivity: number
  readonly imageSensitivity: number
  readonly layoutSensitivity: number
  readonly showSimilarity: boolean
}

// --- Export Settings ---

export interface CompareExportSettings {
  readonly format: "pdf" | "html" | "markdown" | "json"
  readonly includeScreenshots: boolean
  readonly includeSummary: boolean
  readonly includeDetails: boolean
  readonly includeOriginal: boolean
  readonly includeRevised: boolean
  readonly pageSize: "letter" | "a4"
  readonly orientation: "portrait" | "landscape"
  readonly customFileName: string
}

// --- Store Types ---

export interface ComparePdfState {
  readonly originalFile: ComparePdfFileInfo | null
  readonly revisedFile: ComparePdfFileInfo | null
  readonly jobs: readonly ComparePdfJob[]
  readonly comparisonResult: ComparisonResult | null
  readonly settings: ComparisonSettings
  readonly exportSettings: CompareExportSettings
  readonly isProcessing: boolean
  readonly totalProgress: number
  readonly currentMessage: string
  readonly error: string | null
  readonly currentDifferenceIndex: number
  readonly activeFilters: readonly DifferenceCategory[]
  readonly comparisonMode: ComparisonMode
  readonly showOriginal: boolean
  readonly showRevised: boolean
  readonly showOverlay: boolean
  readonly showDifferences: boolean
}

export interface ComparePdfActions {
  setOriginalFile: (file: File) => Promise<void>
  setRevisedFile: (file: File) => Promise<void>
  removeOriginalFile: () => void
  removeRevisedFile: () => void
  clearFiles: () => void
  swapDocuments: () => void
  runComparison: () => Promise<void>
  cancelComparison: () => void
  retryComparison: () => Promise<void>
  downloadReport: () => void
  downloadComparisonPdf: () => void
  setComparisonMode: (mode: ComparisonMode) => void
  setActiveFilters: (filters: readonly DifferenceCategory[]) => void
  toggleFilter: (filter: DifferenceCategory) => void
  setSettings: (settings: Partial<ComparisonSettings>) => void
  setExportSettings: (settings: Partial<CompareExportSettings>) => void
  setCurrentDifferenceIndex: (index: number) => void
  nextDifference: () => void
  previousDifference: () => void
  jumpToDifference: (id: string) => void
  toggleShowOriginal: () => void
  toggleShowRevised: () => void
  toggleShowOverlay: () => void
  toggleShowDifferences: () => void
  reset: () => void
}

export type ComparePdfStore = ComparePdfState & { actions: ComparePdfActions }

// --- Default Constants ---

export const DEFAULT_COMPARISON_SETTINGS: ComparisonSettings = {
  mode: "side-by-side",
  enabledCategories: ["text", "image", "layout", "annotation", "metadata", "bookmark", "page"],
  ignoreWhitespace: true,
  ignoreCase: false,
  ignorePunctuation: false,
  ignoreNumbers: false,
  textSensitivity: 0.8,
  imageSensitivity: 0.9,
  layoutSensitivity: 0.7,
  showSimilarity: true,
}

export const DEFAULT_EXPORT_SETTINGS: CompareExportSettings = {
  format: "pdf",
  includeScreenshots: false,
  includeSummary: true,
  includeDetails: true,
  includeOriginal: true,
  includeRevised: true,
  pageSize: "letter",
  orientation: "portrait",
  customFileName: "",
}

export const DEFAULT_COMPARE_PDF_STATE: ComparePdfState = {
  originalFile: null,
  revisedFile: null,
  jobs: [],
  comparisonResult: null,
  settings: DEFAULT_COMPARISON_SETTINGS,
  exportSettings: DEFAULT_EXPORT_SETTINGS,
  isProcessing: false,
  totalProgress: 0,
  currentMessage: "",
  error: null,
  currentDifferenceIndex: 0,
  activeFilters: ["text", "image", "layout", "annotation", "metadata", "bookmark", "page"],
  comparisonMode: "side-by-side",
  showOriginal: true,
  showRevised: true,
  showOverlay: false,
  showDifferences: true,
}
