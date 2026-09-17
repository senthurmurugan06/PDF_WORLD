/**
 * LibreOffice Headless - PDF Quality Validator
 *
 * Validates generated PDFs for integrity, blank pages, and content quality.
 * Uses pdf-lib for PDF parsing and basic analysis.
 */

import type { PdfValidationResult, ConversionLogEntry } from './types';

export interface PdfValidationConfig {
  /** Minimum text characters per page to consider it non-blank */
  minTextCharactersPerPage: number;

  /** Minimum percentage of page content area that must be occupied */
  minContentAreaPercentage: number;

  /** Maximum allowed blank pages */
  maxBlankPages: number;

  /** Expected minimum page count (0 = no minimum) */
  expectedMinPages: number;

  /** Expected maximum page count (0 = no maximum) */
  expectedMaxPages: number;

  /** Minimum quality score (0-100) to pass validation */
  minQualityScore: number;

  /** Enable detailed page-by-page analysis */
  analyzePageContent: boolean;
}

export const DEFAULT_PDF_VALIDATION_CONFIG: PdfValidationConfig = {
  minTextCharactersPerPage: 10,
  minContentAreaPercentage: 2,
  maxBlankPages: 0,
  expectedMinPages: 1,
  expectedMaxPages: 0,
  minQualityScore: 60,
  analyzePageContent: true,
};

export class PdfQualityValidator {
  private config: PdfValidationConfig;

  constructor(config?: Partial<PdfValidationConfig>) {
    this.config = { ...DEFAULT_PDF_VALIDATION_CONFIG, ...config };
  }

  /**
   * Validate a generated PDF file.
   */
  async validatePdf(pdfBuffer: Buffer, originalFilename?: string): Promise<PdfValidationResult> {
    const result: PdfValidationResult = {
      valid: true,
      pageCount: 0,
      blankPages: [],
      hasTextContent: false,
      hasImages: false,
      pageDimensions: [],
      qualityScore: 100,
      warnings: [],
      errors: [],
    };

    try {
      // Step 1: Check PDF integrity (magic bytes)
      if (!this.checkPdfIntegrity(pdfBuffer)) {
        result.valid = false;
        result.errors.push('PDF file is corrupt or not a valid PDF');
        result.qualityScore = 0;
        return result;
      }

      // Step 2: Parse PDF and extract basic info
      const pdfInfo = await this.parsePdfInfo(pdfBuffer);
      result.pageCount = pdfInfo.pageCount;
      result.pageDimensions = pdfInfo.pageDimensions;
      result.hasTextContent = pdfInfo.hasTextContent;
      result.hasImages = pdfInfo.hasImages;

      // Step 3: Check page count
      if (this.config.expectedMinPages > 0 && result.pageCount < this.config.expectedMinPages) {
        result.warnings.push(
          `Page count ${result.pageCount} is below expected minimum ${this.config.expectedMinPages}`
        );
      }

      if (this.config.expectedMaxPages > 0 && result.pageCount > this.config.expectedMaxPages) {
        result.warnings.push(
          `Page count ${result.pageCount} exceeds expected maximum ${this.config.expectedMaxPages}`
        );
      }

      if (result.pageCount === 0) {
        result.valid = false;
        result.errors.push('PDF has zero pages');
        result.qualityScore = 0;
        return result;
      }

      // Step 4: Blank page detection
      if (this.config.analyzePageContent) {
        result.blankPages = this.detectBlankPages(pdfBuffer, pdfInfo);
      }

      // Step 5: Validate blank page count
      if (result.blankPages.length > this.config.maxBlankPages) {
        result.valid = false;
        result.errors.push(
          `Found ${result.blankPages.length} blank pages (max allowed: ${this.config.maxBlankPages})`
        );
      }

      if (result.blankPages.length > 0) {
        result.warnings.push(
          `Blank pages detected at positions: ${result.blankPages.join(', ')}`
        );
      }

      // Step 6: Check for text content
      if (!result.hasTextContent && result.pageCount > 0) {
        result.warnings.push('No text content found in PDF');
      }

      // Step 7: Calculate quality score
      result.qualityScore = this.calculateQualityScore(result);

      if (result.qualityScore < this.config.minQualityScore) {
        result.valid = false;
        result.errors.push(
          `Quality score ${result.qualityScore} is below minimum ${this.config.minQualityScore}`
        );
      }
    } catch (error) {
      result.valid = false;
      result.errors.push(
        `Validation error: ${error instanceof Error ? error.message : String(error)}`
      );
      result.qualityScore = 0;
    }

    return result;
  }

