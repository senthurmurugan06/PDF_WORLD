// ============================================================
// Benchmark Types
// Type definitions for Enterprise Benchmark & Quality Validation
// ============================================================

import type { EngineType } from '../lib/engineFramework/EngineTypes'


// ============================================================
// Document Types
// ============================================================

export type BenchmarkDocumentType =
  | 'word'
  | 'doc'
  | 'docx'
  | 'excel'
  | 'xls'
  | 'xlsx'
  | 'powerpoint'
  | 'ppt'
  | 'pptx'
  | 'pdf'
  | 'odt'
  | 'ods'
  | 'odp'
  | 'html'
  | 'csv'
  | 'txt'
  | 'mixed'

export type DocumentCategory =
  | 'simple'
  | 'business_report'
  | 'government_form'
  | 'invoice'
  | 'contract'
  | 'research_paper'
  | 'academic_report'
  | 'financial_statement'
  | 'large_table'
  | 'complex_table'
  | 'chart'
  | 'graph'
  | 'image'
  | 'rtl_language'
  | 'unicode'
  | 'multilingual'
  | 'header_footer'
  | 'watermark'
  | 'nested_table'
  | 'bookmark'
  | 'hyperlink'
  | 'password_protected'
  | 'large_file'
  | 'corrupted'
  | 'scanned'
  | 'ocr_sample'
  | 'engineering_drawing'
  | 'medical_form'
  | 'legal_document'
  | 'presentation'
  | 'marketing_slide'
  | 'educational_slide'
  | 'animated'
  | 'embedded_font'
  | 'smartart'
  | 'wordart'
  | 'video_embedded'

// ============================================================
// Benchmark Document
// ============================================================

export interface BenchmarkDocument {
  readonly id: string
  readonly name: string
  readonly type: BenchmarkDocumentType
  readonly category: DocumentCategory
  readonly filePath: string
  readonly fileSize: number
  readonly md5Hash: string
  readonly metadata: DocumentMetadata
  readonly expectedOutputs: ExpectedOutputs
}

export interface DocumentMetadata {
  readonly title?: string
  readonly author?: string
  readonly createdDate?: Date
  readonly modifiedDate?: Date
  readonly pageCount: number
  readonly slideCount?: number
  readonly worksheetCount?: number
  readonly wordCount?: number
  readonly characterCount?: number
  readonly format: string
  readonly version?: string
}

export interface ExpectedOutputs {
  readonly pdfPath?: string
  readonly textContent?: string
  readonly imagePath?: string
  readonly metadata: ExpectedMetadata
  readonly layout: ExpectedLayout
  readonly fonts: ExpectedFonts
  readonly images: ExpectedImages
}

export interface ExpectedMetadata {
  readonly title?: string
  readonly author?: string
  readonly subject?: string
  readonly keywords?: string[]
  readonly creator?: string
  readonly producer?: string
}

export interface ExpectedLayout {
  readonly pageWidth: number
  readonly pageHeight: number
  readonly margins: { top: number; right: number; bottom: number; left: number }
  readonly columns?: number
  readonly orientation?: 'portrait' | 'landscape'
}

export interface ExpectedFonts {
  readonly embeddedFonts: string[]
  readonly requiredFonts: string[]
  readonly fontCount: number
}

export interface ExpectedImages {
  readonly imageCount: number
  readonly totalImageSize: number
  readonly minWidth?: number
  readonly minHeight?: number
}

// ============================================================
// Benchmark Result
// ============================================================

