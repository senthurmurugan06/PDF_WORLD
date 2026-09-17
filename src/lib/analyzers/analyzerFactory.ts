/**
 * Analyzer Factory
 *
 * Central factory for creating and managing document analyzers.
 * Routes files to the appropriate analyzer based on file type.
 */

import type {
  DocumentAnalyzer,
  DocumentAnalysis,
  SupportedFileType,
  AnalyzerConfig,
} from './types';
import { createPDFAnalyzer } from './pdf/pdfAnalyzer';
import { createWordAnalyzer } from './word/wordAnalyzer';
import { createExcelAnalyzer } from './excel/excelAnalyzer';
import { createPowerPointAnalyzer } from './powerpoint/powerpointAnalyzer';
import { createImageAnalyzer } from './image/imageAnalyzer';
import { createHtmlAnalyzer } from './html/htmlAnalyzer';

/**
 * Analyzer Factory
 *
 * Creates and manages document analyzers.
 * Provides a unified interface for analyzing any supported document type.
 */
export class AnalyzerFactory {
  private analyzers: DocumentAnalyzer[] = [];
  private config: AnalyzerConfig;

  constructor(config?: Partial<AnalyzerConfig>) {
    this.config = {
      enableOcrDetection: true,
      enableLanguageDetection: true,
      enableComplexityAnalysis: true,
      enableEngineCompatibility: true,
      maxFileSizeForFullAnalysis: 50 * 1024 * 1024,
      timeoutMs: 30000,
      ...config,
    };

    // Register all built-in analyzers
    this.analyzers = [
      createPDFAnalyzer(),
      createWordAnalyzer(),
      createExcelAnalyzer(),
      createPowerPointAnalyzer(),
      createImageAnalyzer(),
      createHtmlAnalyzer(),
    ];
  }

