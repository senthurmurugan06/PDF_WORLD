/**
 * Document Analyzer Types
 *
 * Core type definitions for the Document Analyzer Service.
 * All analyzers implement these interfaces for consistent output.
 */

// ── Supported File Types ──────────────────────────────────────────

export type SupportedFileType =
  | 'pdf' | 'doc' | 'docx' | 'ppt' | 'pptx'
  | 'xls' | 'xlsx' | 'csv' | 'txt' | 'rtf'
  | 'jpg' | 'jpeg' | 'png' | 'webp' | 'bmp' | 'tiff' | 'svg'
  | 'html' | 'htm' | 'md' | 'markdown';

export type FileCategory =
  | 'pdf' | 'word' | 'excel' | 'powerpoint' | 'image' | 'text' | 'web' | 'unknown';

export type ConversionEngineType = 'client' | 'local' | 'cloud' | 'enterprise';

// ── Document Features ─────────────────────────────────────────────

export interface DocumentFeatures {
  readonly scanned: boolean;
  readonly encrypted: boolean;
  readonly passwordProtected: boolean;
  readonly hasDigitalSignature: boolean;
  readonly hasForms: boolean;
  readonly hasOcrRequired: boolean;
  readonly hasEmbeddedFonts: boolean;
  readonly hasImages: boolean;
  readonly hasTables: boolean;
  readonly hasCharts: boolean;
  readonly hasShapes: boolean;
  readonly hasHyperlinks: boolean;
  readonly hasHeaders: boolean;
  readonly hasFooters: boolean;
  readonly hasWatermarks: boolean;
  readonly hasQrCodes: boolean;
  readonly hasBarcodes: boolean;
  readonly hasComments: boolean;
  readonly hasBookmarks: boolean;
  readonly hasAttachments: boolean;
  readonly hasLogos: boolean;
}

// ── Document Metadata ─────────────────────────────────────────────

export interface DocumentMetadata {
  readonly title?: string;
  readonly author?: string;
  readonly subject?: string;
  readonly keywords?: readonly string[];
  readonly creator?: string;
  readonly producer?: string;
  readonly createdAt?: Date;
  readonly modifiedAt?: Date;
  readonly pageCount: number;
  readonly fileSize: number;
  readonly mimeType: string;
  readonly fileExtension: string;
  readonly orientation: 'portrait' | 'landscape' | 'square' | 'unknown';
  readonly pageSize?: PageSize;
}

export interface PageSize {
  readonly width: number;
  readonly height: number;
  readonly unit: 'pt' | 'mm' | 'in' | 'px';
  readonly name?: string; // e.g., 'A4', 'Letter'
}

// ── Document Statistics ───────────────────────────────────────────

export interface DocumentStatistics {
  readonly characterCount: number;
  readonly wordCount: number;
  readonly sentenceCount: number;
  readonly paragraphCount: number;
  readonly lineCount: number;
  readonly imageCount: number;
  readonly tableCount: number;
  readonly chartCount: number;
  readonly formFieldCount: number;
  readonly hyperlinkCount: number;
  readonly estimatedReadingTimeSeconds: number;
  readonly estimatedProcessingTimeMs: number;
}

// ── Language Detection ────────────────────────────────────────────

export interface LanguageInfo {
  readonly primaryLanguage: string;
  readonly languages: readonly DetectedLanguage[];
  readonly confidence: number;
}

export interface DetectedLanguage {
  readonly code: string; // ISO 639-1
  readonly name: string;
  readonly confidence: number;
}

// ── Complexity ────────────────────────────────────────────────────

export interface ComplexityAnalysis {
  readonly score: number; // 0-100
  readonly level: 'trivial' | 'simple' | 'moderate' | 'complex' | 'highly_complex';
  readonly factors: readonly ComplexityFactor[];
}

export interface ComplexityFactor {
  readonly name: string;
  readonly weight: number;
  readonly score: number;
  readonly description: string;
}

// ── Engine Compatibility ──────────────────────────────────────────

export interface EngineCompatibility {
  readonly engines: readonly EngineCapability[];
  readonly recommended: ConversionEngineType;
  readonly reasons: readonly string[];
}

export interface EngineCapability {
  readonly type: ConversionEngineType;
  readonly available: boolean;
  readonly confidence: number; // 0-1
  readonly limitations: readonly string[];
  readonly estimatedQuality: 'low' | 'medium' | 'high' | 'perfect';
}

// ── Analysis Warnings ─────────────────────────────────────────────

export interface AnalysisWarning {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code: string;
  readonly message: string;
  readonly details?: string;
}

// ── Core Analysis Result ──────────────────────────────────────────

export interface DocumentAnalysis {
  readonly fileName: string;
  readonly fileType: SupportedFileType;
  readonly fileCategory: FileCategory;
  readonly fileSize: number;
  readonly mimeType: string;

  // Structure
  readonly metadata: DocumentMetadata;
  readonly features: DocumentFeatures;
  readonly statistics: DocumentStatistics;

  // Intelligence
  readonly language: LanguageInfo;
  readonly complexity: ComplexityAnalysis;
  readonly engineCompatibility: EngineCompatibility;

  // Quality
  readonly warnings: readonly AnalysisWarning[];

  // Performance
  readonly analysisDurationMs: number;
  readonly analysisTimestamp: Date;
}

// ── Analyzer Interface ────────────────────────────────────────────

export interface DocumentAnalyzer {
  readonly supportedTypes: readonly SupportedFileType[];

  canAnalyze(file: File): boolean;
  analyze(file: File, signal?: AbortSignal): Promise<DocumentAnalysis>;
}

// ── Analyzer Configuration ────────────────────────────────────────

export interface AnalyzerConfig {
  readonly enableOcrDetection: boolean;
  readonly enableLanguageDetection: boolean;
  readonly enableComplexityAnalysis: boolean;
  readonly enableEngineCompatibility: boolean;
  readonly maxFileSizeForFullAnalysis: number; // bytes
  readonly timeoutMs: number;
}

export const DEFAULT_ANALYZER_CONFIG: AnalyzerConfig = {
  enableOcrDetection: true,
  enableLanguageDetection: true,
  enableComplexityAnalysis: true,
  enableEngineCompatibility: true,
  maxFileSizeForFullAnalysis: 50 * 1024 * 1024, // 50MB
  timeoutMs: 30000,
};

// ── Analysis Progress ─────────────────────────────────────────────

export interface AnalysisProgress {
  readonly stage: 'reading' | 'parsing' | 'analyzing' | 'computing' | 'complete';
  readonly progress: number; // 0-100
  readonly message: string;
}

export type AnalysisProgressCallback = (progress: AnalysisProgress) => void;

// ── Factory ───────────────────────────────────────────────────────

export type AnalyzerFactory = (config?: Partial<AnalyzerConfig>) => DocumentAnalyzer;
