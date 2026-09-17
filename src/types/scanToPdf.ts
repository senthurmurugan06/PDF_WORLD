// ============================================================
// Scan to PDF - Type Definitions
// ============================================================

// --- Supported Image Formats ---
export type ScanImageFormat = "image/jpeg" | "image/jpg" | "image/png" | "image/webp" | "image/bmp" | "image/tiff" | "image/heic"

export const SCAN_ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp|bmp|tiff?|heic)$/i

export const SCAN_ACCEPTED_MIME_TYPES = new Set<ScanImageFormat>([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/bmp",
  "image/tiff",
  "image/heic",
])

// --- Capture Source ---
export type CaptureSource = "camera" | "upload" | "paste"

// --- Camera Facing Mode ---
export type CameraFacingMode = "user" | "environment"

// --- Camera State ---
export type CameraState = "idle" | "requesting" | "active" | "permission-denied" | "no-camera" | "error"

// --- Document Detection ---
export interface DocumentCorners {
  readonly topLeft: Point2D
  readonly topRight: Point2D
  readonly bottomRight: Point2D
  readonly bottomLeft: Point2D
}

export interface Point2D {
  readonly x: number
  readonly y: number
}

export type DetectionStatus = "none" | "detected" | "manual" | "failed"

// --- Image Filter Types ---
export type ImageFilter =
  | "none"
  | "grayscale"
  | "black-and-white"
  | "document-mode"
  | "photo-mode"
  | "magic-color"
  | "auto-contrast"
  | "sharpen"

export const IMAGE_FILTER_OPTIONS: readonly { value: ImageFilter; label: string; description: string }[] = [
  { value: "none", label: "Original", description: "No filter applied" },
  { value: "grayscale", label: "Grayscale", description: "Convert to grayscale" },
  { value: "black-and-white", label: "Black & White", description: "High contrast B&W" },
  { value: "document-mode", label: "Document Mode", description: "Optimized for documents" },
  { value: "photo-mode", label: "Photo Mode", description: "Enhanced photo colors" },
  { value: "magic-color", label: "Magic Color", description: "Auto color enhancement" },
  { value: "auto-contrast", label: "Auto Contrast", description: "Automatic contrast adjustment" },
  { value: "sharpen", label: "Sharpen", description: "Sharpen text and edges" },
]

// --- Enhancement Settings ---
export interface EnhancementSettings {
  readonly brightness: number // -100 to 100
  readonly contrast: number // -100 to 100
  readonly saturation: number // -100 to 100
  readonly sharpness: number // 0 to 100
  readonly denoise: number // 0 to 100
  readonly filter: ImageFilter
}

export const DEFAULT_ENHANCEMENT: EnhancementSettings = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sharpness: 0,
  denoise: 0,
  filter: "none",
}

// --- Page Size ---
export type PageSizeName = "auto" | "a4" | "a3" | "letter" | "legal" | "custom"

export interface PageSize {
  readonly width: number // in points (1 inch = 72 points)
  readonly height: number
}

export const PAGE_SIZES: Record<PageSizeName, PageSize> = {
  auto: { width: 0, height: 0 }, // calculated from image
  a4: { width: 595.28, height: 841.89 },
  a3: { width: 841.89, height: 1190.55 },
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
  custom: { width: 595.28, height: 841.89 },
}

export type PageOrientation = "portrait" | "landscape" | "automatic"

export const PAGE_ORIENTATION_OPTIONS: readonly { value: PageOrientation; label: string }[] = [
  { value: "automatic", label: "Auto" },
  { value: "portrait", label: "Portrait" },
  { value: "landscape", label: "Landscape" },
]

// --- Compression ---
export type CompressionLevel = "none" | "low" | "medium" | "high" | "maximum"

export const COMPRESSION_OPTIONS: readonly { value: CompressionLevel; label: string; description: string }[] = [
  { value: "none", label: "No Compression", description: "Original quality" },
  { value: "low", label: "Low", description: "Minimal compression" },
  { value: "medium", label: "Medium", description: "Balanced" },
  { value: "high", label: "High", description: "Smaller file size" },
  { value: "maximum", label: "Maximum", description: "Smallest file size" },
]

// --- Output Quality ---
export type OutputQuality = "web" | "standard" | "high" | "print" | "archival"

export const OUTPUT_QUALITY_OPTIONS: readonly { value: OutputQuality; label: string; description: string }[] = [
  { value: "web", label: "Web", description: "Optimized for screen" },
  { value: "standard", label: "Standard", description: "General purpose" },
  { value: "high", label: "High Quality", description: "Good for printing" },
  { value: "print", label: "Print Quality", description: "Professional printing" },
  { value: "archival", label: "Archival", description: "Maximum quality" },
]

// --- OCR Language (reuses existing from pdfToWord) ---
export type ScanOcrLanguage = "eng" | "tam" | "hin" | "fra" | "deu" | "spa" | "jpn" | "zho"

export const SCAN_OCR_LANGUAGES: readonly { code: ScanOcrLanguage; name: string; nativeName: string }[] = [
  { code: "eng", name: "English", nativeName: "English" },
  { code: "tam", name: "Tamil", nativeName: "தமிழ்" },
  { code: "hin", name: "Hindi", nativeName: "हिन्दी" },
  { code: "fra", name: "French", nativeName: "Français" },
  { code: "deu", name: "German", nativeName: "Deutsch" },
  { code: "spa", name: "Spanish", nativeName: "Español" },
  { code: "jpn", name: "Japanese", nativeName: "日本語" },
  { code: "zho", name: "Chinese", nativeName: "中文" },
]

