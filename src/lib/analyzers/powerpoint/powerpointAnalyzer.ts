/**
 * PowerPoint Analyzer
 *
 * Analyzes PPT/PPTX documents for features, metadata, and statistics.
 * Uses JSZip to parse PPTX structure.
 */

import JSZip from 'jszip';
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

export class PowerPointAnalyzer implements DocumentAnalyzer {
  readonly supportedTypes: readonly SupportedFileType[] = ['ppt', 'pptx'];

  canAnalyze(file: File): boolean {
    const ext = file.name.toLowerCase().split('.').pop();
    return ext === 'ppt' || ext === 'pptx' ||
      file.type === 'application/vnd.ms-powerpoint' ||
      file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  }

  async analyze(file: File, signal?: AbortSignal): Promise<DocumentAnalysis> {
    const start = Date.now();
    const warnings: AnalysisWarning[] = [];
    const ext = file.name.toLowerCase().split('.').pop() || 'pptx';

    try {
      const arrayBuffer = await file.arrayBuffer();

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Parse PPTX with JSZip
      const zip = await JSZip.loadAsync(arrayBuffer);

      // Count slides
      const slideFiles = Object.keys(zip.files).filter(
        (name) => name.match(/^ppt\/slides\/slide\d+\.xml$/),
      );
      const pageCount = slideFiles.length || 1;

      // Extract text from all slides
      let allText = '';
      let hasImages = false;
      let hasCharts = false;

      for (const slideFile of slideFiles) {
        const slideXml = await zip.file(slideFile)?.async('text');
        if (!slideXml) continue;

        // Extract text content
        const textMatches = slideXml.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) || [];
        for (const match of textMatches) {
          const text = match.replace(/<[^>]*>/g, '').trim();
          if (text) allText += text + ' ';
        }

        // Check for images
        if (slideXml.includes('r:embed') || slideXml.includes('pic:pic')) {
          hasImages = true;
        }

        // Check for charts
        if (slideXml.includes('c:chart') || slideXml.includes('chart')) {
          hasCharts = true;
        }
      }

      // Check for notes
      const noteFiles = Object.keys(zip.files).filter(
        (name) => name.match(/^ppt\/notesSlides\/notesSlide\d+\.xml$/),
      );

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Detect features
      const features = this.detectFeatures(zip, slideFiles.length, noteFiles.length);

      // Statistics
      const statistics = calculateTextStatistics(allText.trim(), {
        pageCount,
        imageCount: hasImages ? pageCount : 0,
        tableCount: features.hasTables ? 1 : 0,
      });

      // Language
      const language = detectLanguage(allText);

      // Complexity
      const complexity = calculateComplexity({
        pageCount,
        wordCount: statistics.wordCount,
        imageCount: statistics.imageCount,
        tableCount: statistics.tableCount,
        chartCount: hasCharts ? 1 : 0,
        formFieldCount: 0,
        hyperlinkCount: 0,
        features,
        languageConfidence: language.confidence,
      });

      // Engine compatibility
      const engineCompatibility = analyzeEngineCompatibility({
        fileType: ext as SupportedFileType,
        fileCategory: 'powerpoint',
        fileSize: file.size,
        pageCount,
        features,
        statistics,
      });

      // Metadata
      const metadata: DocumentMetadata = {
        pageCount,
        fileSize: file.size,
        mimeType: extractBasicMetadata(file).mimeType,
        fileExtension: ext,
        orientation: 'landscape',
      };

      return {
        fileName: file.name,
        fileType: ext as SupportedFileType,
        fileCategory: 'powerpoint',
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
        code: 'PPTX_PARSE_ERROR',
        message: 'Could not fully parse PowerPoint document',
        details: error instanceof Error ? error.message : 'Unknown error',
      });

      return this.createFallbackResult(file, warnings, Date.now() - start);
    }
  }

  private detectFeatures(
    zip: JSZip,
    slideCount: number,
    noteCount: number,
  ): DocumentFeatures {
    const fileNames = Object.keys(zip.files);
    const hasImages = fileNames.some((n) => n.match(/^ppt\/media\/image\d+\./));
    const hasNotes = noteCount > 0;
    const hasCharts = fileNames.some((n) => n.includes('chart'));

    return {
      scanned: false,
      encrypted: false,
      passwordProtected: false,
      hasDigitalSignature: false,
      hasForms: false,
      hasOcrRequired: false,
      hasEmbeddedFonts: false,
      hasImages,
      hasTables: fileNames.some((n) => n.includes('tbl')),
      hasCharts,
      hasShapes: slideCount > 0,
      hasHyperlinks: fileNames.some((n) => n === 'ppt/slides/_rels/slide1.xml.rels'),
      hasHeaders: false,
      hasFooters: hasNotes,
      hasWatermarks: false,
      hasQrCodes: false,
      hasBarcodes: false,
      hasComments: fileNames.some((n) => n.includes('comments')),
      hasBookmarks: false,
      hasAttachments: fileNames.some((n) => n.includes('embed')),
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
      fileType: 'pptx',
      fileCategory: 'powerpoint',
      fileSize: file.size,
      mimeType: basicMeta.mimeType,
      metadata: { ...basicMeta, pageCount: 1, orientation: 'landscape' },
      features: {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: false, hasImages: false, hasTables: false,
        hasCharts: false, hasShapes: true, hasHyperlinks: false,
        hasHeaders: false, hasFooters: false, hasWatermarks: false,
        hasQrCodes: false, hasBarcodes: false, hasComments: false,
        hasBookmarks: false, hasAttachments: false, hasLogos: false,
      },
      statistics: {
        characterCount: 0, wordCount: 0, sentenceCount: 0,
        paragraphCount: 0, lineCount: 0, imageCount: 0, tableCount: 0,
        chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 2000,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 30, level: 'simple', factors: [] },
      engineCompatibility: analyzeEngineCompatibility({
        fileType: 'pptx', fileCategory: 'powerpoint', fileSize: file.size,
        pageCount: 1, features: {
          scanned: false, encrypted: false, passwordProtected: false,
          hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
          hasEmbeddedFonts: false, hasImages: false, hasTables: false,
          hasCharts: false, hasShapes: true, hasHyperlinks: false,
          hasHeaders: false, hasFooters: false, hasWatermarks: false,
          hasQrCodes: false, hasBarcodes: false, hasComments: false,
          hasBookmarks: false, hasAttachments: false, hasLogos: false,
        },
        statistics: {
          characterCount: 0, wordCount: 0, sentenceCount: 0,
          paragraphCount: 0, lineCount: 0, imageCount: 0, tableCount: 0,
          chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
          estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 2000,
        },
      }),
      warnings,
      analysisDurationMs: durationMs,
      analysisTimestamp: new Date(),
    };
  }
}

export function createPowerPointAnalyzer(): PowerPointAnalyzer {
  return new PowerPointAnalyzer();
}
