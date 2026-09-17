// ============================================================
// PDF to Image - Type Definitions
// ============================================================

// --- Output Formats ---
export type ImageFormat = "jpeg" | "png" | "webp" | "tiff"

export const IMAGE_FORMAT_OPTIONS: readonly { value: ImageFormat; label: string; mime: string }[] = [
  { value: "jpeg", label: "JPG", mime: "image/jpeg" },
  { value: "png", label: "PNG", mime: "image/png" },
  { value: "webp", label: "WEBP", mime: "image/webp" },
  { value: "tiff", label: "TIFF", mime: "image/tiff" },
]

// --- Quality Presets ---
export type QualityPreset = "original" | "high" | "medium" | "low" | "custom"

export const QUALITY_PRESETS: readonly { value: QualityPreset; label: string; quality: number }[] = [
  { value: "original", label: "Original", quality: 100 },
  { value: "high", label: "High", quality: 92 },
  { value: "medium", label: "Medium", quality: 75 },
  { value: "low", label: "Low", quality: 50 },
  { value: "custom", label: "Custom", quality: 85 },
]

// --- Resolution ---
export type ResolutionPreset = "screen" | "hd" | "print" | "highPrint" | "archive" | "custom"

export const RESOLUTION_PRESETS: readonly { value: ResolutionPreset; label: string; dpi: number }[] = [
  { value: "screen", label: "Screen (72 DPI)", dpi: 72 },
  { value: "hd", label: "HD (150 DPI)", dpi: 150 },
  { value: "print", label: "Print (200 DPI)", dpi: 200 },
  { value: "highPrint", label: "High Print (300 DPI)", dpi: 300 },
  { value: "archive", label: "Archive (600 DPI)", dpi: 600 },
  { value: "custom", label: "Custom", dpi: 150 },
]

// --- Page Selection ---
export type PageSelectionMode = "all" | "current" | "first" | "last" | "odd" | "even" | "custom"

// --- Output Mode ---
export type OutputMode = "images" | "extractEmbedded"

// --- Image Settings ---
export interface ImageSettings {
  readonly width: number | null
  readonly height: number | null
  readonly maintainAspectRatio: boolean
  readonly backgroundColor: string
}

// --- File Naming ---
export type NamingPattern = "page-N" | "page-00N" | "filename-page-N" | "custom"

export interface NamingSettings {
  readonly pattern: NamingPattern
  readonly prefix: string
  readonly suffix: string
  readonly startNumber: number
}

// --- Conversion Settings ---
export interface ConversionSettings {
  readonly format: ImageFormat
  readonly qualityPreset: QualityPreset
  readonly customQuality: number
  readonly resolutionPreset: ResolutionPreset
  readonly customDpi: number
  readonly pageSelection: PageSelectionMode
  readonly customPageRange: string
  readonly outputMode: OutputMode
  readonly imageSettings: ImageSettings
  readonly naming: NamingSettings
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  format: "jpeg",
  qualityPreset: "high",
  customQuality: 92,
  resolutionPreset: "highPrint",
  customDpi: 300,
  pageSelection: "all",
  customPageRange: "",
  outputMode: "images",
  imageSettings: {
    width: null,
    height: null,
    maintainAspectRatio: true,
    backgroundColor: "#ffffff",
  },
  naming: {
    pattern: "filename-page-N",
    prefix: "",
    suffix: "",
    startNumber: 1,
  },
}

// --- PDF File Info ---
export type PdfFileStatus = "pending" | "loading" | "loaded" | "converting" | "converted" | "error"

export interface PdfPageInfo {
  readonly index: number
  readonly width: number
  readonly height: number
  readonly thumbnail: string | null
}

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
}

// --- Conversion Job ---
export type ConversionJobStatus = "queued" | "processing" | "completed" | "failed" | "cancelled"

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

export interface ConversionResult {
  readonly images: readonly ConvertedImage[]
  readonly zipBlob: Blob | null
  readonly filename: string
}

export interface ConvertedImage {
  readonly blob: Blob
  readonly filename: string
  readonly pageIndex: number
  readonly width: number
  readonly height: number
  readonly url: string
}

// --- Utility Functions ---

/**
 * Given a page selection mode, custom range string, and total pages,
 * returns an array of 1-based page numbers.
 */
export function getSelectedPages(mode: string, customRange: string, totalPages: number): number[] {
  switch (mode) {
    case "all":
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    case "first":
      return [1]
    case "last":
      return [totalPages]
    case "odd":
      return Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n % 2 === 1)
    case "even":
      return Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n % 2 === 0)
    case "custom":
      return parseCustomRange(customRange, totalPages)
    default:
      return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
}

function parseCustomRange(range: string, totalPages: number): number[] {
  const pages = new Set<number>()
  const parts = range.split(",").map((s) => s.trim())
  for (const part of parts) {
    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-")
      const start = Math.max(1, parseInt(startStr, 10) || 1)
      const end = Math.min(totalPages, parseInt(endStr, 10) || totalPages)
      for (let i = start; i <= end; i++) pages.add(i)
    } else {
      const p = parseInt(part, 10)
      if (p >= 1 && p <= totalPages) pages.add(p)
    }
  }
  return Array.from(pages).sort((a, b) => a - b)
}