  /**
   * Analyze a document file
   *
   * Automatically routes to the correct analyzer based on file type.
   */
  async analyze(
    file: File,
    signal?: AbortSignal,
  ): Promise<DocumentAnalysis> {
    const analyzer = this.findAnalyzer(file);

    if (!analyzer) {
      return this.createUnsupportedResult(file);
    }

    // Check file size limit
    if (file.size > this.config.maxFileSizeForFullAnalysis) {
      return this.createOversizedResult(file, analyzer);
    }

    try {
      return await analyzer.analyze(file, signal);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw error; // Re-throw abort errors
      }

      return this.createErrorResult(file, error);
    }
  }

  /**
   * Analyze multiple files in parallel
   */
  async analyzeAll(
    files: File[],
    signal?: AbortSignal,
  ): Promise<DocumentAnalysis[]> {
    const promises = files.map((file) => this.analyze(file, signal));
    return Promise.all(promises);
  }

  /**
   * Check if a file can be analyzed
   */
  canAnalyze(file: File): boolean {
    return this.findAnalyzer(file) !== null;
  }

  /**
   * Get supported file types
   */
  getSupportedTypes(): readonly SupportedFileType[] {
    const types: SupportedFileType[] = [];
    for (const analyzer of this.analyzers) {
      types.push(...analyzer.supportedTypes);
    }
    return types;
  }

  /**
   * Register a custom analyzer
   */
  registerAnalyzer(analyzer: DocumentAnalyzer): void {
    this.analyzers.push(analyzer);
  }

  /**
   * Find the appropriate analyzer for a file
   */
  private findAnalyzer(file: File): DocumentAnalyzer | null {
    for (const analyzer of this.analyzers) {
      if (analyzer.canAnalyze(file)) {
        return analyzer;
      }
    }
    return null;
  }

  /**
   * Create result for unsupported file types
   */
  private createUnsupportedResult(file: File): DocumentAnalysis {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'unknown';
    return {
      fileName: file.name,
      fileType: 'pdf' as SupportedFileType, // fallback
      fileCategory: 'unknown',
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      metadata: {
        pageCount: 0,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        fileExtension: ext,
        orientation: 'unknown',
      },
      features: {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: false, hasImages: false, hasTables: false,
        hasCharts: false, hasShapes: false, hasHyperlinks: false,
        hasHeaders: false, hasFooters: false, hasWatermarks: false,
        hasQrCodes: false, hasBarcodes: false, hasComments: false,
        hasBookmarks: false, hasAttachments: false, hasLogos: false,
      },
      statistics: {
        characterCount: 0, wordCount: 0, sentenceCount: 0,
        paragraphCount: 0, lineCount: 0, imageCount: 0, tableCount: 0,
        chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 0,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 0, level: 'trivial', factors: [] },
      engineCompatibility: {
        engines: [],
        recommended: 'client',
        reasons: [`File type .${ext} is not supported for analysis`],
      },
      warnings: [{
        severity: 'error',
        code: 'UNSUPPORTED_FILE_TYPE',
        message: `File type .${ext} is not supported`,
        details: 'Please use a supported file type: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, CSV, TXT, RTF, JPG, PNG, WEBP, BMP, TIFF, SVG, HTML, or Markdown',
      }],
      analysisDurationMs: 0,
      analysisTimestamp: new Date(),
    };
  }

  /**
   * Create result for oversized files
   */
  private createOversizedResult(file: File, analyzer: DocumentAnalyzer): DocumentAnalysis {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'unknown';
    const maxSize = this.config.maxFileSizeForFullAnalysis;
    return {
      fileName: file.name,
      fileType: (analyzer.supportedTypes[0] || 'pdf') as SupportedFileType,
      fileCategory: 'unknown',
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      metadata: {
        pageCount: 0,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        fileExtension: ext,
        orientation: 'unknown',
      },
      features: {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: false, hasImages: false, hasTables: false,
        hasCharts: false, hasShapes: false, hasHyperlinks: false,
        hasHeaders: false, hasFooters: false, hasWatermarks: false,
        hasQrCodes: false, hasBarcodes: false, hasComments: false,
        hasBookmarks: false, hasAttachments: false, hasLogos: false,
      },
      statistics: {
        characterCount: 0, wordCount: 0, sentenceCount: 0,
        paragraphCount: 0, lineCount: 0, imageCount: 0, tableCount: 0,
        chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 0,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 50, level: 'moderate', factors: [] },
      engineCompatibility: {
        engines: [],
        recommended: 'client',
        reasons: ['File exceeds maximum analysis size'],
      },
      warnings: [{
        severity: 'warning',
        code: 'FILE_TOO_LARGE',
        message: `File size (${(file.size / 1024 / 1024).toFixed(1)}MB) exceeds analysis limit (${(maxSize / 1024 / 1024).toFixed(0)}MB)`,
        details: 'Basic metadata only. Full analysis skipped for performance.',
      }],
      analysisDurationMs: 0,
      analysisTimestamp: new Date(),
    };
  }

  /**
   * Create result for analysis errors
   */
  private createErrorResult(file: File, error: unknown): DocumentAnalysis {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'unknown';
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      fileName: file.name,
      fileType: 'pdf' as SupportedFileType,
      fileCategory: 'unknown',
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
      metadata: {
        pageCount: 0,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        fileExtension: ext,
        orientation: 'unknown',
      },
      features: {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: false, hasImages: false, hasTables: false,
        hasCharts: false, hasShapes: false, hasHyperlinks: false,
        hasHeaders: false, hasFooters: false, hasWatermarks: false,
        hasQrCodes: false, hasBarcodes: false, hasComments: false,
        hasBookmarks: false, hasAttachments: false, hasLogos: false,
      },
      statistics: {
        characterCount: 0, wordCount: 0, sentenceCount: 0,
        paragraphCount: 0, lineCount: 0, imageCount: 0, tableCount: 0,
        chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 0,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 0, level: 'trivial', factors: [] },
      engineCompatibility: {
        engines: [],
        recommended: 'client',
        reasons: ['Analysis failed'],
      },
      warnings: [{
        severity: 'error',
        code: 'ANALYSIS_FAILED',
        message: 'Document analysis failed',
        details: errorMessage,
      }],
      analysisDurationMs: 0,
      analysisTimestamp: new Date(),
    };
  }
}

/**
 * Create an analyzer factory
 */
export function createAnalyzerFactory(
  config?: Partial<AnalyzerConfig>,
): AnalyzerFactory {
  return new AnalyzerFactory(config);
}

/**
 * Global analyzer factory instance
 */
let globalFactory: AnalyzerFactory | null = null;

/**
 * Get the global analyzer factory
 */
export function getAnalyzerFactory(config?: Partial<AnalyzerConfig>): AnalyzerFactory {
  if (!globalFactory) {
    globalFactory = new AnalyzerFactory(config);
  }
  return globalFactory;
}

/**
 * Quick analyze function (uses global factory)
 */
export async function analyzeDocument(
  file: File,
  signal?: AbortSignal,
): Promise<DocumentAnalysis> {
  return getAnalyzerFactory().analyze(file, signal);
}
