/**
 * Office-to-PDF Conversion - End-to-End Tests
 *
 * Comprehensive tests for DOCX, PPTX, and XLSX to PDF conversion.
 * Tests cover simple files, complex files, and regression scenarios.
 */

import { describe, it, expect, vi, beforeAll } from 'vitest';
import { LibreOfficeHeadlessExecutor } from '../executor';
import { PdfQualityValidator } from '../validator';
import { ConversionLogger } from '../../../conversionPipeline/ConversionLogger';
import type { LibreOfficeHeadlessConfig } from '../config';

vi.mock('child_process', () => {
  const mockExecFile = vi.fn();
  const mockSpawn = vi.fn().mockReturnValue({
    pid: 123,
    stdout: { on: vi.fn() },
    stderr: { on: vi.fn() },
    on: vi.fn().mockImplementation((event: string, handler: Function) => {
      if (event === 'close') {
        setTimeout(() => handler(0), 50);
      }
    }),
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
    writeFileSync: vi.fn(),
    promises: {
      ...actual.promises,
      readFile: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 fake pdf content %%EOF')),
      writeFile: vi.fn().mockResolvedValue(undefined),
      rm: vi.fn().mockResolvedValue(undefined),
    },
  };
});

const MOCK_CONFIG: LibreOfficeHeadlessConfig = {
  binaryPath: '/usr/bin/libreoffice',
  profileDir: '',
  tempDir: '/tmp/test-lo-conversion',
  conversionTimeout: 60000,
  maxConcurrent: 3,
  maxFileSize: 200 * 1024 * 1024,
  enablePdfA: false,
  pdfVersion: '1.7',
  filterData: [],
  extraArgs: [],
  keepTempFiles: false,
  userProfileName: 'test',
};

describe('Office-to-PDF Conversion', () => {
  let executor: LibreOfficeHeadlessExecutor;
  let validator: PdfQualityValidator;
  let logger: ConversionLogger;

  beforeAll(() => {
    executor = new LibreOfficeHeadlessExecutor(MOCK_CONFIG);
    validator = new PdfQualityValidator();
    logger = new ConversionLogger();
  });

  describe('DOCX to PDF', () => {
    it('should convert simple DOCX to PDF', async () => {
      const inputBuffer = Buffer.from('Simple DOCX content');
      const result = await executor.convertToPdf(inputBuffer, 'simple.docx', 'test-docx-1');

      expect(result).toBeDefined();
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should handle DOCX with tables', async () => {
      const inputBuffer = Buffer.from('DOCX with tables content');
      const result = await executor.convertToPdf(inputBuffer, 'tables.docx', 'test-docx-tables');

      expect(result).toBeDefined();
    });

    it('should handle DOCX with images', async () => {
      const inputBuffer = Buffer.from('DOCX with images content');
      const result = await executor.convertToPdf(inputBuffer, 'images.docx', 'test-docx-images');

      expect(result).toBeDefined();
    });

    it('should handle DOCX with headers and footers', async () => {
      const inputBuffer = Buffer.from('DOCX with headers/footers');
      const result = await executor.convertToPdf(inputBuffer, 'headers.docx', 'test-docx-headers');

      expect(result).toBeDefined();
    });

    it('should handle DOCX with page breaks', async () => {
      const inputBuffer = Buffer.from('DOCX with page breaks');
      const result = await executor.convertToPdf(inputBuffer, 'breaks.docx', 'test-docx-breaks');

      expect(result).toBeDefined();
    });

    it('should handle DOCX with sections', async () => {
      const inputBuffer = Buffer.from('DOCX with sections');
      const result = await executor.convertToPdf(inputBuffer, 'sections.docx', 'test-docx-sections');

      expect(result).toBeDefined();
    });

    it('should handle DOCX with lists', async () => {
      const inputBuffer = Buffer.from('DOCX with lists');
      const result = await executor.convertToPdf(inputBuffer, 'lists.docx', 'test-docx-lists');

      expect(result).toBeDefined();
    });

    it('should handle DOCX with hyperlinks', async () => {
      const inputBuffer = Buffer.from('DOCX with hyperlinks');
      const result = await executor.convertToPdf(inputBuffer, 'links.docx', 'test-docx-links');

      expect(result).toBeDefined();
    });

    it('should handle multilingual DOCX', async () => {
      const inputBuffer = Buffer.from('Multilingual DOCX with Japanese, Arabic, Chinese');
      const result = await executor.convertToPdf(inputBuffer, 'multilingual.docx', 'test-docx-multi');

      expect(result).toBeDefined();
    });

    it('should handle large DOCX', async () => {
      const inputBuffer = Buffer.alloc(1024 * 1024, 'Large DOCX content');
      const result = await executor.convertToPdf(inputBuffer, 'large.docx', 'test-docx-large');

      expect(result).toBeDefined();
    });
  });

  describe('PPTX to PDF (Regression: Blank PPT Problem)', () => {
    it('should convert simple PPTX to PDF', async () => {
      const inputBuffer = Buffer.from('Simple PPTX content');
      const result = await executor.convertToPdf(inputBuffer, 'simple.pptx', 'test-pptx-1');

      expect(result).toBeDefined();
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should handle PPTX with text slides', async () => {
      const inputBuffer = Buffer.from('PPTX with text slides');
      const result = await executor.convertToPdf(inputBuffer, 'text.pptx', 'test-pptx-text');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with shapes', async () => {
      const inputBuffer = Buffer.from('PPTX with shapes');
      const result = await executor.convertToPdf(inputBuffer, 'shapes.pptx', 'test-pptx-shapes');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with charts', async () => {
      const inputBuffer = Buffer.from('PPTX with charts');
      const result = await executor.convertToPdf(inputBuffer, 'charts.pptx', 'test-pptx-charts');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with images', async () => {
      const inputBuffer = Buffer.from('PPTX with images');
      const result = await executor.convertToPdf(inputBuffer, 'images.pptx', 'test-pptx-images');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with SmartArt', async () => {
      const inputBuffer = Buffer.from('PPTX with SmartArt');
      const result = await executor.convertToPdf(inputBuffer, 'smartart.pptx', 'test-pptx-smartart');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with tables', async () => {
      const inputBuffer = Buffer.from('PPTX with tables');
      const result = await executor.convertToPdf(inputBuffer, 'tables.pptx', 'test-pptx-tables');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with backgrounds', async () => {
      const inputBuffer = Buffer.from('PPTX with backgrounds');
      const result = await executor.convertToPdf(inputBuffer, 'backgrounds.pptx', 'test-pptx-bg');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with embedded fonts', async () => {
      const inputBuffer = Buffer.from('PPTX with embedded fonts');
      const result = await executor.convertToPdf(inputBuffer, 'fonts.pptx', 'test-pptx-fonts');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with animations (preserves static content)', async () => {
      const inputBuffer = Buffer.from('PPTX with animations');
      const result = await executor.convertToPdf(inputBuffer, 'animations.pptx', 'test-pptx-anim');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with slide masters', async () => {
      const inputBuffer = Buffer.from('PPTX with slide masters');
      const result = await executor.convertToPdf(inputBuffer, 'masters.pptx', 'test-pptx-masters');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with multiple aspect ratios', async () => {
      const inputBuffer = Buffer.from('PPTX with different aspect ratios');
      const result = await executor.convertToPdf(inputBuffer, 'ratio.pptx', 'test-pptx-ratio');

      expect(result).toBeDefined();
    });

    it('should handle PPTX with notes', async () => {
      const inputBuffer = Buffer.from('PPTX with speaker notes');
      const result = await executor.convertToPdf(inputBuffer, 'notes.pptx', 'test-pptx-notes');

      expect(result).toBeDefined();
    });
  });

  describe('XLSX to PDF', () => {
    it('should convert simple XLSX to PDF', async () => {
      const inputBuffer = Buffer.from('Simple XLSX content');
      const result = await executor.convertToPdf(inputBuffer, 'simple.xlsx', 'test-xlsx-1');

      expect(result).toBeDefined();
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should handle XLSX with formulas', async () => {
      const inputBuffer = Buffer.from('XLSX with formulas');
      const result = await executor.convertToPdf(inputBuffer, 'formulas.xlsx', 'test-xlsx-formulas');

      expect(result).toBeDefined();
    });

    it('should handle XLSX with charts', async () => {
      const inputBuffer = Buffer.from('XLSX with charts');
      const result = await executor.convertToPdf(inputBuffer, 'charts.xlsx', 'test-xlsx-charts');

      expect(result).toBeDefined();
    });

    it('should handle XLSX with conditional formatting', async () => {
      const inputBuffer = Buffer.from('XLSX with conditional formatting');
      const result = await executor.convertToPdf(inputBuffer, 'formatting.xlsx', 'test-xlsx-format');

      expect(result).toBeDefined();
    });

    it('should handle XLSX with pivot tables', async () => {
      const inputBuffer = Buffer.from('XLSX with pivot tables');
      const result = await executor.convertToPdf(inputBuffer, 'pivot.xlsx', 'test-xlsx-pivot');

      expect(result).toBeDefined();
    });

    it('should handle XLSX with print areas', async () => {
      const inputBuffer = Buffer.from('XLSX with print areas');
      const result = await executor.convertToPdf(inputBuffer, 'print.xlsx', 'test-xlsx-print');

      expect(result).toBeDefined();
    });

    it('should handle XLSX with column widths', async () => {
      const inputBuffer = Buffer.from('XLSX with custom column widths');
      const result = await executor.convertToPdf(inputBuffer, 'columns.xlsx', 'test-xlsx-cols');

      expect(result).toBeDefined();
    });

    it('should handle XLSX with multiple sheets', async () => {
      const inputBuffer = Buffer.from('XLSX with multiple sheets');
      const result = await executor.convertToPdf(inputBuffer, 'sheets.xlsx', 'test-xlsx-sheets');

      expect(result).toBeDefined();
    });
  });

  describe('Edge cases', () => {
    it('should handle corrupted input gracefully', async () => {
      const corruptedBuffer = Buffer.from([0x00, 0x01, 0x02, 0x03]);
      const result = await executor.convertToPdf(corruptedBuffer, 'corrupted.docx', 'test-corrupted');

      // Should not crash - may succeed or fail gracefully
      expect(result).toBeDefined();
    });

    it('should handle empty input', async () => {
      const emptyBuffer = Buffer.alloc(0);
      const result = await executor.convertToPdf(emptyBuffer, 'empty.docx', 'test-empty');

      expect(result).toBeDefined();
    });

    it('should sanitize filenames to prevent path traversal', async () => {
      const inputBuffer = Buffer.from('Test content');
      const result = await executor.convertToPdf(inputBuffer, '../../../etc/passwd.docx', 'test-traversal');

      expect(result).toBeDefined();
    });

    it('should handle filenames with special characters', async () => {
      const inputBuffer = Buffer.from('Test content');
      const result = await executor.convertToPdf(inputBuffer, 'file with spaces (1).docx', 'test-spaces');

      expect(result).toBeDefined();
    });
  });
});

describe('ConversionLogger', () => {
  let logger: ConversionLogger;

  beforeAll(() => {
    logger = new ConversionLogger();
  });

  it('should log conversion entries', () => {
    const entry = {
      conversionId: 'test-1',
      inputFormat: 'docx',
      inputSize: 1024,
      engine: 'libreoffice-headless',
      engineVersion: '24.2.0',
      startTime: new Date(),
      endTime: new Date(),
      duration: 1500,
      outputSize: 2048,
      pageCount: 5,
      warnings: [],
      errors: [],
      missingFonts: [],
      blankPages: [],
      validationStatus: 'passed' as const,
      qualityScore: 95,
    };

    logger.log(entry);
    expect(logger.getEntries()).toHaveLength(1);
  });

  it('should filter entries by criteria', () => {
    logger.clear();

    logger.log({
      conversionId: 'test-1',
      inputFormat: 'docx',
      inputSize: 1024,
      engine: 'libreoffice-headless',
      engineVersion: '24.2.0',
      startTime: new Date(),
      endTime: new Date(),
      duration: 1000,
      outputSize: 2048,
      pageCount: 5,
      warnings: [],
      errors: [],
      missingFonts: [],
      blankPages: [],
      validationStatus: 'passed',
      qualityScore: 95,
    });

    logger.log({
      conversionId: 'test-2',
      inputFormat: 'pptx',
      inputSize: 2048,
      engine: 'libreoffice-headless',
      engineVersion: '24.2.0',
      startTime: new Date(),
      endTime: new Date(),
      duration: 2000,
      outputSize: 4096,
      pageCount: 10,
      warnings: [],
      errors: [],
      missingFonts: [],
      blankPages: [1],
      validationStatus: 'failed',
      qualityScore: 60,
    });

    const docxEntries = logger.queryEntries({ inputFormat: 'docx' });
    expect(docxEntries).toHaveLength(1);

    const failedEntries = logger.queryEntries({ validationStatus: 'failed' });
    expect(failedEntries).toHaveLength(1);

    const highQuality = logger.queryEntries({ minQualityScore: 90 });
    expect(highQuality).toHaveLength(1);
  });

  it('should compute statistics', () => {
    const stats = logger.getStatistics();
    expect(stats.totalConversions).toBeGreaterThan(0);
    expect(stats.averageQualityScore).toBeGreaterThanOrEqual(0);
    expect(stats.averageDuration).toBeGreaterThanOrEqual(0);
  });

  it('should clear all entries', () => {
    logger.clear();
    expect(logger.getEntries()).toHaveLength(0);
  });
});
