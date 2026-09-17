// ============================================================
// HTML to PDF - Type Definitions
// ============================================================

// --- Page Sizes (in points, 1pt = 1/72 inch) ---
export const PAGE_SIZES = {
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
export type Orientation = "portrait" | "landscape"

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
export type ScalingMode = "auto" | "fitWidth" | "fitHeight" | "customZoom" | "maintainAspect"

export const SCALING_OPTIONS: Record<ScalingMode, string> = {
  auto: "Auto",
  fitWidth: "Fit Width",
  fitHeight: "Fit Height",
  customZoom: "Custom Zoom",
  maintainAspect: "Maintain Aspect Ratio",
}

// --- Responsive Presets ---
export interface ResponsivePreset {
  readonly label: string
  readonly width: number
  readonly height: number
}

export const RESPONSIVE_PRESETS: readonly ResponsivePreset[] = [
  { label: "Desktop", width: 1280, height: 800 },
  { label: "Laptop", width: 1024, height: 768 },
  { label: "Tablet", width: 768, height: 1024 },
  { label: "Mobile", width: 375, height: 812 },
]

// --- Render Settings ---
export interface RenderSettings {
  readonly enableJavaScript: boolean
  readonly waitBeforeCapture: number
  readonly renderDelay: number
  readonly captureFullPage: boolean
  readonly printBackgrounds: boolean
  readonly preserveHyperlinks: boolean
  readonly embedFonts: boolean
}

// --- Header/Footer ---
export interface HeaderFooterSettings {
  readonly showHeader: boolean
  readonly headerLeft: string
  readonly headerCenter: string
  readonly headerRight: string
  readonly showFooter: boolean
  readonly footerLeft: string
  readonly footerCenter: string
  readonly footerRight: string
}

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
  readonly customZoomPercent: number
  readonly renderSettings: RenderSettings
  readonly headerFooter: HeaderFooterSettings
  readonly metadata: PdfMetadata
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  pageSize: "a4",
  customPageSize: { width: 595.28, height: 841.89 },
  orientation: "portrait",
  margins: { preset: "medium", customTop: 36, customRight: 36, customBottom: 36, customLeft: 36 },
  scaling: "auto",
  customZoomPercent: 100,
  renderSettings: {
    enableJavaScript: true,
    waitBeforeCapture: 0,
    renderDelay: 0,
    captureFullPage: true,
    printBackgrounds: true,
    preserveHyperlinks: true,
    embedFonts: true,
  },
  headerFooter: {
    showHeader: false,
    headerLeft: "",
    headerCenter: "",
    headerRight: "",
    showFooter: false,
    footerLeft: "",
    footerCenter: "[page] / [topage]",
    footerRight: "",
  },
  metadata: { title: "", author: "", subject: "", keywords: "", creator: "PDFWorld" },
}

// --- Project File ---
export type ProjectFileType = "html" | "css" | "js" | "image" | "other"

export interface ProjectFile {
  readonly id: string
  readonly name: string
  readonly type: ProjectFileType
  readonly content: string
  readonly size: number
}

// --- Conversion Job ---
export type ConversionJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled"

export interface ConversionJob {
  readonly id: string
  readonly fileName: string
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
