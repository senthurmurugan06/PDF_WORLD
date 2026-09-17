// ============================================================
// JPG to PDF - Type Definitions
// ============================================================

// --- Page Sizes (in points, 1pt = 1/72 inch) ---
export const PAGE_SIZES = {
  auto: { label: "Auto (Fit Image)", width: 0, height: 0 },
  a3: { label: "A3", width: 841.89, height: 1190.55 },
  a4: { label: "A4", width: 595.28, height: 841.89 },
  a5: { label: "A5", width: 419.53, height: 595.28 },
  letter: { label: "Letter", width: 612, height: 792 },
  legal: { label: "Legal", width: 612, height: 1008 },
  tabloid: { label: "Tabloid", width: 612, height: 792 },
} as const

export type PageSizeKey = keyof typeof PAGE_SIZES

export interface CustomPageSize {
  readonly width: number
  readonly height: number
}

// --- Orientation ---
export type Orientation = "auto" | "portrait" | "landscape"

// --- Margins (in points) ---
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

// --- Image Fit ---
export type ImageFit = "fitPage" | "fillPage" | "stretch" | "originalSize" | "center"

export const IMAGE_FIT_OPTIONS: Record<ImageFit, string> = {
  fitPage: "Fit to Page",
  fillPage: "Fill Page",
  stretch: "Stretch",
  originalSize: "Original Size",
  center: "Center",
}

// --- Image Quality ---
export type QualityPreset = "original" | "high" | "medium" | "low" | "custom"

export interface QualitySettings {
  readonly preset: QualityPreset
  readonly jpegQuality: number
  readonly pngCompression: number
}

// --- Background ---
export type BackgroundType = "white" | "black" | "transparent" | "custom"

export interface BackgroundSettings {
  readonly type: BackgroundType
  readonly customColor: string
}

// --- Sort Order ---
export type SortOrder = "uploadOrder" | "fileName" | "fileSize" | "reverse"

// --- Image Processing ---
export interface ImageEditorSettings {
  readonly brightness: number
  readonly contrast: number
  readonly saturation: number
  readonly grayscale: boolean
  readonly sepia: boolean
  readonly invert: boolean
  readonly blur: number
  readonly sharpen: number
}

export const DEFAULT_EDITOR_SETTINGS: ImageEditorSettings = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  grayscale: false,
  sepia: false,
  invert: false,
  blur: 0,
  sharpen: 0,
}

// --- Image Item ---
export interface ImageItem {
  readonly id: string
  readonly file: File
  readonly name: string
  readonly dataUrl: string
  readonly width: number
  readonly height: number
  readonly size: number
  readonly type: string
  readonly rotation: number
  readonly flipH: boolean
  readonly flipV: boolean
  readonly editorSettings: ImageEditorSettings
  readonly uploadedAt: number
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
  readonly imageFit: ImageFit
  readonly quality: QualitySettings
  readonly background: BackgroundSettings
  readonly metadata: PdfMetadata
  readonly removeExif: boolean
  readonly preserveMetadata: boolean
  readonly autoRotate: boolean
  readonly multiImagePerPage: boolean
  readonly imagesPerPage: number
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  pageSize: "a4",
  customPageSize: { width: 595.28, height: 841.89 },
  orientation: "auto",
  margins: { preset: "medium", customTop: 36, customRight: 36, customBottom: 36, customLeft: 36 },
  imageFit: "fitPage",
  quality: { preset: "high", jpegQuality: 0.92, pngCompression: 6 },
  background: { type: "white", customColor: "#ffffff" },
  metadata: { title: "", author: "", subject: "", keywords: "", creator: "PDFWorld" },
  removeExif: false,
  preserveMetadata: true,
  autoRotate: true,
  multiImagePerPage: false,
  imagesPerPage: 1,
}

// --- Zoom ---
export type ZoomMode = "fitWidth" | "fitPage" | "custom"

// --- History Entry ---
export interface HistoryEntry {
  readonly images: readonly ImageItem[]
  readonly timestamp: number
}

// --- Upload Progress ---
export interface UploadProgress {
  readonly fileName: string
  readonly progress: number
  readonly status: "loading" | "processing" | "complete" | "error"
  readonly error?: string
}

// --- Keyboard Shortcuts ---
export const KEYBOARD_SHORTCUTS = {
  upload: { key: "o", ctrl: true, label: "Upload Images" },
  download: { key: "s", ctrl: true, label: "Download PDF" },
  delete: { key: "Delete", ctrl: false, label: "Delete Selected" },
  selectAll: { key: "a", ctrl: true, label: "Select All" },
  undo: { key: "z", ctrl: true, label: "Undo" },
  redo: { key: "y", ctrl: true, label: "Redo" },
  rotateLeft: { key: "l", ctrl: true, label: "Rotate Left" },
  rotateRight: { key: "r", ctrl: true, label: "Rotate Right" },
} as const