export interface BenchmarkResult {
  readonly id: string
  readonly documentId: string
  readonly engineId: string
  readonly engineType: EngineType
  readonly timestamp: Date
  readonly status: BenchmarkStatus
  readonly conversionResult: ConversionBenchmarkResult
  readonly similarityResult: SimilarityBenchmarkResult
  readonly performanceResult: PerformanceBenchmarkResult
  readonly qualityResult: QualityBenchmarkResult
  readonly regressionResult?: RegressionBenchmarkResult
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

export type BenchmarkStatus = 'passed' | 'failed' | 'warning' | 'error' | 'skipped'

export interface ConversionBenchmarkResult {
  readonly success: boolean
  readonly outputSize: number
  readonly outputHash: string
  readonly conversionTime: number
  readonly outputFormat: string
}

export interface SimilarityBenchmarkResult {
  readonly visualSimilarity: number
  readonly structuralSimilarity: number
  readonly textSimilarity: number
  readonly ocrSimilarity: number
  readonly layoutSimilarity: number
  readonly fontAccuracy: number
  readonly imageAccuracy: number
  readonly tableAccuracy: number
  readonly chartAccuracy: number
  readonly pageCountAccuracy: number
  readonly metadataAccuracy: number
  readonly overallSimilarity: number
}

export interface PerformanceBenchmarkResult {
  readonly conversionTime: number
  readonly uploadTime: number
  readonly downloadTime: number
  readonly engineRuntime: number
  readonly memoryUsage: number
  readonly cpuUsage: number
  readonly peakMemory: number
  readonly workerUtilization: number
  readonly queueTime: number
  readonly throughput: number
}

export interface QualityBenchmarkResult {
  readonly passed: boolean
  readonly score: number
  readonly threshold: number
  readonly details: QualityDetail[]
}

export interface QualityDetail {
  readonly metric: string
  readonly value: number
  readonly threshold: number
  readonly passed: boolean
  readonly message: string
}

export interface RegressionBenchmarkResult {
  readonly hasRegression: boolean
  readonly regressionType: RegressionType
  readonly severity: RegressionSeverity
  readonly details: RegressionDetail[]
  readonly baselineResultId?: string
  readonly changePercentage: number
}

export type RegressionType =
  | 'rendering'
  | 'layout'
  | 'font'
  | 'table'
  | 'image'
  | 'missing_page'
  | 'blank_page'
  | 'metadata'
  | 'performance'

export type RegressionSeverity = 'none' | 'minor' | 'moderate' | 'major' | 'critical'

export interface RegressionDetail {
  readonly type: RegressionType
  readonly description: string
  readonly expectedValue: unknown
  readonly actualValue: unknown
  readonly changePercentage: number
  readonly severity: RegressionSeverity
}

// ============================================================
// Benchmark Configuration
// ============================================================

export interface BenchmarkConfig {
  readonly engines: readonly EngineType[]
  readonly documentTypes: readonly BenchmarkDocumentType[]
  readonly categories: readonly DocumentCategory[]
  readonly similarityThresholds: SimilarityThresholds
  readonly performanceThresholds: PerformanceThresholds
  readonly regressionDetection: RegressionDetectionConfig
  readonly datasetPath: string
  readonly expectedPath: string
  readonly reportsPath: string
  readonly parallel: boolean
  readonly maxConcurrency: number
  readonly timeout: number
  readonly retries: number
}

export interface SimilarityThresholds {
  readonly word: number
  readonly excel: number
  readonly powerpoint: number
  readonly pdf: number
  readonly default: number
}

export interface PerformanceThresholds {
  readonly maxConversionTimeMs: number
  readonly maxMemoryUsageMB: number
  readonly maxCpuUsage: number
  readonly minThroughput: number
}

export interface RegressionDetectionConfig {
  readonly enabled: boolean
  readonly sensitivity: 'low' | 'medium' | 'high'
  readonly minChangePercentage: number
  readonly baselineWindow: number
  readonly requireMultipleRuns: boolean
}

// ============================================================
// Benchmark Report
// ============================================================

export interface BenchmarkReport {
  readonly id: string
  readonly startTime: Date
  readonly endTime: Date
  readonly duration: number
  readonly timestamp?: Date
  readonly config: BenchmarkConfig
  readonly summary: BenchmarkSummary
  readonly engineResults: readonly EngineBenchmarkSummary[]
  readonly documentResults: readonly DocumentBenchmarkSummary[]
  readonly regressions: readonly RegressionBenchmarkResult[]
  readonly trends: readonly TrendData[]
}

export interface BenchmarkSummary {
  readonly totalDocuments: number
  readonly totalEngines: number
  readonly totalBenchmarks: number
  readonly passedBenchmarks: number
  readonly failedBenchmarks: number
  readonly warningBenchmarks: number
  readonly skippedBenchmarks: number
  readonly averageSimilarity: number
  readonly averageRuntime: number
  readonly successRate: number
  readonly regressionCount: number
}

export interface EngineBenchmarkSummary {
  readonly engineType: EngineType
  readonly engineName: string
  readonly totalDocuments: number
  readonly passedDocuments: number
  readonly failedDocuments: number
  readonly averageSimilarity: number
  readonly averageRuntime: number
  readonly averageMemoryUsage: number
  readonly successRate: number
  readonly bestDocuments: readonly string[]
  readonly worstDocuments: readonly string[]
}

export interface DocumentBenchmarkSummary {
  readonly documentId: string
  readonly documentName: string
  readonly documentType: BenchmarkDocumentType
  readonly category: DocumentCategory
  readonly engineResults: readonly EngineDocumentResult[]
  readonly bestEngine: EngineType
  readonly worstEngine: EngineType
}

export interface EngineDocumentResult {
  readonly engineType: EngineType
  readonly similarity: number
  readonly runtime: number
  readonly passed: boolean
}

export interface TrendData {
  readonly date: Date
  readonly metric: string
  readonly value: number
  readonly engineType?: EngineType
}

// ============================================================
// Benchmark Events
// ============================================================

export type BenchmarkEventType =
  | 'BenchmarkStarted'
  | 'BenchmarkCompleted'
  | 'DocumentBenchmarkStarted'
  | 'DocumentBenchmarkCompleted'
  | 'EngineBenchmarkStarted'
  | 'EngineBenchmarkCompleted'
  | 'RegressionDetected'
  | 'ThresholdExceeded'

export interface BenchmarkEvent {
  readonly type: BenchmarkEventType
  readonly timestamp: Date
  readonly data?: Record<string, unknown>
}

// ============================================================
// Similarity Comparison
// ============================================================

export interface SimilarityComparison {
  readonly originalPath: string
  readonly convertedPath: string
  readonly visualSimilarity: number
  readonly structuralSimilarity: number
  readonly textSimilarity: number
  readonly ocrSimilarity: number
  readonly layoutSimilarity: number
  readonly pixelDifference: number
  readonly differentPixelCount: number
  readonly totalPixelCount: number
}

// ============================================================
// Performance Comparison
// ============================================================

export interface PerformanceComparison {
  readonly engineType: EngineType
  readonly documentType: BenchmarkDocumentType
  readonly avgConversionTime: number
  readonly minConversionTime: number
  readonly maxConversionTime: number
  readonly p50ConversionTime: number
  readonly p95ConversionTime: number
  readonly p99ConversionTime: number
  readonly avgMemoryUsage: number
  readonly peakMemoryUsage: number
  readonly throughput: number
  readonly sampleSize: number
}

// ============================================================
// Regression Baseline
// ============================================================

export interface RegressionBaseline {
  readonly documentId: string
  readonly engineType: EngineType
  readonly baselineResultId: string
  readonly similarity: number
  readonly runtime: number
  readonly memoryUsage: number
  readonly timestamp: Date
  readonly version: string
}
