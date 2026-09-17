/**
 * HTML Analyzer
 *
 * Analyzes HTML/Markdown files for features, structure, and statistics.
 */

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

export class HtmlAnalyzer implements DocumentAnalyzer {
  readonly supportedTypes: readonly SupportedFileType[] = ['html', 'htm', 'md', 'markdown'];

  canAnalyze(file: File): boolean {
    const ext = file.name.toLowerCase().split('.').pop();
    return ext === 'html' || ext === 'htm' || ext === 'md' || ext === 'markdown' ||
      file.type === 'text/html' || file.type === 'text/markdown';
  }

  async analyze(file: File, signal?: AbortSignal): Promise<DocumentAnalysis> {
    const start = Date.now();
    const warnings: AnalysisWarning[] = [];
    const ext = file.name.toLowerCase().split('.').pop() || 'html';
    const isMarkdown = ext === 'md' || ext === 'markdown';

    try {
      const content = await file.text();

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Extract text (strip HTML tags)
      const text = isMarkdown
        ? this.markdownToText(content)
        : this.htmlToText(content);

      // Detect features
      const features = this.detectFeatures(content, isMarkdown);

      // Statistics
      const statistics = calculateTextStatistics(text, {
        pageCount: 1,
        imageCount: features.hasImages ? 1 : 0,
        tableCount: features.hasTables ? 1 : 0,
        hyperlinkCount: features.hasHyperlinks ? 1 : 0,
      });

      // Language
      const language = detectLanguage(text);

      // Complexity
      const complexity = calculateComplexity({
        pageCount: 1,
        wordCount: statistics.wordCount,
        imageCount: statistics.imageCount,
        tableCount: statistics.tableCount,
        chartCount: 0,
        formFieldCount: features.hasForms ? 1 : 0,
        hyperlinkCount: statistics.hyperlinkCount,
        features,
        languageConfidence: language.confidence,
      });

      // Engine compatibility
      const engineCompatibility = analyzeEngineCompatibility({
        fileType: ext as SupportedFileType,
        fileCategory: 'web',
        fileSize: file.size,
        pageCount: 1,
        features,
        statistics,
      });

      // Metadata
      const metadata = this.extractMetadata(content, file, isMarkdown);

      return {
        fileName: file.name,
        fileType: ext as SupportedFileType,
        fileCategory: 'web',
        fileSize: file.size,
        mimeType: isMarkdown ? 'text/markdown' : 'text/html',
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
        code: 'HTML_PARSE_ERROR',
        message: 'Could not fully parse HTML file',
        details: error instanceof Error ? error.message : 'Unknown error',
      });

      return this.createFallbackResult(file, warnings, Date.now() - start);
    }
  }

  private htmlToText(html: string): string {
    // Remove script and style
    let text = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    text = text.replace(/<style[\s\S]*?<\/style>/gi, '');
    // Convert block elements to newlines
    text = text.replace(/<\/(p|div|h[1-6]|li|tr|br\s*\/?)>/gi, '\n');
    // Strip remaining tags
    text = text.replace(/<[^>]*>/g, ' ');
    // Decode entities
    text = text.replace(/&nbsp;/g, ' ');
    text = text.replace(/&amp;/g, '&');
    text = text.replace(/&lt;/g, '<');
    text = text.replace(/&gt;/g, '>');
    // Collapse whitespace
    text = text.replace(/\s+/g, ' ').trim();
    return text;
  }

  private markdownToText(md: string): string {
    let text = md;
    // Remove code blocks
    text = text.replace(/```[\s\S]*?```/g, '');
    // Remove inline code
    text = text.replace(/`[^`]*`/g, '');
    // Remove images
    text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
    // Extract link text
    text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    // Remove headers markers
    text = text.replace(/^#{1,6}\s/gm, '');
    // Remove bold/italic
    text = text.replace(/[*_]{1,3}/g, '');
    // Remove blockquotes
    text = text.replace(/^>\s/gm, '');
    // Remove horizontal rules
    text = text.replace(/^[-*_]{3,}$/gm, '');
    // Collapse whitespace
    text = text.replace(/\s+/g, ' ').trim();
    return text;
  }

  private detectFeatures(content: string, isMarkdown: boolean): DocumentFeatures {
    if (isMarkdown) {
      return {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: false,
        hasImages: /!\[.*?\]\(.*?\)/.test(content),
        hasTables: /\|.*\|/.test(content) && /\n\|[-| ]+\|/.test(content),
        hasCharts: false,
        hasShapes: false,
        hasHyperlinks: /\[.*?\]\(.*?\)/.test(content),
        hasHeaders: /^#{1,6}\s/m.test(content),
        hasFooters: false, hasWatermarks: false,
        hasQrCodes: false, hasBarcodes: false,
        hasComments: false,
        hasBookmarks: false,
        hasAttachments: false, hasLogos: false,
      };
    }

    const lower = content.toLowerCase();
    return {
      scanned: false, encrypted: false, passwordProtected: false,
      hasDigitalSignature: false,
      hasForms: /<form[\s>]/i.test(content),
      hasOcrRequired: false,
      hasEmbeddedFonts: /@font-face/i.test(content),
      hasImages: /<img[\s>]/i.test(content),
      hasTables: /<table[\s>]/i.test(content),
      hasCharts: /chart|graph|plot/i.test(content),
      hasShapes: /<svg[\s>]/i.test(content),
      hasHyperlinks: /<a[\s>]/i.test(content),
      hasHeaders: /<header[\s>]/i.test(content) || /<h[1-6][\s>]/i.test(content),
      hasFooters: /<footer[\s>]/i.test(content),
      hasWatermarks: lower.includes('watermark'),
      hasQrCodes: lower.includes('qr'),
      hasBarcodes: lower.includes('barcode'),
      hasComments: /<!--[\s\S]*?-->/i.test(content),
      hasBookmarks: /<nav[\s>]/i.test(content) || /<aside[\s>]/i.test(content),
      hasAttachments: /download/i.test(content),
      hasLogos: /logo/i.test(content),
    };
  }

  private extractMetadata(
    content: string,
    file: File,
    isMarkdown: boolean,
  ): DocumentMetadata {
    let title: string | undefined;
    let author: string | undefined;

    if (isMarkdown) {
      const titleMatch = content.match(/^title:\s*(.+)$/m);
      if (titleMatch) title = titleMatch[1].trim().replace(/^["']|["']$/g, '');
      const authorMatch = content.match(/^author:\s*(.+)$/m);
      if (authorMatch) author = authorMatch[1].trim().replace(/^["']|["']$/g, '');
    } else {
      const titleMatch = content.match(/<title[^>]*>([^<]*)<\/title>/i);
      if (titleMatch) title = titleMatch[1].trim();
      const authorMatch = content.match(/<meta[^>]*name=["']author["'][^>]*content=["']([^"']*)["']/i);
      if (authorMatch) author = authorMatch[1].trim();
    }

    const basicMeta = extractBasicMetadata(file);
    return {
      ...basicMeta,
      title,
      author,
      pageCount: 1,
      orientation: 'portrait',
    };
  }

  private createFallbackResult(
    file: File,
    warnings: AnalysisWarning[],
    durationMs: number,
  ): DocumentAnalysis {
    const basicMeta = extractBasicMetadata(file);
    const ext = file.name.toLowerCase().split('.').pop() || 'html';
    return {
      fileName: file.name,
      fileType: ext as SupportedFileType,
      fileCategory: 'web',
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
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 500,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 15, level: 'simple', factors: [] },
      engineCompatibility: analyzeEngineCompatibility({
        fileType: ext as SupportedFileType, fileCategory: 'web',
        fileSize: file.size, pageCount: 1,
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
      }),
      warnings,
      analysisDurationMs: durationMs,
      analysisTimestamp: new Date(),
    };
  }
}

export function createHtmlAnalyzer(): HtmlAnalyzer {
  return new HtmlAnalyzer();
}
