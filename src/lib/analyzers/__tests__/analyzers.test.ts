/**
 * Document Analyzer - Unit Tests
 *
 * Tests for the core analyzer utilities (no browser API dependencies).
 */

import { describe, it, expect } from 'vitest';
import {
  getMimeType,
  getFileCategory,
  getSupportedFileType,
  detectPageSize,
  detectOrientation,
  formatFileSize,
} from '../shared/metadataExtractor';
import {
  calculateTextStatistics,
  calculatePageStatistics,
} from '../shared/statisticsCalculator';
import { detectLanguage } from '../shared/languageDetector';
import { calculateComplexity, createMinimalComplexity } from '../shared/complexityCalculator';
import { analyzeEngineCompatibility } from '../compatibility/engineCompatibilityAnalyzer';

// ── Metadata Extractor Tests ──────────────────────────────────────

describe('MetadataExtractor', () => {
  describe('getMimeType', () => {
    it('returns correct MIME type for PDF', () => {
      expect(getMimeType('pdf')).toBe('application/pdf');
    });

    it('returns correct MIME type for DOCX', () => {
      expect(getMimeType('docx')).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    });

    it('returns correct MIME type for XLSX', () => {
      expect(getMimeType('xlsx')).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    });

    it('returns correct MIME type for PPTX', () => {
      expect(getMimeType('pptx')).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation');
    });

    it('returns correct MIME type for images', () => {
      expect(getMimeType('jpg')).toBe('image/jpeg');
      expect(getMimeType('png')).toBe('image/png');
      expect(getMimeType('webp')).toBe('image/webp');
    });

    it('returns octet-stream for unknown type', () => {
      expect(getMimeType('xyz')).toBe('application/octet-stream');
    });
  });

  describe('getFileCategory', () => {
    it('categorizes PDF correctly', () => {
      expect(getFileCategory('pdf')).toBe('pdf');
    });

    it('categorizes Word documents correctly', () => {
      expect(getFileCategory('doc')).toBe('word');
      expect(getFileCategory('docx')).toBe('word');
    });

    it('categorizes Excel documents correctly', () => {
      expect(getFileCategory('xls')).toBe('excel');
      expect(getFileCategory('xlsx')).toBe('excel');
      expect(getFileCategory('csv')).toBe('excel');
    });

    it('categorizes PowerPoint documents correctly', () => {
      expect(getFileCategory('ppt')).toBe('powerpoint');
      expect(getFileCategory('pptx')).toBe('powerpoint');
    });

    it('categorizes images correctly', () => {
      expect(getFileCategory('jpg')).toBe('image');
      expect(getFileCategory('png')).toBe('image');
      expect(getFileCategory('svg')).toBe('image');
    });

    it('categorizes web documents correctly', () => {
      expect(getFileCategory('html')).toBe('web');
      expect(getFileCategory('md')).toBe('web');
    });
  });

  describe('getSupportedFileType', () => {
    it('detects PDF files', () => {
      expect(getSupportedFileType('document.pdf')).toBe('pdf');
    });

    it('detects DOCX files', () => {
      expect(getSupportedFileType('report.docx')).toBe('docx');
    });

    it('detects Excel files', () => {
      expect(getSupportedFileType('data.xlsx')).toBe('xlsx');
      expect(getSupportedFileType('data.csv')).toBe('csv');
    });

    it('detects image files', () => {
      expect(getSupportedFileType('photo.jpg')).toBe('jpg');
      expect(getSupportedFileType('icon.png')).toBe('png');
      expect(getSupportedFileType('graphic.svg')).toBe('svg');
    });

    it('detects web files', () => {
      expect(getSupportedFileType('page.html')).toBe('html');
      expect(getSupportedFileType('readme.md')).toBe('md');
    });

    it('returns null for unsupported files', () => {
      expect(getSupportedFileType('file.exe')).toBeNull();
      expect(getSupportedFileType('file.zip')).toBeNull();
    });
  });

  describe('detectPageSize', () => {
    it('detects A4 size', () => {
      const size = detectPageSize(595, 842);
      expect(size.name).toBe('A4');
      expect(size.unit).toBe('pt');
    });

    it('detects Letter size', () => {
      const size = detectPageSize(612, 792);
      expect(size.name).toBe('Letter');
    });

    it('detects A4 landscape', () => {
      const size = detectPageSize(842, 595);
      expect(size.name).toBe('A4');
    });

    it('detects Legal size', () => {
      const size = detectPageSize(612, 1008);
      expect(size.name).toBe('Legal');
    });

    it('detects A3 size', () => {
      const size = detectPageSize(842, 1191);
      expect(size.name).toBe('A3');
    });

    it('returns custom size for non-standard dimensions', () => {
      const size = detectPageSize(1000, 1500);
      expect(size.name).toBeUndefined();
      expect(size.width).toBe(1000);
      expect(size.height).toBe(1500);
    });
  });

  describe('detectOrientation', () => {
    it('detects portrait', () => {
      expect(detectOrientation(595, 842)).toBe('portrait');
    });

    it('detects landscape', () => {
      expect(detectOrientation(842, 595)).toBe('landscape');
    });

    it('detects square', () => {
      expect(detectOrientation(500, 500)).toBe('square');
    });

    it('detects near-square as square', () => {
      expect(detectOrientation(500, 505)).toBe('square');
    });
  });

  describe('formatFileSize', () => {
    it('formats bytes', () => {
      expect(formatFileSize(500)).toBe('500 B');
    });

    it('formats kilobytes', () => {
      expect(formatFileSize(1500)).toBe('1.5 KB');
    });

    it('formats megabytes', () => {
      expect(formatFileSize(1500000)).toBe('1.4 MB');
    });

    it('formats exactly 1 KB', () => {
      expect(formatFileSize(1024)).toBe('1.0 KB');
    });

    it('formats exactly 1 MB', () => {
      expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
    });
  });
});

