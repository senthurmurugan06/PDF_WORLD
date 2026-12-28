// ============================================================
// PDF to PowerPoint - Type Definitions
// ============================================================

// --- Output Formats ---
export type OutputFormat = "pptx" | "ppt"

export const OUTPUT_FORMAT_OPTIONS: readonly { value: OutputFormat; label: string; mime: string; extension: string }[] = [
  { value: "pptx", label: "PPTX (PowerPoint Presentation)", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", extension: ".pptx" },
  { value: "ppt", label: "PPT (Legacy PowerPoint)", mime: "application/vnd.ms-powerpoint", extension: ".ppt" },
]

// --- Conversion Modes ---
export type ConversionMode = "standard" | "ocr"

export const CONVERSION_MODE_OPTIONS: readonly { value: ConversionMode; label: string; description: string }[] = [
  { value: "standard", label: "Standard Conversion", description: "Convert searchable PDFs to editable PowerPoint slides" },
  { value: "ocr", label: "OCR Conversion", description: "Convert scanned PDFs to editable PowerPoint using OCR" },
]

// --- Slide Size ---
export type SlideSize = "widescreen" | "standard" | "custom"

export const SLIDE_SIZE_OPTIONS: readonly { value: SlideSize; label: string; width: number; height: number }[] = [
  { value: "widescreen", label: "Widescreen (16:9)", width: 13.33, height: 7.5 },
  { value: "standard", label: "Standard (4:3)", width: 10, height: 7.5 },
]

// --- Slide Layout ---
export type SlideLayout = "onePerPage" | "twoPerPage" | "fourPerPage" | "titleOnly" | "titleAndContent"

export const SLIDE_LAYOUT_OPTIONS: readonly { value: SlideLayout; label: string; description: string }[] = [
  { value: "onePerPage", label: "One PDF Page Per Slide", description: "Each PDF page becomes one slide" },
  { value: "twoPerPage", label: "Two Pages Per Slide", description: "Two PDF pages side by side" },
  { value: "fourPerPage", label: "Four Pages Per Slide", description: "Four PDF pages in a grid" },
  { value: "titleOnly", label: "Title Only", description: "Extract titles and create minimal slides" },
  { value: "titleAndContent", label: "Title and Content", description: "Auto-detect title and body content" },
]

// --- Slide Orientation ---
export type SlideOrientation = "landscape" | "portrait"

export const SLIDE_ORIENTATION_OPTIONS: readonly { value: SlideOrientation; label: string }[] = [
  { value: "landscape", label: "Landscape" },
  { value: "portrait", label: "Portrait" },
]

// --- OCR Languages (reusing from pdfToWord) ---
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
  { code: "glg", name: "Galician", nativeName: "Galego" },
]

// --- OCR Quality ---
export type OcrQuality = "fast" | "accurate"

export const OCR_QUALITY_OPTIONS: readonly { value: OcrQuality; label: string; description: string }[] = [
  { value: "fast", label: "Fast OCR", description: "Faster processing, slightly lower accuracy" },
  { value: "accurate", label: "High Accuracy OCR", description: "Slower processing, highest accuracy" },
]

// --- Layout Mode ---
export type LayoutMode = "preserve" | "textOnly"

// --- Page Selection ---
export type PageSelectionMode = "all" | "current" | "first" | "last" | "odd" | "even" | "custom"

// --- Detected Element Types ---
export type ElementType = "paragraph" | "table" | "image" | "heading" | "list" | "header" | "footer" | "hyperlink" | "shape"

// --- Detected Element ---
export interface DetectedElement {
  readonly type: ElementType
  readonly pageIndex: number
  readonly bounds: ElementBounds
  readonly confidence: number
  readonly data: ElementData
}

export interface ElementBounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export type ElementData =
  | ParagraphData
  | TableData
  | ImageData
  | HeadingData
  | ListData
  | HyperlinkData
  | ShapeData

export interface ParagraphData {
  readonly text: string
  readonly fontFamily: string
  readonly fontSize: number
  readonly color: string
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly alignment: "left" | "center" | "right" | "justify"
}

export interface TableData {
  readonly rows: number
  readonly columns: number
  readonly cells: readonly TableCell[][]
  readonly borderColor: string
  readonly borderWidth: number
}

export interface TableCell {
  readonly text: string
  readonly rowspan: number
  readonly colspan: number
  readonly backgroundColor: string
  readonly fontFamily: string
  readonly fontSize: number
  readonly bold: boolean
  readonly italic: boolean
}

export interface ImageData {
  readonly dataUrl: string
  readonly width: number
  readonly height: number
  readonly altText: string
}

export interface HeadingData {
  readonly level: number
  readonly text: string
  readonly fontFamily: string
  readonly fontSize: number
  readonly color: string
  readonly bold: boolean
}

export interface ListData {
  readonly style: "bullet" | "numbered"
  readonly items: readonly string[]
  readonly nestingLevel: number
}

export interface HyperlinkData {
  readonly text: string
  readonly url: string
  readonly type: "website" | "email" | "internal"
}

export interface ShapeData {
  readonly shapeType: "rectangle" | "circle" | "line" | "arrow"
  readonly bounds: ElementBounds
  readonly fillColor: string
  readonly strokeColor: string
  readonly strokeWidth: number
}

// --- Document Analysis Result ---
export interface DocumentAnalysis {
  readonly pageIndex: number
  readonly elements: readonly DetectedElement[]
  readonly hasText: boolean
  readonly hasImages: boolean
  readonly hasTables: boolean
  readonly isScanned: boolean
  readonly textContent: string
  readonly confidence: number
}

// --- Conversion Settings ---
export interface ConversionSettings {
  readonly outputFormat: OutputFormat
  readonly conversionMode: ConversionMode
  readonly layoutMode: LayoutMode
  readonly slideSize: SlideSize
  readonly slideLayout: SlideLayout
  readonly slideOrientation: SlideOrientation
  readonly customWidth: number
  readonly customHeight: number
  readonly pageSelection: PageSelectionMode
  readonly customPageRange: string
  readonly ocrLanguage: OcrLanguage
  readonly ocrQuality: OcrQuality
  readonly preserveTables: boolean
  readonly preserveImages: boolean
  readonly preserveLists: boolean
  readonly preserveHyperlinks: boolean
  readonly preserveHeadersFooters: boolean
  readonly preserveMetadata: boolean
  readonly backgroundColor: string
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  outputFormat: "pptx",
  conversionMode: "standard",
  layoutMode: "preserve",
  slideSize: "widescreen",
  slideLayout: "onePerPage",
  slideOrientation: "landscape",
  customWidth: 13.33,
  customHeight: 7.5,
  pageSelection: "all",
  customPageRange: "",
  ocrLanguage: "eng",
  ocrQuality: "accurate",
  preserveTables: true,
  preserveImages: true,
  preserveLists: true,
  preserveHyperlinks: true,
  preserveHeadersFooters: true,
  preserveMetadata: true,
  backgroundColor: "#FFFFFF",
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
  readonly analysis: readonly DocumentAnalysis[]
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
  readonly slideCount: number
  readonly elementCount: number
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
