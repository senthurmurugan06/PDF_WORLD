/**
 * Word Analyzer
 *
 * Analyzes DOC/DOCX documents for features, metadata, and statistics.
 * Uses mammoth for DOCX parsing.
 */

import mammoth from 'mammoth';
import type {
  DocumentAnalyzer,
  DocumentAnalysis,
  SupportedFileType,
  DocumentFeatures,
  DocumentMetadata,
  AnalysisWarning,
} from '../types';
import { extractBasicMetadata } from '../shared/metadataExtractor';
import { calculateTextStatistics } from '../shared/statisticsCalculator';
import { detectLanguage } from '../shared/languageDetector';
import { calculateComplexity } from '../shared/complexityCalculator';
import { analyzeEngineCompatibility } from '../compatibility/engineCompatibilityAnalyzer';

export class WordAnalyzer implements DocumentAnalyzer {
  readonly supportedTypes: readonly SupportedFileType[] = ['doc', 'docx', 'rtf'];

  canAnalyze(file: File): boolean {
    const ext = file.name.toLowerCase().split('.').pop();
    return ext === 'doc' || ext === 'docx' || ext === 'rtf' ||
      file.type === 'application/msword' ||
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }

  async analyze(file: File, signal?: AbortSignal): Promise<DocumentAnalysis> {
    const start = Date.now();
    const warnings: AnalysisWarning[] = [];
    const ext = file.name.toLowerCase().split('.').pop() || 'docx';

    try {
      const arrayBuffer = await file.arrayBuffer();

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Extract HTML content from DOCX
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const html = result.value;

      // Extract raw text for statistics
      const rawResult = await mammoth.extractRawText({ arrayBuffer });
      const rawText = rawResult.value;

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Detect features from HTML
      const features = this.detectFeatures(html);

      // Statistics
      const statistics = calculateTextStatistics(rawText, {
        pageCount: 1, // DOCX doesn't have fixed pages
        imageCount: features.hasImages ? 1 : 0,
        tableCount: features.hasTables ? 1 : 0,
        hyperlinkCount: features.hasHyperlinks ? 1 : 0,
      });

      // Language
      const language = detectLanguage(rawText);

      // Complexity
      const complexity = calculateComplexity({
        pageCount: 1,
        wordCount: statistics.wordCount,
        imageCount: statistics.imageCount,
        tableCount: statistics.tableCount,
        chartCount: 0,
        formFieldCount: 0,
        hyperlinkCount: statistics.hyperlinkCount,
        features,
        languageConfidence: language.confidence,
      });

      // Engine compatibility
      const engineCompatibility = analyzeEngineCompatibility({
        fileType: ext as SupportedFileType,
        fileCategory: 'word',
        fileSize: file.size,
        pageCount: 1,
        features,
        statistics,
      });

      // Metadata
      const metadata: DocumentMetadata = {
        pageCount: 1,
        fileSize: file.size,
        mimeType: extractBasicMetadata(file).mimeType,
        fileExtension: ext,
        orientation: 'portrait',
      };

      return {
        fileName: file.name,
        fileType: ext as SupportedFileType,
        fileCategory: 'word',
        fileSize: file.size,
        mimeType: metadata.mimeType,
        metadata,
        features,
        statistics,
        language,
        complexity,
        engineCompatibility,
        warnings,
        analysisDurationMs: Date.now() - start,
        analysisTimestamp: new Date(),
      };
    } catch (error) {
      if (error instanceof Error && error.message === 'Analysis aborted') throw error;

      warnings.push({
        severity: 'warning',
        code: 'WORD_PARSE_ERROR',
        message: 'Could not fully parse Word document',
        details: error instanceof Error ? error.message : 'Unknown error',
      });

      return this.createFallbackResult(file, warnings, Date.now() - start);
    }
  }

  private detectFeatures(html: string): DocumentFeatures {
    const lowerHtml = html.toLowerCase();
    return {
      scanned: false,
      encrypted: false,
      passwordProtected: false,
      hasDigitalSignature: false,
      hasForms: false,
      hasOcrRequired: false,
      hasEmbeddedFonts: false,
      hasImages: /<img\s/i.test(html),
      hasTables: /<table[\s>]/i.test(html),
      hasCharts: false,
      hasShapes: false,
      hasHyperlinks: /<a\s/i.test(html),
      hasHeaders: /<h[1-6][\s>]/i.test(html),
      hasFooters: false,
      hasWatermarks: false,
      hasQrCodes: false,
      hasBarcodes: false,
      hasComments: lowerHtml.includes('comment') || lowerHtml.includes('annotation'),
      hasBookmarks: /<a\s+name/i.test(html) || /id=["']bookmark/i.test(html),
      hasAttachments: false,
      hasLogos: false,
    };
  }

  private createFallbackResult(
    file: File,
    warnings: AnalysisWarning[],
    durationMs: number,
  ): DocumentAnalysis {
    const basicMeta = extractBasicMetadata(file);
    return {
      fileName: file.name,
      fileType: 'docx',
      fileCategory: 'word',
      fileSize: file.size,
      mimeType: basicMeta.mimeType,
      metadata: { ...basicMeta, pageCount: 1, orientation: 'portrait' },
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
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 1000,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 20, level: 'simple', factors: [] },
      engineCompatibility: analyzeEngineCompatibility({
        fileType: 'docx', fileCategory: 'word', fileSize: file.size,
        pageCount: 1, features: {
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
          estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 1000,
        },
      }),
      warnings,
      analysisDurationMs: durationMs,
      analysisTimestamp: new Date(),
    };
  }
}

export function createWordAnalyzer(): WordAnalyzer {
  return new WordAnalyzer();
}
