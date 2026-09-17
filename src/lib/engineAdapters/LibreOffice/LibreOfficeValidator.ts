// ============================================================
// LibreOffice Validator
// Output validation before returning results
// ============================================================

import type { LibreOfficeOutputValidation, LibreOfficeOutputFormat } from './LibreOfficeTypes';

const PDF_HEADER = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF
const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4E, 0x47]); // .PNG
const JPEG_HEADER = new Uint8Array([0xFF, 0xD8, 0xFF]); // JPEG
const SVG_HEADER = new Uint8Array([0x3C, 0x3F, 0x78, 0x6D]); // <?xm

export class LibreOfficeValidator {
  validateOutput(
    data: Uint8Array,
    outputFormat: LibreOfficeOutputFormat,
    options?: {
      minFileSize?: number;
      maxFileSize?: number;
    }
  ): LibreOfficeOutputValidation {
    const errors: string[] = [];
    const warnings: string[] = [];
    let pageCount = 0;
    let hasContent = false;
    let hasMetadata = false;
    let hasFonts = false;
    let hasImages = false;
    let hasBookmarks = false;

    // Validate file exists and has content
    if (!data || data.length === 0) {
      return {
        valid: false,
        pageCount: 0,
        fileSize: 0,
        hasContent: false,
        hasMetadata: false,
        hasFonts: false,
        hasImages: false,
        hasBookmarks: false,
        errors: ['Output file is empty'],
        warnings: [],
      };
    }

    // Validate file size
    if (options?.minFileSize && data.length < options.minFileSize) {
      errors.push(`File size ${data.length} bytes is below minimum ${options.minFileSize} bytes`);
    }
    if (options?.maxFileSize && data.length > options.maxFileSize) {
      errors.push(`File size ${data.length} bytes exceeds maximum ${options.maxFileSize} bytes`);
    }

    // Validate format-specific headers
    switch (outputFormat) {
      case 'pdf':
      case 'pdf/a':
        if (!this.hasHeader(data, PDF_HEADER)) {
          errors.push('Output is not a valid PDF file');
        } else {
          hasContent = this.checkPdfContent(data);
          hasMetadata = this.checkPdfMetadata(data);
          hasFonts = this.checkPdfFonts(data);
          hasImages = this.checkPdfImages(data);
          hasBookmarks = this.checkPdfBookmarks(data);
          pageCount = this.estimatePdfPageCount(data);
        }
        break;

      case 'png':
        if (!this.hasHeader(data, PNG_HEADER)) {
          errors.push('Output is not a valid PNG file');
        } else {
          hasContent = true;
        }
        break;

      case 'jpeg':
        if (!this.hasHeader(data, JPEG_HEADER)) {
          errors.push('Output is not a valid JPEG file');
        } else {
          hasContent = true;
        }
        break;

      case 'svg':
        if (!this.hasHeader(data, SVG_HEADER)) {
          errors.push('Output is not a valid SVG file');
        } else {
          hasContent = true;
        }
        break;
    }

    // Add warnings for missing features
    if (outputFormat === 'pdf' || outputFormat === 'pdf/a') {
      if (!hasFonts) warnings.push('No embedded fonts detected');
      if (!hasImages && data.length > 10000) warnings.push('No images detected in document');
      if (pageCount === 0) warnings.push('Could not determine page count');
    }

    return {
      valid: errors.length === 0,
      pageCount,
      fileSize: data.length,
      hasContent,
      hasMetadata,
      hasFonts,
      hasImages,
      hasBookmarks,
      errors,
      warnings,
    };
  }

  private hasHeader(data: Uint8Array, header: Uint8Array): boolean {
    if (data.length < header.length) return false;
    for (let i = 0; i < header.length; i++) {
      if (data[i] !== header[i]) return false;
    }
    return true;
  }

  private checkPdfContent(data: Uint8Array): boolean {
    const text = new TextDecoder('latin1').decode(data);
    return text.includes('stream') && text.includes('endstream');
  }

  private checkPdfMetadata(data: Uint8Array): boolean {
    const text = new TextDecoder('latin1').decode(data);
    return text.includes('/Title') || text.includes('/Author') || text.includes('/Creator');
  }

  private checkPdfFonts(data: Uint8Array): boolean {
    const text = new TextDecoder('latin1').decode(data);
    return text.includes('/Font') || text.includes('/Type1') || text.includes('/TrueType');
  }

  private checkPdfImages(data: Uint8Array): boolean {
    const text = new TextDecoder('latin1').decode(data);
    return text.includes('/Image') || text.includes('/XObject') || text.includes('/DCTDecode');
  }

  private checkPdfBookmarks(data: Uint8Array): boolean {
    const text = new TextDecoder('latin1').decode(data);
    return text.includes('/Outlines') || text.includes('/Bookmark');
  }

  private estimatePdfPageCount(data: Uint8Array): number {
    const text = new TextDecoder('latin1').decode(data);
    const matches = text.match(/\/Type\s*\/Page[^s]/g);
    return matches ? matches.length : 0;
  }
}
