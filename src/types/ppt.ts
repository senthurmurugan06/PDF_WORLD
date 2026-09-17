// ============================================================
// PPT to PDF - Type Definitions
// ============================================================

// --- Page Sizes (in points, 1pt = 1/72 inch) ---
export const PAGE_SIZES = {
  auto: { label: "Auto (Match Slide)", width: 0, height: 0 },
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
  small: { label: "Small", value: 18 },
  medium: { label: "Medium", value: 36 },
  large: { label: "Large", value: 72 },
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
export type ScalingMode = "fitPage" | "maintainAspect" | "stretch" | "center"

export const SCALING_OPTIONS: Record<ScalingMode, string> = {
  fitPage: "Fit to Page",
  maintainAspect: "Maintain Aspect Ratio",
  stretch: "Stretch",
  center: "Center Slides",
}

// --- Quality ---
export type QualityPreset = "original" | "high" | "medium" | "low"

export interface QualitySettings {
  readonly preset: QualityPreset
  readonly imageCompression: number
  readonly embedFonts: boolean
  readonly preserveVector: boolean
  readonly preserveHyperlinks: boolean
}

// --- Output Mode ---
export type OutputMode = "singlePdf" | "separatePdfs" | "zipDownload"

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
  readonly quality: QualitySettings
  readonly outputMode: OutputMode
  readonly metadata: PdfMetadata
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  pageSize: "auto",
  customPageSize: { width: 595.28, height: 841.89 },
  orientation: "auto",
  margins: { preset: "medium", customTop: 36, customRight: 36, customBottom: 36, customLeft: 36 },
  scaling: "fitPage",
  quality: {
    preset: "high",
    imageCompression: 85,
    embedFonts: true,
    preserveVector: true,
    preserveHyperlinks: false,
  },
  outputMode: "singlePdf",
  metadata: { title: "", author: "", subject: "", keywords: "", creator: "PDFWorld" },
}

// --- Slide Info ---
export interface SlideInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly thumbnail: string | null
  readonly notes: string
}

// --- Presentation File ---
export interface PresentationFile {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly size: number
  readonly type: string
  readonly slideCount: number
  readonly slides: readonly SlideInfo[]
  readonly status: PresentationFileStatus
  readonly uploadedAt: number
  readonly error: string | null
}

export type PresentationFileStatus =
  | "pending"
  | "loading"
  | "loaded"
  | "converting"
  | "converted"
  | "error"

// --- Conversion Job ---
export interface ConversionJob {
  readonly id: string
  readonly fileId: string
  readonly status: ConversionJobStatus
  readonly progress: number
  readonly message: string
  readonly result: ConversionResult | null
  readonly error: string | null
  readonly startedAt: number | null
  readonly completedAt: number | null
}

export type ConversionJobStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"

export interface ConversionResult {
  readonly blob: Blob
  readonly filename: string
  readonly pageCount: number
}

// --- History Entry ---
export interface HistoryEntry {
  readonly presentations: readonly PresentationFile[]
  readonly timestamp: number
}

// --- Keyboard Shortcuts ---
export const KEYBOARD_SHORTCUTS = {
  upload: { key: "o", ctrl: true, label: "Upload Presentation" },
  convert: { key: "Enter", ctrl: true, label: "Convert" },
  download: { key: "s", ctrl: true, label: "Download" },
  delete: { key: "Delete", ctrl: false, label: "Remove Selected" },
  selectAll: { key: "a", ctrl: true, label: "Select All" },
} as const
