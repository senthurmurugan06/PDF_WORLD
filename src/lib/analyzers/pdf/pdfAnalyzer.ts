/**
 * PDF Analyzer
 *
 * Analyzes PDF documents for features, metadata, and statistics.
 * Uses pdfjs-dist for parsing with streaming support.
 */

import { pdfjsLib } from '../../pdfjs';
import type {
  DocumentAnalyzer,
  DocumentAnalysis,
  SupportedFileType,
  DocumentFeatures,
  DocumentMetadata,
  PageSize,
  AnalysisWarning,
} from '../types';
import { extractBasicMetadata, detectPageSize, detectOrientation } from '../shared/metadataExtractor';
import { calculateTextStatistics } from '../shared/statisticsCalculator';
import { detectLanguage } from '../shared/languageDetector';
import { calculateComplexity } from '../shared/complexityCalculator';
import { analyzeEngineCompatibility } from '../compatibility/engineCompatibilityAnalyzer';

/** Make all properties mutable */
type Mutable<T> = { -readonly [P in keyof T]: T[P] };

export class PDFAnalyzer implements DocumentAnalyzer {
  readonly supportedTypes: readonly SupportedFileType[] = ['pdf'];

  canAnalyze(file: File): boolean {
    return file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  }

  async analyze(file: File, signal?: AbortSignal): Promise<DocumentAnalysis> {
    const start = Date.now();
    const warnings: AnalysisWarning[] = [];

    const basicMeta = extractBasicMetadata(file);

    try {
      const arrayBuffer = await file.arrayBuffer();

      // Set up PDF.js worker
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer, useWorkerFetch: false });
      const pdf = await loadingTask.promise;

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Extract page info
      const pageCount = pdf.numPages;
      let firstPageSize: PageSize | undefined;
      let allPageSizes: PageSize[] = [];
      let totalWidth = 0;
      let totalHeight = 0;

