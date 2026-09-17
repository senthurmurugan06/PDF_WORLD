// ============================================================
// Office Benchmark Types
// Types specific to Office-to-PDF fidelity benchmarking
// ============================================================

// ── Configuration ─────────────────────────────────────────────

export interface OfficeBenchmarkConfig {
  /** Path to the benchmark dataset directory */
  datasetDir: string

  /** Output directory for all generated files */
  outputDir: string

  /** Whether to enable visual comparison (requires reference PDFs) */
  enableVisualComparison: boolean

  /** Regression thresholds */
  thresholds: RegressionThresholds

  /** Maximum concurrent conversions */
  maxConcurrency: number

  /** Conversion timeout in ms */
  conversionTimeout: number

  /** LibreOffice binary path override */
  libreOfficePath?: string
}

export interface RegressionThresholds {
  /** Overall similarity PASS threshold (0-1) */
  pass: number
  /** Overall similarity WARNING threshold (0-1) */
  warning: number
  /** Below this is FAIL */
  fail: number
}

export const DEFAULT_REGRESSION_THRESHOLDS: RegressionThresholds = {
  pass: 0.98,
  warning: 0.95,
  fail: 0.0,
}

// ── Discovered Files ──────────────────────────────────────────

export type OfficeFormat = 'docx' | 'pptx' | 'xlsx' | 'xls'

export interface DiscoveredFile {
  /** Absolute path to the Office file */
  filePath: string
  /** Relative path from dataset root */
  relativePath: string
  /** File name */
  fileName: string
  /** Format */
  format: OfficeFormat
  /** File size in bytes */
  fileSize: number
  /** Associated reference PDF path (if exists) */
  referencePdfPath?: string
}

// ── Conversion Result ─────────────────────────────────────────

export type ConversionStatus =
  | 'PASS'
  | 'FAIL'
  | 'CONVERSION_FAILED'
  | 'QUALITY_FAILED'
  | 'REFERENCE_NOT_AVAILABLE'

export interface OfficeConversionResult {
  /** Source file info */
  source: DiscoveredFile

  /** Conversion status (legacy - for backwards compat) */
  status: ConversionStatus

  /** Detailed status breakdown for each stage */
  detailedStatus: DetailedResultStatus

  /** Engine used */
  engine: string

  /** Output PDF buffer */
  outputPdfBuffer?: Buffer

  /** Output PDF path */
  outputPdfPath?: string

  /** Structural validation */
  structural: StructuralValidation

  /** Visual comparison (null if no reference) */
  visual: VisualComparison | null

  /** Performance metrics */
  performance: PerformanceMetrics

  /** Warnings */
  warnings: string[]

  /** Errors */
  errors: string[]
}

// ── Structural Validation ─────────────────────────────────────

export interface PageDiagnostic {
  /** Page number (1-indexed) */
  pageNumber: number
  /** Content stream object reference(s) */
  contentObjects: number[]
  /** Extracted/decompressed stream length in characters */
  streamLength: number
  /** Character count of text operators (BT...ET blocks with Tj/TJ) */
  textCharacters: number
  /** Number of image/object references (Do operators) */
  visibleObjects: number
  /** Whether page has path/drawing operators */
  hasDrawingOperators: boolean
  /** Whether page has form XObjects */
  hasFormXObjects: boolean
  /** Final classification */
  classification: 'BLANK' | 'NOT_BLANK'
  /** Reason for classification */
  reason: string
}

export interface StructuralValidation {
  /** Whether PDF is valid */
  validPdf: boolean
  /** Page count */
  pageCount: number
  /** Page dimensions */
  pageDimensions: Array<{ width: number; height: number }>
  /** Has text content */
  hasTextContent: boolean
  /** Has images */
  hasImages: boolean
  /** Blank page numbers (1-indexed) */
  blankPages: number[]
  /** Per-page diagnostic information */
  pageDiagnostics: PageDiagnostic[]
  /** File size of output PDF */
  outputSize: number
  /** Quality score from PdfQualityValidator (0-100) */
  qualityScore: number
  /** Validation warnings */
  warnings?: string[]
}

// ── Visual Comparison ─────────────────────────────────────────

