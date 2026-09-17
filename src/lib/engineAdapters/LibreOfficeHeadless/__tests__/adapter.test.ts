/**
 * LibreOffice Headless Adapter - Unit Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LibreOfficeHeadlessAdapter, createLibreOfficeHeadlessAdapter } from '../adapter';
import { LibreOfficeHeadlessExecutor } from '../executor';
import { PdfQualityValidator } from '../validator';

vi.mock('child_process', () => {
  const mockExecFile = vi.fn();
  const mockSpawn = vi.fn().mockReturnValue({
    pid: 123,
    stdout: { on: vi.fn() },
    stderr: { on: vi.fn() },
    on: vi.fn(),
    kill: vi.fn(),
  });
  return {
    default: { execFile: mockExecFile, spawn: mockSpawn },
    execFile: mockExecFile,
    spawn: mockSpawn,
  };
});

vi.mock('fs', async () => {
  const actual = await vi.importActual<typeof import('fs')>('fs');
  return {
    ...actual,
    existsSync: vi.fn().mockReturnValue(true),
    mkdirSync: vi.fn(),
    promises: {
      ...actual.promises,
      readFile: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 fake pdf content %%EOF')),
      writeFile: vi.fn().mockResolvedValue(undefined),
      rm: vi.fn().mockResolvedValue(undefined),
    },
  };
});

describe('LibreOfficeHeadlessAdapter', () => {
  let adapter: LibreOfficeHeadlessAdapter;

  beforeEach(() => {
    adapter = createLibreOfficeHeadlessAdapter({
      config: {
        binaryPath: '/usr/bin/libreoffice',
        tempDir: '/tmp/test-lo',
      },
    });
  });

  afterEach(async () => {
    try {
      await adapter.shutdown();
    } catch {
      // ignore
    }
  });

  describe('creation', () => {
    it('should create adapter with default config', () => {
      const defaultAdapter = createLibreOfficeHeadlessAdapter();
      expect(defaultAdapter).toBeDefined();
      expect(defaultAdapter.id).toBe('libreoffice-headless');
      expect(defaultAdapter.name).toBe('LibreOffice Headless');
      expect(defaultAdapter.type).toBe('libreoffice');
    });

    it('should create adapter with custom config', () => {
      expect(adapter).toBeDefined();
      expect(adapter.id).toBe('libreoffice-headless');
    });
  });

  describe('capabilities', () => {
    it('should support Office-to-PDF operations', () => {
      const caps = adapter.getCapabilities();

      expect(caps.operations).toContain('word-to-pdf');
      expect(caps.operations).toContain('excel-to-pdf');
      expect(caps.operations).toContain('powerpoint-to-pdf');
      expect(caps.operations).toContain('odf-to-pdf');
      expect(caps.operations).toContain('rtf-to-pdf');
      expect(caps.operations).toContain('html-to-pdf');
      expect(caps.operations).toContain('csv-to-pdf');
    });

    it('should support Office input formats', () => {
      const caps = adapter.getCapabilities();

      expect(caps.formats).toContain('docx');
      expect(caps.formats).toContain('doc');
      expect(caps.formats).toContain('xlsx');
      expect(caps.formats).toContain('xls');
      expect(caps.formats).toContain('pptx');
      expect(caps.formats).toContain('ppt');
      expect(caps.formats).toContain('rtf');
      expect(caps.formats).toContain('odt');
      expect(caps.formats).toContain('ods');
      expect(caps.formats).toContain('odp');
    });

    it('should support font embedding', () => {
      const caps = adapter.getCapabilities();
      expect(caps.fontEmbedding).toBe(true);
    });

    it('should support metadata preservation', () => {
      const caps = adapter.getCapabilities();
      expect(caps.metadataPreservation).toBe(true);
    });

    it('should support unicode', () => {
      const caps = adapter.getCapabilities();
      expect(caps.unicodeSupport).toBe(true);
    });

    it('should have reasonable max file size', () => {
      const caps = adapter.getCapabilities();
      expect(caps.maxFileSize).toBeGreaterThan(0);
    });
  });

  describe('supportsOperation', () => {
    it('should return true for word-to-pdf', () => {
      expect(adapter.supportsOperation('word-to-pdf')).toBe(true);
    });

    it('should return true for excel-to-pdf', () => {
      expect(adapter.supportsOperation('excel-to-pdf')).toBe(true);
    });

    it('should return true for powerpoint-to-pdf', () => {
      expect(adapter.supportsOperation('powerpoint-to-pdf')).toBe(true);
    });

    it('should return false for unsupported operations', () => {
      expect(adapter.supportsOperation('pdf-to-word')).toBe(false);
    });
  });

  describe('conversion logs', () => {
    it('should start with empty logs', () => {
      const logs = adapter.getConversionLogs();
      expect(logs).toHaveLength(0);
    });

    it('should return a copy of logs', () => {
      const logs1 = adapter.getConversionLogs();
      const logs2 = adapter.getConversionLogs();
      expect(logs1).not.toBe(logs2);
      expect(logs1).toEqual(logs2);
    });
  });
});

describe('LibreOfficeHeadlessExecutor', () => {
  it('should create executor with config', () => {
    const executor = new LibreOfficeHeadlessExecutor({
      binaryPath: '/usr/bin/libreoffice',
      profileDir: '',
      tempDir: '/tmp/test',
      conversionTimeout: 60000,
      maxConcurrent: 3,
      maxFileSize: 100 * 1024 * 1024,
      enablePdfA: false,
      pdfVersion: '1.7',
      filterData: [],
      extraArgs: [],
      keepTempFiles: false,
      userProfileName: 'test',
    });
    expect(executor).toBeDefined();
    expect(executor.getActiveCount()).toBe(0);
  });
});

describe('PdfQualityValidator', () => {
  let validator: PdfQualityValidator;

  beforeEach(() => {
    validator = new PdfQualityValidator();
  });

  it('should detect valid PDF magic bytes', async () => {
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\nendobj\n%%EOF');
    const result = await validator.validatePdf(validPdf);
    expect(result).toBeDefined();
    expect(result.pageCount).toBeGreaterThanOrEqual(0);
  });

  it('should reject invalid PDF', async () => {
    const invalidPdf = Buffer.from('This is not a PDF file');
    const result = await validator.validatePdf(invalidPdf);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('should reject empty buffer', async () => {
    const emptyPdf = Buffer.alloc(0);
    const result = await validator.validatePdf(emptyPdf);
    expect(result.valid).toBe(false);
  });

  it('should detect page count from PDF', async () => {
    const pdfWithPages = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Type /Pages /Kids [2 0 obj 3 0 obj] /Count 2 >>\nendobj\n' +
      '2 0 obj\n<< /Type /Page /Parent 1 0 R /MediaBox [0 0 612 792] >>\nendobj\n' +
      '3 0 obj\n<< /Type /Page /Parent 1 0 R /MediaBox [0 0 612 792] >>\nendobj\n' +
      '%%EOF'
    );
    const result = await validator.validatePdf(pdfWithPages);
    expect(result.pageCount).toBe(2);
  });

  it('should detect text content', async () => {
    const pdfWithText = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Type /Page /MediaBox [0 0 612 792] >>\nendobj\n' +
      '2 0 obj\n<< /Length 44 >>\nstream\nBT /F1 12 Tf 100 700 Td (Hello) Tj ET\nendstream\nendobj\n' +
      '%%EOF'
    );
    const result = await validator.validatePdf(pdfWithText);
    expect(result.hasTextContent).toBe(true);
  });

  it('should detect images in PDF', async () => {
    const pdfWithImages = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Type /Page /MediaBox [0 0 612 792] >>\nendobj\n' +
      '2 0 obj\n<< /Subtype /Image /Width 100 /Height 100 /ColorSpace /DeviceRGB >>\nendobj\n' +
      '%%EOF'
    );
    const result = await validator.validatePdf(pdfWithImages);
    expect(result.hasImages).toBe(true);
  });

  it('should detect blank pages', async () => {
    const pdfBlank = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Type /Page /MediaBox [0 0 612 792] >>\nendobj\n' +
      '%%EOF'
    );
    const result = await validator.validatePdf(pdfBlank);
    expect(result.blankPages).toContain(1);
  });

  it('should calculate quality score', async () => {
    const validPdf = Buffer.from(
      '%PDF-1.4\n' +
      '1 0 obj\n<< /Type /Page /MediaBox [0 0 612 792] >>\nendobj\n' +
      '2 0 obj\n<< /Length 44 >>\nstream\nBT /F1 12 Tf 100 700 Td (Hello) Tj ET\nendstream\nendobj\n' +
      '%%EOF'
    );
    const result = await validator.validatePdf(validPdf);
    expect(result.qualityScore).toBeGreaterThanOrEqual(0);
    expect(result.qualityScore).toBeLessThanOrEqual(100);
  });

  it('should respect custom validation config', async () => {
    const strictValidator = new PdfQualityValidator({
      maxBlankPages: 0,
      minQualityScore: 99,
    });
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\nendobj\n%%EOF');
    const result = await strictValidator.validatePdf(validPdf);
    expect(result).toBeDefined();
  });
});
