// ============================================================
// PDF to Excel - Type Definitions
// ============================================================

// --- Output Formats ---
export type OutputFormat = "xlsx" | "csv" | "ods"

export const OUTPUT_FORMAT_OPTIONS: readonly { value: OutputFormat; label: string; mime: string; extension: string }[] = [
  { value: "xlsx", label: "XLSX (Excel Workbook)", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extension: ".xlsx" },
  { value: "csv", label: "CSV (Comma-Separated Values)", mime: "text/csv", extension: ".csv" },
  { value: "ods", label: "ODS (OpenDocument Spreadsheet)", mime: "application/vnd.oasis.opendocument.spreadsheet", extension: ".ods" },
]

// --- Conversion Modes ---
export type ConversionMode = "standard" | "ocr"

export const CONVERSION_MODE_OPTIONS: readonly { value: ConversionMode; label: string; description: string }[] = [
  { value: "standard", label: "Standard Conversion", description: "Extract tables from searchable PDFs" },
  { value: "ocr", label: "OCR Conversion", description: "Extract tables from scanned PDFs using Optical Character Recognition" },
]

// --- OCR Languages ---
export type OcrLanguage =
  | "eng" | "tam" | "hin" | "fra" | "deu" | "spa" | "jpn" | "zho"
  | "ita" | "por" | "rus" | "ara" | "kor" | "tha" | "vie" | "nld"
  | "swe" | "nor" | "dan" | "fin" | "pol" | "ces" | "ron" | "hun"
  | "tur" | "ell" | "heb" | "ukr" | "ind" | "msa" | "cat" | "glg"

export interface OcrLanguageInfo {
  readonly code: OcrLanguage
  readonly name: string
  readonly nativeName: string
}

export const OCR_LANGUAGES: readonly OcrLanguageInfo[] = [
  { code: "eng", name: "English", nativeName: "English" },
  { code: "tam", name: "Tamil", nativeName: "தமிழ்" },
  { code: "hin", name: "Hindi", nativeName: "हिन्दी" },
  { code: "fra", name: "French", nativeName: "Français" },
  { code: "deu", name: "German", nativeName: "Deutsch" },
  { code: "spa", name: "Spanish", nativeName: "Español" },
  { code: "jpn", name: "Japanese", nativeName: "日本語" },
  { code: "zho", name: "Chinese", nativeName: "中文" },
  { code: "ita", name: "Italian", nativeName: "Italiano" },
  { code: "por", name: "Portuguese", nativeName: "Português" },
  { code: "rus", name: "Russian", nativeName: "Русский" },
  { code: "ara", name: "Arabic", nativeName: "العربية" },
  { code: "kor", name: "Korean", nativeName: "한국어" },
  { code: "tha", name: "Thai", nativeName: "ไทย" },
  { code: "vie", name: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "nld", name: "Dutch", nativeName: "Nederlands" },
  { code: "swe", name: "Swedish", nativeName: "Svenska" },
  { code: "nor", name: "Norwegian", nativeName: "Norsk" },
  { code: "dan", name: "Danish", nativeName: "Dansk" },
  { code: "fin", name: "Finnish", nativeName: "Suomi" },
  { code: "pol", name: "Polish", nativeName: "Polski" },
  { code: "ces", name: "Czech", nativeName: "Čeština" },
  { code: "ron", name: "Romanian", nativeName: "Română" },
  { code: "hun", name: "Hungarian", nativeName: "Magyar" },
  { code: "tur", name: "Turkish", nativeName: "Türkçe" },
  { code: "ell", name: "Greek", nativeName: "Ελληνικά" },
  { code: "heb", name: "Hebrew", nativeName: "עברית" },
  { code: "ukr", name: "Ukrainian", nativeName: "Українська" },
  { code: "ind", name: "Indonesian", nativeName: "Bahasa Indonesia" },
  { code: "msa", name: "Malay", nativeName: "Bahasa Melayu" },
  { code: "cat", name: "Catalan", nativeName: "Català" },
  { code: "glg", name: "Galician", nativeName: "Galeico" },
]

// --- OCR Quality ---
export type OcrQuality = "fast" | "accurate"

export const OCR_QUALITY_OPTIONS: readonly { value: OcrQuality; label: string; description: string }[] = [
  { value: "fast", label: "Fast OCR", description: "Faster processing, slightly lower accuracy" },
  { value: "accurate", label: "High Accuracy OCR", description: "Slower processing, highest accuracy" },
]

// --- Worksheet Mode ---
export type WorksheetMode = "onePerPdf" | "onePerPage" | "onePerTable" | "mergeAll"

export const WORKSHEET_MODE_OPTIONS: readonly { value: WorksheetMode; label: string; description: string }[] = [
  { value: "onePerPdf", label: "One Worksheet Per PDF", description: "Each PDF file becomes a separate worksheet" },
  { value: "onePerPage", label: "One Worksheet Per Page", description: "Each PDF page becomes a separate worksheet" },
  { value: "onePerTable", label: "One Worksheet Per Table", description: "Each detected table becomes a separate worksheet" },
  { value: "mergeAll", label: "Merge All Tables", description: "Combine all tables into a single worksheet" },
]

// --- Table Detection Mode ---
export type TableDetectionMode = "auto" | "grid" | "text" | "none"