// ── Statistics Calculator Tests ───────────────────────────────────

describe('StatisticsCalculator', () => {
  describe('calculateTextStatistics', () => {
    it('counts words correctly', () => {
      const stats = calculateTextStatistics('Hello world test', {
        pageCount: 1,
      });
      expect(stats.wordCount).toBe(3);
    });

    it('counts characters correctly', () => {
      const stats = calculateTextStatistics('Hello', {
        pageCount: 1,
      });
      expect(stats.characterCount).toBe(5);
    });

    it('counts sentences correctly', () => {
      const stats = calculateTextStatistics('Hello world. How are you? Fine!', {
        pageCount: 1,
      });
      expect(stats.sentenceCount).toBe(3);
    });

    it('counts lines correctly', () => {
      const stats = calculateTextStatistics('Line 1\nLine 2\nLine 3', {
        pageCount: 1,
      });
      expect(stats.lineCount).toBe(3);
    });

    it('calculates reading time', () => {
      // 200 words at 200 WPM = 60 seconds
      const text = Array(200).fill('word').join(' ');
      const stats = calculateTextStatistics(text, {
        pageCount: 1,
      });
      expect(stats.estimatedReadingTimeSeconds).toBe(60);
    });

    it('includes image count from metadata', () => {
      const stats = calculateTextStatistics('test', {
        pageCount: 5,
        imageCount: 10,
      });
      expect(stats.imageCount).toBe(10);
    });

    it('includes table count from metadata', () => {
      const stats = calculateTextStatistics('test', {
        pageCount: 1,
        tableCount: 3,
      });
      expect(stats.tableCount).toBe(3);
    });

    it('includes hyperlink count from metadata', () => {
      const stats = calculateTextStatistics('test', {
        pageCount: 1,
        hyperlinkCount: 5,
      });
      expect(stats.hyperlinkCount).toBe(5);
    });

    it('handles empty text', () => {
      const stats = calculateTextStatistics('', {
        pageCount: 1,
      });
      expect(stats.wordCount).toBe(0);
      expect(stats.characterCount).toBe(0);
      expect(stats.sentenceCount).toBe(0);
    });

    it('handles whitespace-only text', () => {
      const stats = calculateTextStatistics('   \n\t  ', {
        pageCount: 1,
      });
      expect(stats.wordCount).toBe(0);
    });
  });

  describe('calculatePageStatistics', () => {
    it('creates basic stats from page count', () => {
      const stats = calculatePageStatistics(10);
      expect(stats.estimatedProcessingTimeMs).toBe(5000);
      expect(stats.wordCount).toBe(0);
    });

    it('counts images when hasImages is true', () => {
      const stats = calculatePageStatistics(5, { hasImages: true });
      expect(stats.imageCount).toBe(5);
    });

    it('does not count images when hasImages is false', () => {
      const stats = calculatePageStatistics(5, { hasImages: false });
      expect(stats.imageCount).toBe(0);
    });

    it('counts tables when hasTables is true', () => {
      const stats = calculatePageStatistics(10, { hasTables: true });
      expect(stats.tableCount).toBe(3); // Math.min(10, 3)
    });
  });
});

// ── Language Detector Tests ───────────────────────────────────────

