/**
 * Image Analyzer
 *
 * Analyzes image files (JPG, PNG, WEBP, BMP, TIFF, SVG)
 * for dimensions, color depth, and metadata.
 */

import type {
  DocumentAnalyzer,
  DocumentAnalysis,
  SupportedFileType,
  DocumentFeatures,
  DocumentMetadata,
  PageSize,
  AnalysisWarning,
} from '../types';
import { extractBasicMetadata, detectOrientation } from '../shared/metadataExtractor';
import { calculatePageStatistics } from '../shared/statisticsCalculator';
import { createMinimalComplexity } from '../shared/complexityCalculator';
import { analyzeEngineCompatibility } from '../compatibility/engineCompatibilityAnalyzer';

const IMAGE_TYPES: readonly SupportedFileType[] = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'svg'];

export class ImageAnalyzer implements DocumentAnalyzer {
  readonly supportedTypes: readonly SupportedFileType[] = [...IMAGE_TYPES];

  canAnalyze(file: File): boolean {
    return file.type.startsWith('image/') ||
      IMAGE_TYPES.some((t) => file.name.toLowerCase().endsWith(`.${t}`));
  }

  async analyze(file: File, signal?: AbortSignal): Promise<DocumentAnalysis> {
    const start = Date.now();
    const warnings: AnalysisWarning[] = [];
    const ext = file.name.toLowerCase().split('.').pop() || 'png';

    try {
      const basicMeta = extractBasicMetadata(file);

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Handle SVG separately (text-based)
      if (ext === 'svg') {
        return this.analyzeSvg(file, basicMeta, warnings, start);
      }

      // Load image to get dimensions
      const dimensions = await this.getImageDimensions(file);

      if (signal?.aborted) throw new Error('Analysis aborted');

      const pageSize: PageSize = {
        width: dimensions.width,
        height: dimensions.height,
        unit: 'px',
      };

      const orientation = detectOrientation(dimensions.width, dimensions.height);

      // Detect features
      const features = this.detectFeatures(ext);

      // Statistics
      const statistics = calculatePageStatistics(1, { hasImages: true });

      // Complexity
      const complexity = createMinimalComplexity(1, true);

      // Engine compatibility
      const engineCompatibility = analyzeEngineCompatibility({
        fileType: ext as SupportedFileType,
        fileCategory: 'image',
        fileSize: file.size,
        pageCount: 1,
        features,
        statistics,
      });

      // Metadata
      const metadata: DocumentMetadata = {
        pageCount: 1,
        fileSize: file.size,
        mimeType: basicMeta.mimeType,
        fileExtension: ext,
        orientation,
        pageSize,
      };

      return {
        fileName: file.name,
        fileType: ext as SupportedFileType,
        fileCategory: 'image',
        fileSize: file.size,
        mimeType: basicMeta.mimeType,
        metadata,
        features,
        statistics,
        language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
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
        code: 'IMAGE_PARSE_ERROR',
        message: 'Could not fully parse image file',
        details: error instanceof Error ? error.message : 'Unknown error',
      });

      return this.createFallbackResult(file, warnings, Date.now() - start);
    }
  }

  private analyzeSvg(
    file: File,
    _basicMeta: ReturnType<typeof extractBasicMetadata>,
    warnings: AnalysisWarning[],
    start: number,
  ): Promise<DocumentAnalysis> {
    return file.text().then((svgText) => {
      // Parse SVG dimensions from viewBox or width/height
      const viewBoxMatch = svgText.match(/viewBox=["']([^"']*)["']/);
      const widthMatch = svgText.match(/width=["'](\d+(?:\.\d+)?)/);
      const heightMatch = svgText.match(/height=["'](\d+(?:\.\d+)?)/);

      let width = 800;
      let height = 600;

      if (viewBoxMatch) {
        const parts = viewBoxMatch[1].split(/\s+/).map(Number);
        if (parts.length >= 4) {
          width = parts[2];
          height = parts[3];
        }
      } else if (widthMatch && heightMatch) {
        width = parseFloat(widthMatch[1]);
        height = parseFloat(heightMatch[1]);
      }

      const pageSize: PageSize = { width, height, unit: 'px' };
      const orientation = detectOrientation(width, height);

      // Check for text, images, paths in SVG
      const hasText = /<text[\s>]/i.test(svgText);
      const hasImages = /<image[\s>]/i.test(svgText);
      const hasPaths = /<path[\s>]/i.test(svgText);

      const features: DocumentFeatures = {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: svgText.includes('font-family'),
        hasImages,
        hasTables: false,
        hasCharts: false,
        hasShapes: hasPaths,
        hasHyperlinks: /<a[\s>]/i.test(svgText),
        hasHeaders: false, hasFooters: false,
        hasWatermarks: svgText.toLowerCase().includes('watermark'),
        hasQrCodes: false, hasBarcodes: false,
        hasComments: false, hasBookmarks: false,
        hasAttachments: false, hasLogos: false,
      };

      const metadata: DocumentMetadata = {
        pageCount: 1,
        fileSize: file.size,
        mimeType: 'image/svg+xml',
        fileExtension: 'svg',
        orientation,
        pageSize,
      };

      return {
        fileName: file.name,
        fileType: 'svg',
        fileCategory: 'image',
        fileSize: file.size,
        mimeType: 'image/svg+xml',
        metadata,
        features,
        statistics: calculatePageStatistics(1, { hasImages }),
        language: { primaryLanguage: hasText ? 'unknown' : 'unknown', languages: [], confidence: 0 },
        complexity: createMinimalComplexity(1, hasImages),
        engineCompatibility: analyzeEngineCompatibility({
          fileType: 'svg', fileCategory: 'image', fileSize: file.size,
          pageCount: 1, features, statistics: calculatePageStatistics(1),
        }),
        warnings,
        analysisDurationMs: Date.now() - start,
        analysisTimestamp: new Date(),
      };
    });
  }

  private getImageDimensions(file: File): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };

      img.src = url;
    });
  }

  private detectFeatures(ext: string): DocumentFeatures {
    return {
      scanned: false,
      encrypted: false,
      passwordProtected: false,
      hasDigitalSignature: false,
      hasForms: false,
      hasOcrRequired: ext === 'tiff' || ext === 'bmp',
      hasEmbeddedFonts: false,
      hasImages: true,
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
  }

  private createFallbackResult(
    file: File,
    warnings: AnalysisWarning[],
    durationMs: number,
  ): DocumentAnalysis {
    const basicMeta = extractBasicMetadata(file);
    const ext = file.name.toLowerCase().split('.').pop() || 'png';
    return {
      fileName: file.name,
      fileType: ext as SupportedFileType,
      fileCategory: 'image',
      fileSize: file.size,
      mimeType: basicMeta.mimeType,
      metadata: { ...basicMeta, pageCount: 1, orientation: 'unknown' },
      features: {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: false, hasImages: true, hasTables: false,
        hasCharts: false, hasShapes: false, hasHyperlinks: false,
        hasHeaders: false, hasFooters: false, hasWatermarks: false,
        hasQrCodes: false, hasBarcodes: false, hasComments: false,
        hasBookmarks: false, hasAttachments: false, hasLogos: false,
      },
      statistics: calculatePageStatistics(1, { hasImages: true }),
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: createMinimalComplexity(1, true),
      engineCompatibility: analyzeEngineCompatibility({
        fileType: ext as SupportedFileType, fileCategory: 'image',
        fileSize: file.size, pageCount: 1,
        features: {
          scanned: false, encrypted: false, passwordProtected: false,
          hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
          hasEmbeddedFonts: false, hasImages: true, hasTables: false,
          hasCharts: false, hasShapes: false, hasHyperlinks: false,
          hasHeaders: false, hasFooters: false, hasWatermarks: false,
          hasQrCodes: false, hasBarcodes: false, hasComments: false,
          hasBookmarks: false, hasAttachments: false, hasLogos: false,
        },
        statistics: calculatePageStatistics(1),
      }),
      warnings,
      analysisDurationMs: durationMs,
      analysisTimestamp: new Date(),
    };
  }
}

export function createImageAnalyzer(): ImageAnalyzer {
  return new ImageAnalyzer();
}
