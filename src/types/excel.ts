// ============================================================
// Excel to PDF - Type Definitions
// ============================================================

// --- Page Sizes (in points, 1pt = 1/72 inch) ---
export const PAGE_SIZES = {
  auto: { label: "Auto (Fit Sheet)", width: 0, height: 0 },
  a3: { label: "A3", width: 841.89, height: 1190.55 },
  a4: { label: "A4", width: 595.28, height: 841.89 },
  a5: { label: "A5", width: 419.53, height: 595.28 },
  letter: { label: "Letter", width: 612, height: 792 },
  legal: { label: "Legal", width: 612, height: 1008 },
  tabloid: { label: "Tabloid", width: 792, height: 1224 },
} as const

export type PageSizeKey = keyof typeof PAGE_SIZES

export interface CustomPageSize {
  readonly width: number
  readonly height: number
}

// --- Orientation ---
export type Orientation = "auto" | "portrait" | "landscape"

// --- Margins ---
export const MARGIN_PRESETS = {
  none: { label: "None", value: 0 },
  narrow: { label: "Narrow", value: 18 },
  normal: { label: "Normal", value: 36 },
  wide: { label: "Wide", value: 72 },
  custom: { label: "Custom", value: 0 },
} as const

export type MarginPresetKey = keyof typeof MARGIN_PRESETS

export interface MarginSettings {
  readonly preset: MarginPresetKey
  readonly customTop: number
  readonly customRight: number
  readonly customBottom: number
  readonly customLeft: number
}

// --- Scaling ---
export type ScalingMode = "fitSheet" | "fitColumns" | "fitRows" | "actualSize" | "customPercent" | "maintainAspect"

export const SCALING_OPTIONS: Record<ScalingMode, string> = {
  fitSheet: "Fit Sheet to Page",
  fitColumns: "Fit Columns to Page",
  fitRows: "Fit Rows to Page",
  actualSize: "Actual Size (100%)",
  customPercent: "Custom Scale %",
  maintainAspect: "Maintain Aspect Ratio",
}

// --- Print Options ---
export interface PrintOptions {
  readonly respectPrintArea: boolean
  readonly showGridlines: boolean
  readonly printRowHeaders: boolean
  readonly printColumnHeaders: boolean
  readonly repeatHeaderRow: boolean
  readonly repeatFirstColumn: boolean
  readonly printComments: boolean
  readonly includeHiddenSheets: boolean
  readonly rowBreaks?: readonly number[]
  readonly columnBreaks?: readonly number[]
}

// --- Preserve Options ---
export interface PreserveOptions {
  readonly hyperlinks: boolean
  readonly charts: boolean
  readonly images: boolean
  readonly cellColors: boolean
  readonly conditionalFormatting: boolean
  readonly mergedCells: boolean
}

// --- Advanced Options ---
export interface AdvancedOptions {
  readonly ignoreBlankPages: boolean
  readonly compressImages: boolean
  readonly optimizePdfSize: boolean
  readonly highQuality: boolean
  readonly embedFonts: boolean
  readonly passwordProtect: boolean
  readonly outputPassword: string
  readonly watermark: string
}

// --- Output Mode ---
export type OutputMode = "singlePdf" | "separatePerSheet" | "separatePerWorkbook" | "zipDownload"

// --- PDF Metadata ---
export interface PdfMetadata {
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly keywords: string
  readonly creator: string
}

// --- Conversion Settings ---
export interface ConversionSettings {
  readonly pageSize: PageSizeKey
  readonly customPageSize: CustomPageSize
  readonly orientation: Orientation
  readonly margins: MarginSettings
  readonly scaling: ScalingMode
  readonly customScalePercent: number
  readonly printOptions: PrintOptions
  readonly preserveOptions: PreserveOptions
  readonly advancedOptions: AdvancedOptions
  readonly outputMode: OutputMode
  readonly metadata: PdfMetadata
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  pageSize: "a4",
  customPageSize: { width: 595.28, height: 841.89 },
  orientation: "landscape",
  margins: { preset: "normal", customTop: 36, customRight: 36, customBottom: 36, customLeft: 36 },
  scaling: "fitSheet",
  customScalePercent: 100,
  printOptions: {
    respectPrintArea: true,
    showGridlines: true,
    printRowHeaders: false,
    printColumnHeaders: false,
    repeatHeaderRow: false,
    repeatFirstColumn: false,
    printComments: false,
    includeHiddenSheets: false,
  },
  preserveOptions: {
    hyperlinks: true,
    charts: true,
    images: true,
    cellColors: true,
    conditionalFormatting: true,
    mergedCells: true,
  },
  advancedOptions: {
    ignoreBlankPages: true,
    compressImages: false,
    optimizePdfSize: false,
    highQuality: true,
    embedFonts: false,
    passwordProtect: false,
    outputPassword: "",
    watermark: "",
  },
  outputMode: "singlePdf",
  metadata: { title: "", author: "", subject: "", keywords: "", creator: "PDFWorld" },
}

// --- Worksheet Info ---
export interface WorksheetInfo {
  readonly index: number
  readonly name: string
  readonly hidden: boolean
  readonly selected: boolean
  readonly rowCount: number
  readonly colCount: number
  readonly preview: string | null
}

// --- Workbook File ---
export type WorkbookFileStatus = "pending" | "loading" | "loaded" | "converting" | "converted" | "error"

export interface WorkbookFile {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly type: string
  readonly sheetCount: number
  readonly worksheets: readonly WorksheetInfo[]
  readonly status: WorkbookFileStatus
  readonly uploadedAt: number
  readonly error: string | null
}

// --- Conversion Job ---
export type ConversionJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled"

export interface ConversionJob {
  readonly id: string
  readonly fileId: string
  readonly sheetName: string | null
  readonly status: ConversionJobStatus
  readonly progress: number
  readonly message: string
  readonly result: ConversionResult | null
  readonly error: string | null
  readonly startedAt: number | null
  readonly completedAt: number | null
}

export interface ConversionResult {
  readonly blob: Blob
  readonly filename: string
  readonly pageCount: number
}

// --- History ---
export interface HistoryEntry {
  readonly workbooks: readonly WorkbookFile[]
  readonly timestamp: number
}