describe('LanguageDetector', () => {
  it('detects English text', () => {
    const result = detectLanguage('The quick brown fox jumps over the lazy dog');
    expect(result.primaryLanguage).toBe('en');
    expect(result.confidence).toBeGreaterThan(0.3);
  });

  it('detects Spanish text', () => {
    const result = detectLanguage('El rápido zorro marrón salta sobre el perro perezoso');
    expect(result.primaryLanguage).toBe('es');
  });

  it('detects French text', () => {
    const result = detectLanguage('Le renard brun rapide saute par-dessus le chien paresseux');
    expect(result.primaryLanguage).toBe('fr');
  });

  it('detects German text', () => {
    const result = detectLanguage('Der schnelle braune Fuchs springt über den faulen Hund');
    expect(result.primaryLanguage).toBe('de');
  });

  it('detects Italian text', () => {
    const result = detectLanguage('La volpe marrone veloce salta sopra il cane pigro');
    expect(result.primaryLanguage).toBe('it');
  });

  it('detects Portuguese text', () => {
    const result = detectLanguage('de que do da em um para com uma os no se na por mais dos como mas foi ao');
    expect(result.primaryLanguage).toBe('pt');
  });

  it('detects Russian text by character range', () => {
    const result = detectLanguage('Быстрая коричневая лиса перепрыгивает через ленивую собаку');
    expect(result.primaryLanguage).toBe('ru');
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('detects Chinese text by character range', () => {
    const result = detectLanguage('快速的棕色狐狸跳过了懒狗');
    expect(result.primaryLanguage).toBe('zh');
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('detects Japanese text by character range', () => {
    const result = detectLanguage('これはテストです');
    expect(result.primaryLanguage).toBe('ja');
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it('detects Korean text by character range', () => {
    const result = detectLanguage('이것은 테스트입니다');
    expect(result.primaryLanguage).toBe('ko');
    expect(result.confidence).toBeGreaterThan(0.5);
  });

  it('returns unknown for empty text', () => {
    const result = detectLanguage('');
    expect(result.primaryLanguage).toBe('unknown');
    expect(result.confidence).toBe(0);
  });

  it('returns unknown for whitespace-only text', () => {
    const result = detectLanguage('   \n\t  ');
    expect(result.primaryLanguage).toBe('unknown');
    expect(result.confidence).toBe(0);
  });

  it('returns multiple detected languages', () => {
    const result = detectLanguage('The quick brown fox jumps über den lazy Hund');
    expect(result.languages.length).toBeGreaterThan(0);
  });
});

// ── Complexity Calculator Tests ───────────────────────────────────

describe('ComplexityCalculator', () => {
  const defaultFeatures = {
    scanned: false, encrypted: false, passwordProtected: false,
    hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
    hasEmbeddedFonts: false, hasImages: false, hasTables: false,
    hasCharts: false, hasShapes: false, hasHyperlinks: false,
    hasHeaders: false, hasFooters: false, hasWatermarks: false,
    hasQrCodes: false, hasBarcodes: false, hasComments: false,
    hasBookmarks: false, hasAttachments: false, hasLogos: false,
  };

  it('calculates low complexity for simple documents', () => {
    const result = calculateComplexity({
      pageCount: 1,
      wordCount: 100,
      imageCount: 0,
      tableCount: 0,
      chartCount: 0,
      formFieldCount: 0,
      hyperlinkCount: 0,
      features: defaultFeatures,
      languageConfidence: 0.9,
    });
    expect(result.score).toBeLessThan(30);
    expect(result.level).toMatch(/trivial|simple/);
  });

  it('calculates moderate complexity for medium documents', () => {
    const result = calculateComplexity({
      pageCount: 20,
      wordCount: 5000,
      imageCount: 10,
      tableCount: 5,
      chartCount: 2,
      formFieldCount: 0,
      hyperlinkCount: 10,
      features: {
        ...defaultFeatures,
        hasImages: true,
        hasTables: true,
        hasCharts: true,
        hasHyperlinks: true,
      },
      languageConfidence: 0.7,
    });
    expect(result.score).toBeGreaterThanOrEqual(30);
    expect(result.score).toBeLessThan(70);
  });

  it('calculates high complexity for complex documents', () => {
    const result = calculateComplexity({
      pageCount: 100,
      wordCount: 50000,
      imageCount: 50,
      tableCount: 20,
      chartCount: 10,
      formFieldCount: 30,
      hyperlinkCount: 100,
      features: {
        ...defaultFeatures,
        hasImages: true,
        hasTables: true,
        hasCharts: true,
        hasForms: true,
        hasHyperlinks: true,
        hasHeaders: true,
        hasFooters: true,
        hasWatermarks: true,
        hasBookmarks: true,
        hasComments: true,
        hasEmbeddedFonts: true,
        hasDigitalSignature: true,
      },
      languageConfidence: 0.3,
    });
    expect(result.score).toBeGreaterThan(50);
    expect(result.level).toMatch(/complex|highly_complex/);
  });

  it('includes factors in result', () => {
    const result = calculateComplexity({
      pageCount: 5,
      wordCount: 1000,
      imageCount: 3,
      tableCount: 1,
      chartCount: 0,
      formFieldCount: 0,
      hyperlinkCount: 2,
      features: defaultFeatures,
      languageConfidence: 0.8,
    });
    expect(result.factors.length).toBeGreaterThan(0);
    expect(result.factors[0].name).toBeDefined();
    expect(result.factors[0].weight).toBeGreaterThan(0);
  });

  it('creates minimal complexity from basic info', () => {
    const result = createMinimalComplexity(5, true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.factors.length).toBeGreaterThan(0);
  });

  it('assigns higher score for more pages', () => {
    const small = createMinimalComplexity(1, false);
    const large = createMinimalComplexity(100, false);
    expect(large.score).toBeGreaterThan(small.score);
  });

  it('assigns higher score for images', () => {
    const withoutImages = createMinimalComplexity(5, false);
    const withImages = createMinimalComplexity(5, true);
    expect(withImages.score).toBeGreaterThanOrEqual(withoutImages.score);
  });
});

// ── Engine Compatibility Tests ────────────────────────────────────

describe('EngineCompatibilityAnalyzer', () => {
  const defaultFeatures = {
    scanned: false, encrypted: false, passwordProtected: false,
    hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
    hasEmbeddedFonts: false, hasImages: false, hasTables: false,
    hasCharts: false, hasShapes: false, hasHyperlinks: false,
    hasHeaders: false, hasFooters: false, hasWatermarks: false,
    hasQrCodes: false, hasBarcodes: false, hasComments: false,
    hasBookmarks: false, hasAttachments: false, hasLogos: false,
  };

  const defaultStats = {
    characterCount: 1000, wordCount: 100, sentenceCount: 10,
    paragraphCount: 5, lineCount: 20, imageCount: 0, tableCount: 0,
    chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
    estimatedReadingTimeSeconds: 30, estimatedProcessingTimeMs: 500,
  };

  it('recommends client engine for simple documents', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'docx',
      fileCategory: 'word',
      fileSize: 1024 * 100,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    expect(result.recommended).toBe('client');
    expect(result.engines.length).toBeGreaterThan(0);
  });

  it('recommends cloud engine for large files', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 100 * 1024 * 1024,
      pageCount: 500,
      features: defaultFeatures,
      statistics: { ...defaultStats, wordCount: 0, characterCount: 0 },
    });
    expect(result.recommended).toBe('cloud');
  });

  it('recommends local engine for encrypted documents', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: { ...defaultFeatures, encrypted: true, passwordProtected: true },
      statistics: defaultStats,
    });
    expect(result.recommended).toBe('local');
  });

  it('recommends local engine for forms', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: { ...defaultFeatures, hasForms: true },
      statistics: defaultStats,
    });
    expect(result.recommended).toBe('local');
  });

  it('includes all engine types in results', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    const types = result.engines.map((e) => e.type);
    expect(types).toContain('client');
    expect(types).toContain('local');
    expect(types).toContain('cloud');
    expect(types).toContain('enterprise');
  });

  it('marks client engine as always available', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    const client = result.engines.find((e) => e.type === 'client');
    expect(client?.available).toBe(true);
  });

  it('marks cloud engine as not available by default', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    const cloud = result.engines.find((e) => e.type === 'cloud');
    expect(cloud?.available).toBe(false);
  });

  it('provides confidence scores for each engine', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    for (const engine of result.engines) {
      expect(engine.confidence).toBeGreaterThanOrEqual(0);
      expect(engine.confidence).toBeLessThanOrEqual(1);
    }
  });

  it('provides quality estimates', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    for (const engine of result.engines) {
      expect(['low', 'medium', 'high', 'perfect']).toContain(engine.estimatedQuality);
    }
  });

  it('provides reasons for recommendation', () => {
    const result = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it('reduces client confidence for encrypted documents', () => {
    const normal = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    const encrypted = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: { ...defaultFeatures, encrypted: true },
      statistics: defaultStats,
    });
    const normalClient = normal.engines.find((e) => e.type === 'client');
    const encryptedClient = encrypted.engines.find((e) => e.type === 'client');
    expect(encryptedClient!.confidence).toBeLessThan(normalClient!.confidence);
  });

  it('reduces client confidence for scanned documents', () => {
    const normal = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: defaultFeatures,
      statistics: defaultStats,
    });
    const scanned = analyzeEngineCompatibility({
      fileType: 'pdf',
      fileCategory: 'pdf',
      fileSize: 1024,
      pageCount: 1,
      features: { ...defaultFeatures, scanned: true },
      statistics: defaultStats,
    });
    const normalClient = normal.engines.find((e) => e.type === 'client');
    const scannedClient = scanned.engines.find((e) => e.type === 'client');
    expect(scannedClient!.confidence).toBeLessThan(normalClient!.confidence);
  });
});