      // Sample up to 5 pages for size detection
      const pagesToSample = Math.min(pageCount, 5);
      for (let i = 1; i <= pagesToSample; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1 });
        const size = detectPageSize(viewport.width, viewport.height);
        allPageSizes.push(size);
        totalWidth += viewport.width;
        totalHeight += viewport.height;

        if (i === 1) firstPageSize = size;
      }

      const avgWidth = totalWidth / pagesToSample;
      const avgHeight = totalHeight / pagesToSample;
      const orientation = detectOrientation(avgWidth, avgHeight);

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Extract metadata from PDF info
      const pdfMetadata = await pdf.getMetadata();
      const info = (pdfMetadata.info || {}) as Record<string, string>;
      const title = info['Title'] || undefined;
      const author = info['Author'] || undefined;
      const subject = info['Subject'] || undefined;
      const creator = info['Creator'] || undefined;
      const producer = info['Producer'] || undefined;
      const keywords = info['Keywords'] ? String(info['Keywords']).split(/[,;]+/).map((k) => k.trim()) : [];

      // Detect features from page content
      const features = await this.detectFeatures(pdf, pageCount);

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Extract text from first few pages for analysis
      let fullText = '';
      const textPages = Math.min(pageCount, 10);
      for (let i = 1; i <= textPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ');
        fullText += pageText + '\n';
      }

      // Statistics
      const statistics = calculateTextStatistics(fullText, {
        pageCount,
        imageCount: features.hasImages ? pageCount : 0,
        tableCount: features.hasTables ? 1 : 0,
        hyperlinkCount: 0,
      });

      // Language detection
      const language = detectLanguage(fullText);

      // Complexity
      const complexity = calculateComplexity({
        pageCount,
        wordCount: statistics.wordCount,
        imageCount: statistics.imageCount,
        tableCount: statistics.tableCount,
        chartCount: 0,
        formFieldCount: features.hasForms ? 1 : 0,
        hyperlinkCount: 0,
        features,
        languageConfidence: language.confidence,
        pageSize: firstPageSize,
      });

      // Engine compatibility
      const engineCompatibility = analyzeEngineCompatibility({
        fileType: 'pdf',
        fileCategory: 'pdf',
        fileSize: file.size,
        pageCount,
        features,
        statistics,
      });

      // Metadata
      const metadata: DocumentMetadata = {
        title,
        author,
        subject,
        keywords,
        creator,
        producer,
        createdAt: info['CreationDate'] ? new Date(String(info['CreationDate'])) : undefined,
        modifiedAt: info['ModDate'] ? new Date(String(info['ModDate'])) : undefined,
        pageCount,
        fileSize: file.size,
        mimeType: basicMeta.mimeType,
        fileExtension: 'pdf',
        orientation,
        pageSize: firstPageSize,
      };

      return {
        fileName: file.name,
        fileType: 'pdf',
        fileCategory: 'pdf',
        fileSize: file.size,
        mimeType: basicMeta.mimeType,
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
        code: 'PDF_PARSE_ERROR',
        message: 'Could not fully parse PDF',
        details: error instanceof Error ? error.message : 'Unknown error',
      });

      return this.createFallbackResult(file, basicMeta, warnings, Date.now() - start);
    }
  }

  private async detectFeatures(
    pdf: pdfjsLib.PDFDocumentProxy,
    pageCount: number,
  ): Promise<DocumentFeatures> {
    const features: Mutable<DocumentFeatures> = {
      scanned: false,
      encrypted: false,
      passwordProtected: false,
      hasDigitalSignature: false,
      hasForms: false,
      hasOcrRequired: false,
      hasEmbeddedFonts: false,
      hasImages: false,
      hasTables: false,
      hasCharts: false,
      hasShapes: false,
      hasHyperlinks: false,
      hasHeaders: false,
      hasFooters: false,
      hasWatermarks: false,
      hasQrCodes: false,
      hasBarcodes: false,
      hasComments: false,
      hasBookmarks: false,
      hasAttachments: false,
      hasLogos: false,
    };

    // Check if encrypted
    try {
      const firstPage = await pdf.getPage(1);
      const content = await firstPage.getTextContent();
      if (content.items.length === 0) {
        features.scanned = true;
        features.hasOcrRequired = true;
      }
    } catch {
      features.encrypted = true;
      features.passwordProtected = true;
    }

    // Check bookmarks/outline
    try {
      const outline = await pdf.getOutline();
      if (outline && outline.length > 0) {
        features.hasBookmarks = true;
      }
    } catch {
      // Silently continue
    }

    // Sample pages for visual features
    const pagesToCheck = Math.min(pageCount, 5);
    for (let i = 1; i <= pagesToCheck; i++) {
      try {
        const page = await pdf.getPage(i);
        const ops = await page.getOperatorList();

        for (const op of ops.fnArray) {
          // Image operators
          if (op === pdfjsLib.OPS.paintImageXObject || op === pdfjsLib.OPS.paintXObject) {
            features.hasImages = true;
          }
          // Path operators (shapes)
          if (op === pdfjsLib.OPS.constructPath || op === pdfjsLib.OPS.curveTo || op === pdfjsLib.OPS.lineTo) {
            features.hasShapes = true;
          }
        }

        // Check for annotations (links, forms)
        const annotations = await page.getAnnotations();
        for (const ann of annotations) {
          if (ann.subtype === 'Link') features.hasHyperlinks = true;
          if (ann.subtype === 'Widget') features.hasForms = true;
        }
      } catch {
        // Continue with other pages
      }
    }

    return features;
  }

  private createFallbackResult(
    file: File,
    basicMeta: ReturnType<typeof extractBasicMetadata>,
    warnings: AnalysisWarning[],
    durationMs: number,
  ): DocumentAnalysis {
    return {
      fileName: file.name,
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: file.size,
      mimeType: basicMeta.mimeType,
      metadata: { ...basicMeta, pageCount: 1, orientation: 'unknown' },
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
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 500,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 30, level: 'simple', factors: [] },
      engineCompatibility: analyzeEngineCompatibility({
        fileType: 'pdf', fileCategory: 'pdf', fileSize: file.size,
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
          estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 500,
        },
      }),
      warnings,
      analysisDurationMs: durationMs,
      analysisTimestamp: new Date(),
    };
  }
}

export function createPDFAnalyzer(): PDFAnalyzer {
  return new PDFAnalyzer();
}