export const TABLE_DETECTION_MODE_OPTIONS: readonly { value: TableDetectionMode; label: string; description: string }[] = [
  { value: "auto", label: "Auto Detect", description: "Automatically detect tables, rows, columns, and merged cells" },
  { value: "grid", label: "Grid Mode", description: "Detect tables based on visual grid lines and borders" },
  { value: "text", label: "Text Only", description: "Extract text content without table detection" },
  { value: "none", label: "No Detection", description: "Raw text extraction without any structure detection" },
]

// --- Data Type Detection ---
export type DataType = "text" | "number" | "currency" | "percentage" | "date" | "time" | "boolean" | "formula"

export const DATA_TYPE_LABELS: Record<DataType, string> = {
  text: "Text",
  number: "Number",
  currency: "Currency",
  percentage: "Percentage",
  date: "Date",
  time: "Time",
  boolean: "Boolean",
  formula: "Formula",
}

// --- Cell Data ---
export interface CellData {
  readonly value: string
  readonly dataType: DataType
  readonly formula: string | null
  readonly numberFormat: string | null
  readonly fontFamily: string
  readonly fontSize: number
  readonly bold: boolean
  readonly italic: boolean
  readonly color: string
  readonly backgroundColor: string
  readonly alignment: "left" | "center" | "right"
  readonly borders: CellBorders | null
}

export interface CellBorders {
  readonly top: boolean
  readonly bottom: boolean
  readonly left: boolean
  readonly right: boolean
  readonly color: string
  readonly width: number
}

// --- Row Data ---
export interface RowData {
  readonly cells: readonly CellData[]
  readonly height: number | null
  readonly isHeader: boolean
}

// --- Table Data ---
export interface ExtractedTable {
  readonly pageIndex: number
  readonly rows: readonly RowData[]
  readonly columnCount: number
  readonly hasHeader: boolean
  readonly bounds: TableBounds
  readonly confidence: number
}

export interface TableBounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

// --- Worksheet Data ---
export interface WorksheetData {
  readonly name: string
  readonly tables: readonly ExtractedTable[]
  readonly rows: readonly RowData[]
  readonly columnWidths: readonly number[]
}

// --- Page Selection ---
export type PageSelectionMode = "all" | "current" | "first" | "last" | "odd" | "even" | "custom"

// --- Column Options ---
export interface ColumnOptions {
  readonly autoFitColumns: boolean
  readonly autoRowHeight: boolean
  readonly customColumnWidth: number | null
  readonly freezeHeaderRow: boolean
  readonly repeatHeaderRow: boolean
}

// --- Conversion Settings ---
export interface ConversionSettings {
  readonly outputFormat: OutputFormat
  readonly conversionMode: ConversionMode
  readonly worksheetMode: WorksheetMode
  readonly tableDetectionMode: TableDetectionMode
  readonly pageSelection: PageSelectionMode
  readonly customPageRange: string
  readonly ocrLanguage: OcrLanguage
  readonly ocrQuality: OcrQuality
  readonly columnOptions: ColumnOptions
  readonly preserveColors: boolean
  readonly preserveFonts: boolean
  readonly preserveBorders: boolean
  readonly preserveMergedCells: boolean
  readonly preserveHyperlinks: boolean
  readonly preserveMetadata: boolean
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  outputFormat: "xlsx",
  conversionMode: "standard",
  worksheetMode: "mergeAll",
  tableDetectionMode: "auto",
  pageSelection: "all",
  customPageRange: "",
  ocrLanguage: "eng",
  ocrQuality: "accurate",
  columnOptions: {
    autoFitColumns: true,
    autoRowHeight: true,
    customColumnWidth: null,
    freezeHeaderRow: true,
    repeatHeaderRow: false,
  },
  preserveColors: true,
  preserveFonts: true,
  preserveBorders: true,
  preserveMergedCells: true,
  preserveHyperlinks: true,
  preserveMetadata: true,
}

// --- PDF File Status ---
export type PdfFileStatus = "pending" | "loading" | "loaded" | "analyzing" | "analyzed" | "converting" | "converted" | "error"

// --- PDF Page Info ---
export interface PdfPageInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly thumbnail: string | null
}

// --- PDF File Info ---
export interface PdfFileInfo {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly pageCount: number
  readonly pages: readonly PdfPageInfo[]
  readonly selectedPages: readonly number[]
  readonly status: PdfFileStatus
  readonly uploadedAt: number
  readonly error: string | null
  readonly password: string | null
}

// --- Conversion Job Status ---
export type ConversionJobStatus = "queued" | "analyzing" | "converting" | "completed" | "failed" | "cancelled"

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
  /** Server + local honesty warnings (Phase 52); shown in the job list. */
  readonly warnings?: readonly string[]
  readonly engine?: string | null
  readonly qualityScore?: number | null
}

// --- Conversion Result ---
export interface ConversionResult {
  readonly blob: Blob
  readonly filename: string
  readonly format: OutputFormat
  readonly pageCount: number
  readonly tableCount: number
  readonly rowCount: number
  readonly url: string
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
}

export interface EngineMetadata {
  readonly title: string | null
  readonly author: string | null
  readonly subject: string | null
  readonly keywords: readonly string[]
  readonly creationDate: Date | null
  readonly modificationDate: Date | null
}

// --- OCR Result ---
export interface OcrResult {
  readonly pageIndex: number
  readonly text: string
  readonly confidence: number
  readonly words: readonly OcrWord[]
}

export interface OcrWord {
  readonly text: string
  readonly confidence: number
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
}
