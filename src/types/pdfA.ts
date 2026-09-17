// ============================================================
// PDF to PDF/A - Type Definitions
// ============================================================

// --- PDF/A Standards ---
export type PdfAStandard = "pdfa-1b" | "pdfa-2b" | "pdfa-2u" | "pdfa-3b" | "pdfa-3u" | "pdfa-4"

export interface PdfAStandardInfo {
  readonly value: PdfAStandard
  readonly label: string
  readonly version: string
  readonly description: string
  readonly conformance: string
}

export const PDF_A_STANDARDS: readonly PdfAStandardInfo[] = [
  { value: "pdfa-1b", label: "PDF/A-1b", version: "1", description: "Based on PDF 1.4. Ensures long-term archiving with reliable visual reproduction.", conformance: "Level B (Basic)" },
  { value: "pdfa-2b", label: "PDF/A-2b", version: "2", description: "Based on PDF 2.0 (ISO 32000-2). Supports JPEG2000, transparency, and layers.", conformance: "Level B (Basic)" },
  { value: "pdfa-2u", label: "PDF/A-2u", version: "2", description: "PDF/A-2 with Unicode mapping for text extraction. Ensures text accessibility.", conformance: "Level U (Unicode)" },
  { value: "pdfa-3b", label: "PDF/A-3b", version: "3", description: "PDF/A-3 allows embedded files (any format). Based on PDF 1.7 (ISO 32000-1).", conformance: "Level B (Basic)" },
  { value: "pdfa-3u", label: "PDF/A-3u", version: "3", description: "PDF/A-3 with Unicode mapping. Supports embedded files with text accessibility.", conformance: "Level U (Unicode)" },
  { value: "pdfa-4", label: "PDF/A-4", version: "4", description: "Based on PDF 2.0. Latest standard with improved features and conformance.", conformance: "Full conformance" },
]

// --- Output Format ---
export type OutputFormat = "pdfa"

// --- Conversion Modes ---
export type ConversionMode = "convert" | "validate" | "repair"

export const CONVERSION_MODE_OPTIONS: readonly { value: ConversionMode; label: string; description: string }[] = [
  { value: "convert", label: "Convert to PDF/A", description: "Convert standard PDF to PDF/A compliant format" },
  { value: "validate", label: "Validate Only", description: "Validate PDF against PDF/A standard without conversion" },
  { value: "repair", label: "Repair & Convert", description: "Automatically fix issues then convert to PDF/A" },
]

// --- Validation Severity ---
export type ValidationSeverity = "pass" | "warning" | "error" | "info"

// --- Validation Rule ---
export interface ValidationRule {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly category: ValidationCategory
  readonly severity: ValidationSeverity
  readonly passed: boolean
  readonly message: string
  readonly suggestion: string | null
  readonly autoRepairable: boolean
}

// --- Validation Category ---
export type ValidationCategory =
  | "fonts"
  | "colours"
  | "metadata"
  | "encryption"
  | "annotations"
  | "transparency"
  | "javascript"
  | "multimedia"
  | "objects"
  | "structure"
  | "xmp"
  | "icc"

// --- Validation Report ---
export interface ValidationReport {
  readonly fileId: string
  readonly fileName: string
  readonly standard: PdfAStandard
  readonly timestamp: number
  readonly isValid: boolean
  readonly totalChecks: number
  readonly passedChecks: number
  readonly warnings: number
  readonly errors: number
  readonly rules: readonly ValidationRule[]
  readonly summary: ValidationSummary
}

export interface ValidationSummary {
  readonly passed: number
  readonly warnings: number
  readonly errors: number
  readonly autoRepairsAvailable: number
  readonly complianceScore: number
}

// --- Repair Action ---
export interface RepairAction {
  readonly id: string
  readonly category: ValidationCategory
  readonly description: string
  readonly status: "pending" | "repairing" | "completed" | "failed"
  readonly message: string | null
}

// --- Document Metadata ---
export interface DocumentMetadata {
  readonly title: string | null
  readonly author: string | null
  readonly subject: string | null
  readonly keywords: readonly string[]
  readonly creator: string | null
  readonly producer: string | null
  readonly language: string | null
  readonly creationDate: Date | null
  readonly modificationDate: Date | null
  readonly xmpMetadata: Record<string, string>
}

