import { describe, it, expect, beforeEach } from 'vitest';
import { LibreOfficeValidator } from '../LibreOfficeValidator';

describe('LibreOfficeValidator', () => {
  let validator: LibreOfficeValidator;

  beforeEach(() => {
    validator = new LibreOfficeValidator();
  });

  describe('validateOutput', () => {
    it('returns error for empty data', () => {
      const result = validator.validateOutput(new Uint8Array(0), 'pdf');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output file is empty');
    });

    it('returns error for null data', () => {
      const result = validator.validateOutput(null as any, 'pdf');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output file is empty');
    });

    it('validates PDF header', () => {
      const pdfData = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x20, 0x34, 0x2E, 0x35]); // %PDF 4.5
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('detects invalid PDF header', () => {
      const invalidData = new Uint8Array([0x00, 0x00, 0x00, 0x00]);
      const result = validator.validateOutput(invalidData, 'pdf');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output is not a valid PDF file');
    });

    it('validates PNG header', () => {
      const pngData = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
      const result = validator.validateOutput(pngData, 'png');
      expect(result.valid).toBe(true);
    });

    it('detects invalid PNG header', () => {
      const invalidData = new Uint8Array([0x00, 0x00, 0x00, 0x00]);
      const result = validator.validateOutput(invalidData, 'png');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output is not a valid PNG file');
    });

    it('validates JPEG header', () => {
      const jpegData = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0]);
      const result = validator.validateOutput(jpegData, 'jpeg');
      expect(result.valid).toBe(true);
    });

    it('detects invalid JPEG header', () => {
      const invalidData = new Uint8Array([0x00, 0x00, 0x00]);
      const result = validator.validateOutput(invalidData, 'jpeg');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output is not a valid JPEG file');
    });

    it('validates SVG header', () => {
      const svgData = new TextEncoder().encode('<?xml version="1.0"?><svg></svg>');
      const result = validator.validateOutput(svgData, 'svg');
      expect(result.valid).toBe(true);
    });

    it('detects invalid SVG header', () => {
      const invalidData = new Uint8Array([0x00, 0x00, 0x00, 0x00]);
      const result = validator.validateOutput(invalidData, 'svg');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Output is not a valid SVG file');
    });

    it('validates PDF/A format', () => {
      const pdfData = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
      const result = validator.validateOutput(pdfData, 'pdf/a');
      expect(result.valid).toBe(true);
    });

    it('checks PDF content for stream markers', () => {
      const pdfContent = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nstream\nendstream\nendobj';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.hasContent).toBe(true);
    });

    it('checks PDF for metadata', () => {
      const pdfContent = '%PDF-1.4\n/Title (My Document)\n/Author (Test)';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.hasMetadata).toBe(true);
    });

    it('checks PDF for fonts', () => {
      const pdfContent = '%PDF-1.4\n/Font\n/Type1\n/TrueType';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.hasFonts).toBe(true);
    });

    it('checks PDF for images', () => {
      const pdfContent = '%PDF-1.4\n/Image\n/XObject\n/DCTDecode';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.hasImages).toBe(true);
    });

    it('checks PDF for bookmarks', () => {
      const pdfContent = '%PDF-1.4\n/Outlines\n/Bookmark';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.hasBookmarks).toBe(true);
    });

    it('estimates PDF page count', () => {
      const pdfContent = '%PDF-1.4\n/Type /Page\n/Type /Page\n/Type /Page\n';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.pageCount).toBe(3);
    });

    it('validates file size within range', () => {
      const pdfData = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
      const result = validator.validateOutput(pdfData, 'pdf', {
        minFileSize: 2,
        maxFileSize: 100,
      });
      expect(result.valid).toBe(true);
    });

    it('detects file too small', () => {
      const pdfData = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
      const result = validator.validateOutput(pdfData, 'pdf', {
        minFileSize: 100,
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('below minimum'))).toBe(true);
    });

    it('detects file too large', () => {
      const pdfData = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
      const result = validator.validateOutput(pdfData, 'pdf', {
        maxFileSize: 2,
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('exceeds maximum'))).toBe(true);
    });

    it('adds warnings for missing fonts in PDF', () => {
      const pdfContent = '%PDF-1.4\n/Type /Catalog';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.warnings).toContain('No embedded fonts detected');
    });

    it('adds warnings for missing images in large PDF', () => {
      const pdfContent = '%PDF-1.4\nstream\n' + 'x'.repeat(20000) + '\nendstream';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.warnings).toContain('No images detected in document');
    });

    it('does not add image warning for small files', () => {
      const pdfContent = '%PDF-1.4\nstream\nsmall\nendstream';
      const pdfData = new TextEncoder().encode(pdfContent);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.warnings).not.toContain('No images detected in document');
    });

    it('includes file size in result', () => {
      const pdfData = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
      const result = validator.validateOutput(pdfData, 'pdf');
      expect(result.fileSize).toBe(4);
    });
  });
});