  /**
   * Check PDF file integrity by examining magic bytes and structure.
   */
  private checkPdfIntegrity(buffer: Buffer): boolean {
    if (buffer.length < 8) return false;

    // Check PDF magic bytes: %PDF-
    const header = buffer.toString('ascii', 0, 8);
    if (!header.startsWith('%PDF-')) return false;

    // Check for EOF marker
    const tail = buffer.toString('ascii', Math.max(0, buffer.length - 1024));
    if (!tail.includes('%%EOF')) return false;

    return true;
  }

  /**
   * Parse PDF to extract page count, dimensions, and content indicators.
   */
  private async parsePdfInfo(buffer: Buffer): Promise<{
    pageCount: number;
    pageDimensions: Array<{ width: number; height: number }>;
    hasTextContent: boolean;
    hasImages: boolean;
  }> {
    const text = buffer.toString('latin1');
    const pageCount = this.extractPageCount(text);
    const pageDimensions = this.extractPageDimensions(text);
    const hasTextContent = this.checkForTextContent(text);
    const hasImages = this.checkForImages(text);

    return {
      pageCount,
      pageDimensions,
      hasTextContent,
      hasImages,
    };
  }

  /**
   * Extract page count from PDF cross-reference or page tree.
   */
  private extractPageCount(pdfText: string): number {
    // Try /Count in page tree
    const countMatch = pdfText.match(/\/Type\s*\/Pages[\s\S]*?\/Count\s+(\d+)/);
    if (countMatch) {
      return parseInt(countMatch[1], 10);
    }

    // Count /Type /Page entries (not /Pages)
    const pageMatches = pdfText.match(/\/Type\s*\/Page\b(?!\s*s)/g);
    if (pageMatches) {
      return pageMatches.length;
    }

    // Fallback: count page objects
    const objMatches = pdfText.match(/(\d+)\s+0\s+obj[\s\S]*?\/Type\s*\/Page\b/g);
    return objMatches?.length || 0;
  }

  /**
   * Extract page dimensions from PDF.
   */
  private extractPageDimensions(pdfText: string): Array<{ width: number; height: number }> {
    const dimensions: Array<{ width: number; height: number }> = [];

    // Match MediaBox or CropBox entries
    const mediaBoxRegex = /\/MediaBox\s*\[([^\]]+)\]/g;
    let match;

    while ((match = mediaBoxRegex.exec(pdfText)) !== null) {
      const coords = match[1].trim().split(/\s+/).map(Number);
      if (coords.length === 4) {
        const width = Math.abs(coords[2] - coords[0]);
        const height = Math.abs(coords[3] - coords[1]);
        if (width > 0 && height > 0) {
          dimensions.push({ width, height });
        }
      }
    }