// --- Font Information ---
export interface FontInfo {
  readonly name: string
  readonly family: string
  readonly style: string
  readonly isEmbedded: boolean
  readonly isSubset: boolean
  readonly isStandard: boolean
  readonly isPdfACompliant: boolean
  readonly encoding: string | null
}

// --- Colour Profile ---
export type ColourSpace = "rgb" | "cmyk" | "grayscale" | "lab" | "deviceN" | "indexed"

export interface ColourProfile {
  readonly name: string
  readonly space: ColourSpace
  readonly isEmbedded: boolean
  readonly isIccBased: boolean
  readonly profileName: string | null
}

// --- Annotation ---
export interface AnnotationInfo {
  readonly type: string
  readonly pageIndex: number
  readonly isSupported: boolean
  readonly canFlatten: boolean
  readonly canRemove: boolean
}

// --- Security Info ---
export interface SecurityInfo {
  readonly isEncrypted: boolean
  readonly isPasswordProtected: boolean
  readonly hasDigitalSignature: boolean
  readonly encryptionLevel: string | null
  readonly ownerPassword: boolean
  readonly userPassword: boolean
}

// --- Page Selection ---
export type PageSelectionMode = "all" | "custom" | "odd" | "even"

// --- Conversion Settings ---
export interface ConversionSettings {
  readonly standard: PdfAStandard
  readonly conversionMode: ConversionMode
  readonly pageSelection: PageSelectionMode
  readonly customPageRange: string
  readonly embedFonts: boolean
  readonly flattenAnnotations: boolean
  readonly removeUnsupportedAnnotations: boolean
  readonly removeJavaScript: boolean
  readonly removeMultimedia: boolean
  readonly removeTransparency: boolean
  readonly removeEncryption: boolean
  readonly embedIccProfile: boolean
  readonly preserveMetadata: boolean
  readonly colourSpace: ColourSpace
  readonly title: string
  readonly author: string
  readonly subject: string
  readonly keywords: string
  readonly creator: string
  readonly producer: string
  readonly language: string
}

export const DEFAULT_CONVERSION_SETTINGS: ConversionSettings = {
  standard: "pdfa-2b",
  conversionMode: "repair",
  pageSelection: "all",
  customPageRange: "",
  embedFonts: true,
  flattenAnnotations: true,
  removeUnsupportedAnnotations: true,
  removeJavaScript: true,
  removeMultimedia: true,
  removeTransparency: true,
  removeEncryption: true,
  embedIccProfile: true,
  preserveMetadata: true,
  colourSpace: "rgb",
  title: "",
  author: "",
  subject: "",
  keywords: "",
  creator: "PDFWorld",
  producer: "PDFWorld PDF/A Converter",
  language: "en",
}

// --- PDF File Status ---
export type PdfFileStatus = "pending" | "loading" | "loaded" | "validating" | "validated" | "converting" | "converted" | "error"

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
  readonly validationReport: ValidationReport | null
  readonly metadata: DocumentMetadata | null
  readonly fonts: readonly FontInfo[]
  readonly security: SecurityInfo | null
  readonly uploadedAt: number
  readonly error: string | null
  readonly password: string | null
}

// --- Conversion Job Status ---
export type ConversionJobStatus = "queued" | "validating" | "repairing" | "converting" | "completed" | "failed" | "cancelled"

// --- Conversion Job ---
export interface ConversionJob {
  readonly id: string
  readonly fileId: string
  readonly fileName: string
  readonly status: ConversionJobStatus
  readonly progress: number
  readonly message: string
  readonly result: ConversionResult | null
  readonly validationReport: ValidationReport | null
  readonly repairActions: readonly RepairAction[]
  readonly error: string | null
  readonly startedAt: number | null
  readonly completedAt: number | null
}

// --- Conversion Result ---
export interface ConversionResult {
  readonly blob: Blob
  readonly filename: string
  readonly format: OutputFormat
  readonly standard: PdfAStandard
  readonly pageCount: number
  readonly isValid: boolean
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