// --- Scan Document Status ---
export type ScanDocumentStatus = "captured" | "processing" | "processed" | "ocr-pending" | "ocr-running" | "ocr-done" | "error"

// --- Scan Page Info ---
export interface ScanPageInfo {
  readonly id: string
  readonly index: number
  readonly source: CaptureSource
  readonly originalImage: string // data URL of original capture
  readonly processedImage: string | null // data URL after processing
  readonly thumbnail: string // data URL thumbnail
  readonly width: number
  readonly height: number
  readonly rotation: number
  readonly filter: ImageFilter
  readonly enhancement: EnhancementSettings
  readonly detectionCorners: DocumentCorners | null
  readonly detectionStatus: DetectionStatus
  readonly ocrText: string | null
  readonly ocrConfidence: number
  readonly ocrStatus: "pending" | "running" | "done" | "error" | "skipped"
  readonly isSelected: boolean
  readonly isBlank: boolean
  readonly capturedAt: number
}

// --- Scan Document ---
export type ScanDocumentStatusType = "scanning" | "ready" | "processing" | "completed" | "error"

export interface ScanDocument {
  readonly id: string
  readonly name: string
  readonly pages: readonly ScanPageInfo[]
  readonly status: ScanDocumentStatusType
  readonly createdAt: number
  readonly error: string | null
}

// --- Output Settings ---
export interface ScanOutputSettings {
  readonly pageSize: PageSizeName
  readonly orientation: PageOrientation
  readonly compression: CompressionLevel
  readonly quality: OutputQuality
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly keywords: readonly string[]
  readonly addTextLayer: boolean // searchable PDF
  readonly pdfA: boolean
}

export const DEFAULT_OUTPUT_SETTINGS: ScanOutputSettings = {
  pageSize: "a4",
  orientation: "automatic",
  compression: "medium",
  quality: "standard",
  title: "",
  author: "",
  subject: "",
  keywords: [],
  addTextLayer: true,
  pdfA: false,
}

// --- OCR Settings ---
export interface ScanOcrSettings {
  readonly enabled: boolean
  readonly language: ScanOcrLanguage
  readonly autoRun: boolean
  readonly confidenceThreshold: number
}

export const DEFAULT_OCR_SETTINGS: ScanOcrSettings = {
  enabled: true,
  language: "eng",
  autoRun: true,
  confidenceThreshold: 60,
}

// --- Camera Settings ---
export interface ScanCameraSettings {
  readonly facingMode: CameraFacingMode
  readonly resolution: "low" | "medium" | "high" | "max"
  readonly autoCapture: boolean
  readonly burstMode: boolean
  readonly autoDetect: boolean
}

export const DEFAULT_CAMERA_SETTINGS: ScanCameraSettings = {
  facingMode: "environment",
  resolution: "high",
  autoCapture: false,
  burstMode: false,
  autoDetect: true,
}

// --- Scan Settings (combined) ---
export interface ScanSettings {
  readonly enhancement: EnhancementSettings
  readonly output: ScanOutputSettings
  readonly ocr: ScanOcrSettings
  readonly camera: ScanCameraSettings
}

export const DEFAULT_SCAN_SETTINGS: ScanSettings = {
  enhancement: DEFAULT_ENHANCEMENT,
  output: DEFAULT_OUTPUT_SETTINGS,
  ocr: DEFAULT_OCR_SETTINGS,
  camera: DEFAULT_CAMERA_SETTINGS,
}

// --- Scan History Entry ---
export interface ScanHistoryEntry {
  readonly id: string
  readonly documentId: string
  readonly documentName: string
  readonly pageCount: number
  readonly completedAt: number
  readonly fileSize: number
}

// --- Processing Status ---
export type ProcessingStage =
  | "idle"
  | "loading"
  | "enhancing"
  | "detecting"
  | "ocr"
  | "generating"
  | "completed"
  | "error"

export interface ScanProcessingStatus {
  readonly stage: ProcessingStage
  readonly progress: number // 0-100
  readonly message: string
  readonly currentPage: number
  readonly totalPages: number
  readonly error: string | null
}

export const DEFAULT_PROCESSING_STATUS: ScanProcessingStatus = {
  stage: "idle",
  progress: 0,
  message: "",
  currentPage: 0,
  totalPages: 0,
  error: null,
}

// --- Resolution Options ---
export const CAMERA_RESOLUTION_OPTIONS: readonly { value: ScanCameraSettings["resolution"]; label: string; width: number; height: number }[] = [
  { value: "low", label: "Low (640x480)", width: 640, height: 480 },
  { value: "medium", label: "Medium (1280x720)", width: 1280, height: 720 },
  { value: "high", label: "High (1920x1080)", width: 1920, height: 1080 },
  { value: "max", label: "Maximum", width: 3840, height: 2160 },
]

// --- Workflow Integration ---
export type WorkflowTarget =
  | "organize-pdf"
  | "merge-pdf"
  | "compress-pdf"
  | "ocr-pdf"
  | "protect-pdf"
  | "unlock-pdf"
  | "edit-pdf"
  | "watermark-pdf"
  | "page-numbers"
  | "pdf-forms"

// --- Scan Action Type (for undo/redo) ---
export type ScanActionType = "capture" | "delete" | "reorder" | "rotate" | "enhance" | "crop" | "ocr"

export interface ScanAction {
  readonly id: string
  readonly type: ScanActionType
  readonly timestamp: number
  readonly description: string
  readonly pageId: string
  readonly previousState: Partial<ScanPageInfo> | null
}