export interface VisualComparison {
  /** Whether reference was available */
  referenceAvailable: boolean
  /** Reference page count */
  referencePageCount: number
  /** Output page count */
  outputPageCount: number
  /** Whether page counts match exactly */
  pageCountMatch: boolean
  /** Pages missing from output (exist in reference but not output) */
  missingPages: number[]
  /** Extra pages in output (exist in output but not reference) */
  extraPages: number[]
  /** Page-by-page similarity scores (only for pages present in both) */
  pageScores: PageSimilarityScore[]
  /** Overall similarity (0-1) - only from pages with both ref and generated */
  overallSimilarity: number
  /** Pages that failed the threshold */
  failedPages: number[]
}

export interface PageSimilarityScore {
  /** Page number (1-indexed) */
  pageNumber: number
  /** Visual similarity score (0-1) */
  similarity: number
  /** Whether this page passed */
  passed: boolean
  /** Path to reference page image */
  referenceImagePath?: string
  /** Path to generated page image */
  generatedImagePath?: string
  /** Path to diff image (only if below threshold and diff generated) */
  diffImagePath?: string
}

// ── Status Fields ──────────────────────────────────────────────

export type DetailedStatus = 'PASS' | 'FAIL' | 'SKIP' | 'N/A'

export interface DetailedResultStatus {
  /** Conversion status: did LibreOffice produce a PDF? */
  conversionStatus: DetailedStatus
  /** Structural validation status: valid PDF with text content? */
  structuralStatus: DetailedStatus
  /** Page count status: do page counts match reference? */
  pageCountStatus: DetailedStatus
  /** Visual similarity status: did visual comparison pass? */
  visualStatus: DetailedStatus
  /** Final combined status */
  finalStatus: DetailedStatus
}

// ── Performance Metrics ───────────────────────────────────────

export interface PerformanceMetrics {
  /** Input file size in bytes */
  inputSize: number
  /** Output file size in bytes */
  outputSize: number
  /** Conversion duration in ms */
  conversionDurationMs: number
  /** LibreOffice process duration in ms */
  libreOfficeDurationMs: number
  /** Page count */
  pageCount: number
}

// ── Benchmark Report ──────────────────────────────────────────

export interface OfficeBenchmarkReport {
  /** Report metadata */
  metadata: ReportMetadata
  /** Summary statistics */
  summary: ReportSummary
  /** Format breakdown */
  formatBreakdown: FormatBreakdown
  /** Individual results */
  results: OfficeConversionResult[]
}

export interface ReportMetadata {
  /** Benchmark run ID */
  runId: string
  /** Start time */
  startTime: Date
  /** End time */
  endTime: Date
  /** Total duration in ms */
  durationMs: number
  /** Dataset directory */
  datasetDir: string
  /** LibreOffice version */
  libreOfficeVersion: string
  /** Configuration used */
  config: OfficeBenchmarkConfig
}

export interface ReportSummary {
  /** Total documents discovered */
  totalDocuments: number
  /** DOCX count */
  docxCount: number
  /** PPTX count */
  pptxCount: number
  /** XLSX count */
  xlsxCount: number
  /** XLS (legacy) count */
  xlsCount: number
  /** Successful conversions */
  successfulConversions: number
  /** Failed conversions */
  failedConversions: number
  /** Quality failures */
  qualityFailures: number
  /** Blank page failures */
  blankPageFailures: number
  /** Reference PDFs found */
  referencePdfsFound: number
  /** Average visual similarity (0-1, null if no references) */
  averageVisualSimilarity: number | null
  /** Minimum visual similarity */
  minVisualSimilarity: number | null
  /** Maximum visual similarity */
  maxVisualSimilarity: number | null
  /** Average conversion time in ms */
  averageConversionTimeMs: number
  /** Slowest conversion in ms */
  slowestConversionMs: number
  /** Engine used */
  engine: string
}

export interface FormatBreakdown {
  docx: FormatStats
  pptx: FormatStats
  xlsx: FormatStats
  xls: FormatStats
}

export interface FormatStats {
  files: number
  passed: number
  failed: number
  averageSimilarity: number | null
  averageConversionTimeMs: number
}