    return dimensions;
  }

  /**
   * Check if PDF contains text content by looking for text streams.
   */
  private checkForTextContent(pdfText: string): boolean {
    // Check for BT/ET (Begin Text/End Text) operators
    const textOperators = pdfText.match(/\bBT\b[\s\S]*?\bET\b/g);
    if (textOperators && textOperators.length > 0) {
      // Check if there are actual Tj or TJ operators (text drawing)
      const hasTextDrawing = textOperators.some(op => /\bT[jJ]\b/.test(op));
      return hasTextDrawing;
    }

    return false;
  }

  /**
   * Check if PDF contains images.
   */
  private checkForImages(pdfText: string): boolean {
    // Check for image XObjects
    const hasImageXObjects = /\/Subtype\s*\/Image\b/.test(pdfText);

    // Check for inline images
    const hasInlineImages = /\bBI\b[\s\S]*?\bID\b[\s\S]*?\bEI\b/.test(pdfText);

    return hasImageXObjects || hasInlineImages;
  }

  /**
   * Detect blank pages in the PDF.
   *
   * A page is considered blank if:
   * - It has no text content operators
   * - It has no image content
   * - The content stream is empty or minimal
   */
  private detectBlankPages(
    buffer: Buffer,
    pdfInfo: { pageCount: number; pageDimensions: Array<{ width: number; height: number }> }
  ): number[] {
    const blankPages: number[] = [];
    const text = buffer.toString('latin1');

    // Split PDF into page objects
    const pageObjects = this.extractPageObjects(text);

    for (let i = 0; i < pdfInfo.pageCount; i++) {
      const pageContent = pageObjects[i] || '';

      // Check if page has meaningful content
      const hasText = /\bBT\b[\s\S]*?\bT[jJ]\b[\s\S]*?\bET\b/.test(pageContent);
      const hasImages = /\/Subtype\s*\/Image\b/.test(pageContent);
      const hasDrawings = /\b[mMlLcC]\b/.test(pageContent) || /\/Subtype\s*\/Path\b/.test(pageContent);

      // Consider page blank if it has no text, images, or significant drawings
      if (!hasText && !hasImages && !hasDrawings) {
        // Additional check: look for content stream length
        const contentLength = this.estimateContentLength(pageContent);
        if (contentLength < 100) {
          blankPages.push(i + 1); // 1-indexed
        }
      }
    }

    return blankPages;
  }

  /**
   * Extract page objects from PDF for analysis.
   */
  private extractPageObjects(pdfText: string): string[] {
    const pages: string[] = [];
    const pageRegex = /(\d+)\s+0\s+obj[\s\S]*?\/Type\s*\/Page\b[\s\S]*?endobj/g;
    let match;

    while ((match = pageRegex.exec(pdfText)) !== null) {
      pages.push(match[0]);
    }

    return pages;
  }

  /**
   * Estimate the content length of a page's content stream.
   */
  private estimateContentLength(pageContent: string): number {
    const streamMatch = pageContent.match(/stream\r?\n([\s\S]*?)\r?\nendstream/);
    if (streamMatch) {
      return streamMatch[1].length;
    }
    return 0;
  }

  /**
   * Calculate an overall quality score for the PDF.
   */
  private calculateQualityScore(result: PdfValidationResult): number {
    let score = 100;

    // Deduct for blank pages
    if (result.pageCount > 0) {
      const blankRatio = result.blankPages.length / result.pageCount;
      score -= blankRatio * 50;
    }

    // Deduct for missing text
    if (!result.hasTextContent && result.pageCount > 0) {
      score -= 20;
    }

    // Deduct for zero pages
    if (result.pageCount === 0) {
      score = 0;
    }

    // Deduct for errors
    score -= result.errors.length * 15;

    // Deduct for warnings
    score -= result.warnings.length * 5;

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Generate a conversion log entry from validation results.
   */
  createLogEntry(
    conversionId: string,
    inputFormat: string,
    inputSize: number,
    outputBuffer: Buffer,
    validation: PdfValidationResult,
    duration: number,
    engineVersion: string
  ): ConversionLogEntry {
    return {
      conversionId,
      inputFormat,
      inputSize,
      engine: 'libreoffice-headless',
      engineVersion,
      startTime: new Date(Date.now() - duration),
      endTime: new Date(),
      duration,
      outputSize: outputBuffer.length,
      pageCount: validation.pageCount,
      warnings: validation.warnings,
      errors: validation.errors,
      missingFonts: [],
      blankPages: validation.blankPages,
      validationStatus: validation.valid ? 'passed' : 'failed',
      qualityScore: validation.qualityScore,
    };
  }
}
