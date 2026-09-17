/**
 * Similarity Engine Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  SimilarityEngine,
  ComparisonPipeline,
  SimilarityScorer,
  DifferenceDetector,
  DifferenceMapGenerator,
  SimilarityReportGenerator,
  TrendAnalyzer,
  SimilarityEventPublisher,
  SimilarityLogger,
  LayoutComparator,
  TextComparator,
  FontComparator,
  TableComparator,
  ImageComparator,
  ChartComparator,
  MetadataComparator,
  OCRComparator,
} from '../index';
import type {
  ComparisonConfiguration,
  ComparisonRequest,
  ComparisonResult,
  DocumentInfo,
  Difference,
  ComparatorResult,
} from '../index';
import {
  getQualityGrade,
  getGradeLabel,
  isComparisonPassed,
  isComparisonFailed,
  getDifferenceTypeLabel,
  getSeverityLabel,
} from '../index';

// ── Mock Data ───────────────────────────────────────────────────

const createMockDocumentInfo = (overrides?: Partial<DocumentInfo>): DocumentInfo => ({
  fileId: 'file-123',
  filename: 'test.pdf',
  mimeType: 'application/pdf',
  pageCount: 5,
  fileSize: 1024000,
  pageSize: { width: 612, height: 792, unit: 'pt' },
  orientation: 'portrait',
  isEncrypted: false,
  isPdfA: false,
  hasSignature: false,
  hasOcrLayer: false,
  metadata: {
    title: 'Test Document',
    author: 'Test Author',
    subject: 'Test Subject',
    keywords: ['test'],
    language: 'en',
    creator: 'Test Creator',
    producer: 'Test Producer',
    creationDate: new Date(),
    modificationDate: new Date(),
    customProperties: {},
  },
  fonts: [
    {
      name: 'Arial',
      family: 'Arial',
      size: 12,
      weight: 400,
      style: 'normal',
      color: '#000000',
      isEmbedded: true,
      isSubset: false,
      encoding: 'Identity-H',
      characterWidth: 6,
      kerning: 0,
    },
  ],
  images: [
    {
      id: 'img-1',
      width: 100,
      height: 100,
      resolution: 72,
      format: 'png',
      hasTransparency: false,
      rotation: 0,
      position: { x: 0, y: 0 },
      compression: 'deflate',
      colorProfile: 'sRGB',
    },
  ],
  tables: [
    {
      id: 'table-1',
      rows: 3,
      columns: 3,
      hasMergedCells: false,
      hasBorders: true,
      alignment: 'left',
      cellCount: 9,
      cells: [],
    },
  ],
  charts: [],
  bookmarks: [],
  hyperlinks: [],
  headers: [],
  footers: [],
  annotations: [],
  security: {
    isEncrypted: false,
    encryptionLevel: null,
    hasPasswordProtection: false,
    hasDigitalSignature: false,
    permissions: [],
  },
  accessibility: {
    hasTagStructure: false,
    hasAlternateText: false,
    hasReadingOrder: false,
    hasLanguageDeclaration: false,
    accessibilityIssues: [],
  },
  ...overrides,
});

const createMockComparisonRequest = (overrides?: Partial<ComparisonRequest>): ComparisonRequest => ({
  originalFileId: 'original-123',
  convertedFileId: 'converted-123',
  originalDocument: createMockDocumentInfo({ fileId: 'original-123' }),
  convertedDocument: createMockDocumentInfo({ fileId: 'converted-123' }),
  engineUsed: 'local_libreoffice',
  operation: 'word_to_pdf',
  ...overrides,
});

const createMockConfiguration = (overrides?: Partial<ComparisonConfiguration>): ComparisonConfiguration => ({
  enabledComparators: ['layout', 'text', 'font', 'table', 'image', 'chart', 'metadata', 'ocr'],
  thresholds: {
    overall: 70,
    layout: 70,
    text: 70,
    font: 70,
    table: 70,
    image: 70,
    chart: 70,
    metadata: 70,
    ocr: 70,
    accessibility: 70,
    security: 70,
  },
  weights: {
    layout: 0.2,
    text: 0.15,
    font: 0.15,
    table: 0.1,
    image: 0.1,
    chart: 0.05,
    metadata: 0.1,
    ocr: 0.05,
    accessibility: 0.05,
    security: 0.05,
  },
  maxComparisonTimeMs: 60000,
  retryThreshold: 60,
  recommendedEngineThreshold: 80,
  ...overrides,
});

const createMockDifference = (overrides?: Partial<Difference>): Difference => ({
  differenceId: `diff-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
  type: 'layout_shift',
  severity: 'warning',
  description: 'Test difference',
  originalValue: null,
  convertedValue: null,
  page: null,
  position: null,
  confidence: 1.0,
  ...overrides,
});

const createMockComparatorResult = (overrides?: Partial<ComparatorResult>): ComparatorResult => ({
  comparatorType: 'layout',
  similarity: 95,
  differences: [],
  duration: 50,
  passed: true,
  ...overrides,
});

// ── Utility Function Tests ──────────────────────────────────────

describe('Utility Functions', () => {
  it('should get quality grade from similarity', () => {
    expect(getQualityGrade(100)).toBe('A+');
    expect(getQualityGrade(98)).toBe('A+');
    expect(getQualityGrade(95)).toBe('A');
    expect(getQualityGrade(90)).toBe('B');
    expect(getQualityGrade(80)).toBe('C');
    expect(getQualityGrade(70)).toBe('D');
    expect(getQualityGrade(69)).toBe('FAILED');
    expect(getQualityGrade(0)).toBe('FAILED');
  });

  it('should get grade label', () => {
    expect(getGradeLabel('A+')).toBe('Exceptional');
    expect(getGradeLabel('A')).toBe('Excellent');
    expect(getGradeLabel('B')).toBe('Good');
    expect(getGradeLabel('C')).toBe('Acceptable');
    expect(getGradeLabel('D')).toBe('Poor');
    expect(getGradeLabel('FAILED')).toBe('Failed');
  });

  it('should check comparison status', () => {
    const passedResult = { status: 'passed' } as ComparisonResult;
    const failedResult = { status: 'failed' } as ComparisonResult;

    expect(isComparisonPassed(passedResult)).toBe(true);
    expect(isComparisonFailed(failedResult)).toBe(true);
  });

  it('should get difference type label', () => {
    expect(getDifferenceTypeLabel('missing_page')).toBe('Missing Page');
    expect(getDifferenceTypeLabel('added_page')).toBe('Added Page');
    expect(getDifferenceTypeLabel('missing_image')).toBe('Missing Image');
    expect(getDifferenceTypeLabel('changed_font')).toBe('Changed Font');
  });

  it('should get severity label', () => {
    expect(getSeverityLabel('info')).toBe('Info');
    expect(getSeverityLabel('warning')).toBe('Warning');
    expect(getSeverityLabel('error')).toBe('Error');
    expect(getSeverityLabel('critical')).toBe('Critical');
  });
});

// ── LayoutComparator Tests ──────────────────────────────────────

describe('LayoutComparator', () => {
  let comparator: LayoutComparator;

  beforeEach(() => {
    comparator = new LayoutComparator();
  });

  it('should compare layout', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('layout');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });

  it('should detect page count difference', async () => {
    const original = createMockDocumentInfo({ pageCount: 10 });
    const converted = createMockDocumentInfo({ pageCount: 5 });

    const result = await comparator.compare(original, converted);
    expect(result.differences.length).toBeGreaterThan(0);
    expect(result.differences[0].type).toBe('missing_page');
  });
});

// ── TextComparator Tests ────────────────────────────────────────

describe('TextComparator', () => {
  let comparator: TextComparator;

  beforeEach(() => {
    comparator = new TextComparator();
  });

  it('should compare text', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('text');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });
});

// ── FontComparator Tests ────────────────────────────────────────

describe('FontComparator', () => {
  let comparator: FontComparator;

  beforeEach(() => {
    comparator = new FontComparator();
  });

  it('should compare fonts', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('font');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });
});

// ── TableComparator Tests ───────────────────────────────────────

describe('TableComparator', () => {
  let comparator: TableComparator;

  beforeEach(() => {
    comparator = new TableComparator();
  });

  it('should compare tables', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('table');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });
});

// ── ImageComparator Tests ───────────────────────────────────────

describe('ImageComparator', () => {
  let comparator: ImageComparator;

  beforeEach(() => {
    comparator = new ImageComparator();
  });

  it('should compare images', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('image');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });
});

// ── ChartComparator Tests ───────────────────────────────────────

describe('ChartComparator', () => {
  let comparator: ChartComparator;

  beforeEach(() => {
    comparator = new ChartComparator();
  });

  it('should compare charts', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('chart');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });
});

// ── MetadataComparator Tests ────────────────────────────────────

describe('MetadataComparator', () => {
  let comparator: MetadataComparator;

  beforeEach(() => {
    comparator = new MetadataComparator();
  });

  it('should compare metadata', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('metadata');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });
});

// ── OCRComparator Tests ─────────────────────────────────────────

describe('OCRComparator', () => {
  let comparator: OCRComparator;

  beforeEach(() => {
    comparator = new OCRComparator();
  });

  it('should compare OCR', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const result = await comparator.compare(original, converted);
    expect(result.comparatorType).toBe('ocr');
    expect(result.similarity).toBeGreaterThanOrEqual(0);
    expect(result.similarity).toBeLessThanOrEqual(100);
  });
});

// ── DifferenceDetector Tests ────────────────────────────────────

describe('DifferenceDetector', () => {
  let detector: DifferenceDetector;

  beforeEach(() => {
    detector = new DifferenceDetector();
  });

  it('should detect differences', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const differences = await detector.detect(original, converted);
    expect(differences.length).toBeGreaterThanOrEqual(0);
  });

  it('should detect missing pages', async () => {
    const original = createMockDocumentInfo({ pageCount: 10 });
    const converted = createMockDocumentInfo({ pageCount: 5 });

    const differences = await detector.detect(original, converted);
    const missingPageDiffs = differences.filter(d => d.type === 'missing_page');
    expect(missingPageDiffs.length).toBe(5);
  });
});

// ── DifferenceMapGenerator Tests ────────────────────────────────

describe('DifferenceMapGenerator', () => {
  let generator: DifferenceMapGenerator;

  beforeEach(() => {
    generator = new DifferenceMapGenerator();
  });

  it('should generate difference map', () => {
    const differences = [
      createMockDifference({ page: 1 }),
      createMockDifference({ page: 2 }),
    ];

    const map = generator.generate('cmp-123', 5, differences);
    expect(map.mapId).toBeDefined();
    expect(map.comparisonId).toBe('cmp-123');
    expect(map.pageCount).toBe(5);
    expect(map.pages.length).toBe(5);
    expect(map.changeSummary.totalChanges).toBe(2);
  });
});

// ── SimilarityScorer Tests ──────────────────────────────────────

describe('SimilarityScorer', () => {
  let scorer: SimilarityScorer;

  beforeEach(() => {
    scorer = new SimilarityScorer();
  });

  it('should calculate overall similarity', () => {
    const results = [
      createMockComparatorResult({ comparatorType: 'layout', similarity: 100 }),
      createMockComparatorResult({ comparatorType: 'text', similarity: 90 }),
      createMockComparatorResult({ comparatorType: 'font', similarity: 80 }),
    ];

    const similarity = scorer.calculateOverallSimilarity(results);
    expect(similarity).toBeGreaterThan(0);
    expect(similarity).toBeLessThanOrEqual(100);
  });

  it('should calculate similarity by type', () => {
    const results = [
      createMockComparatorResult({ comparatorType: 'layout', similarity: 100 }),
      createMockComparatorResult({ comparatorType: 'text', similarity: 90 }),
    ];

    const similarities = scorer.calculateSimilarityByType(results);
    expect(similarities['layout']).toBe(100);
    expect(similarities['text']).toBe(90);
  });

  it('should get quality grade', () => {
    expect(scorer.getQualityGrade(100)).toBe('A+');
    expect(scorer.getQualityGrade(95)).toBe('A');
    expect(scorer.getQualityGrade(90)).toBe('B');
    expect(scorer.getQualityGrade(80)).toBe('C');
    expect(scorer.getQualityGrade(70)).toBe('D');
    expect(scorer.getQualityGrade(60)).toBe('FAILED');
  });

  it('should determine if should retry', () => {
    expect(scorer.shouldRetry(50, 60)).toBe(true);
    expect(scorer.shouldRetry(70, 60)).toBe(false);
    expect(scorer.shouldRetry(0, 60)).toBe(false);
  });
});

// ── ComparisonPipeline Tests ────────────────────────────────────

describe('ComparisonPipeline', () => {
  let pipeline: ComparisonPipeline;

  beforeEach(() => {
    pipeline = new ComparisonPipeline(createMockConfiguration());
  });

  it('should execute pipeline', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();

    const results = await pipeline.execute(original, converted);
    expect(results.length).toBeGreaterThan(0);
  });

  it('should get comparator', () => {
    const comparator = pipeline.getComparator('layout');
    expect(comparator).toBeDefined();
  });

  it('should add custom comparator', () => {
    const customComparator = {
      type: 'custom',
      compare: async () => createMockComparatorResult({ comparatorType: 'custom' }),
    };
    pipeline.addComparator(customComparator);
    const comparator = pipeline.getComparator('custom');
    expect(comparator).toBeDefined();
  });
});

// ── TrendAnalyzer Tests ─────────────────────────────────────────

describe('TrendAnalyzer', () => {
  let analyzer: TrendAnalyzer;

  beforeEach(() => {
    analyzer = new TrendAnalyzer();
  });

  it('should record comparison', () => {
    const result = {
      comparisonId: 'cmp-123',
      originalFileId: 'original-123',
      convertedFileId: 'converted-123',
      status: 'passed' as const,
      overallSimilarity: 95,
      qualityGrade: 'A' as const,
      layoutSimilarity: 95,
      textSimilarity: 95,
      fontSimilarity: 95,
      tableSimilarity: 95,
      imageSimilarity: 95,
      chartSimilarity: 95,
      metadataSimilarity: 95,
      ocrSimilarity: 95,
      accessibilitySimilarity: 95,
      securitySimilarity: 95,
      differences: [],
      recommendations: [],
      recommendedRetry: false,
      recommendedEngine: null,
      comparisonDuration: 100,
      timestamp: new Date(),
      comparatorResults: [],
    };

    analyzer.recordComparison(result);
    const history = analyzer.getComparisonHistory();
    expect(history.length).toBe(1);
  });

  it('should get trend data', () => {
    const trendData = analyzer.getTrendData();
    expect(trendData).toBeDefined();
    expect(trendData.averageSimilarity).toBe(0);
  });
});

// ── SimilarityEventPublisher Tests ──────────────────────────────

describe('SimilarityEventPublisher', () => {
  let eventPublisher: SimilarityEventPublisher;

  beforeEach(() => {
    eventPublisher = new SimilarityEventPublisher();
  });

  it('should subscribe to similarity event', () => {
    const handler = vi.fn();
    const unsubscribe = eventPublisher.subscribe('comparison.started' as any, handler);
    expect(typeof unsubscribe).toBe('function');
  });

  it('should publish comparison started event', () => {
    const handler = vi.fn();
    eventPublisher.subscribe('comparison.started' as any, handler);
    eventPublisher.publishStarted('cmp-123', 'original-123', 'converted-123');
    expect(handler).toHaveBeenCalled();
  });

  it('should unsubscribe from similarity event', () => {
    const handler = vi.fn();
    const unsubscribe = eventPublisher.subscribe('comparison.started' as any, handler);
    unsubscribe();
    eventPublisher.publishStarted('cmp-123', 'original-123', 'converted-123');
    expect(handler).not.toHaveBeenCalled();
  });
});

// ── SimilarityLogger Tests ──────────────────────────────────────

describe('SimilarityLogger', () => {
  let logger: SimilarityLogger;

  beforeEach(() => {
    logger = new SimilarityLogger();
  });

  it('should log comparison started', () => {
    logger.logComparisonStarted('cmp-123', 'original-123', 'converted-123');
    const logs = logger.getLogs();
    expect(logs.length).toBe(1);
  });

  it('should log comparison completed', () => {
    const result = {
      comparisonId: 'cmp-123',
      originalFileId: 'original-123',
      convertedFileId: 'converted-123',
      status: 'passed' as const,
      overallSimilarity: 95,
      qualityGrade: 'A' as const,
      layoutSimilarity: 95,
      textSimilarity: 95,
      fontSimilarity: 95,
      tableSimilarity: 95,
      imageSimilarity: 95,
      chartSimilarity: 95,
      metadataSimilarity: 95,
      ocrSimilarity: 95,
      accessibilitySimilarity: 95,
      securitySimilarity: 95,
      differences: [],
      recommendations: [],
      recommendedRetry: false,
      recommendedEngine: null,
      comparisonDuration: 100,
      timestamp: new Date(),
      comparatorResults: [],
    };
    logger.logComparisonCompleted(result);
    const logs = logger.getLogs();
    expect(logs.length).toBe(1);
  });

  it('should get logs by comparison ID', () => {
    logger.logComparisonStarted('cmp-123', 'original-123', 'converted-123');
    logger.logComparisonStarted('cmp-456', 'original-456', 'converted-456');
    const logs = logger.getLogsByComparisonId('cmp-123');
    expect(logs.length).toBe(1);
  });

  it('should clear logs', () => {
    logger.logComparisonStarted('cmp-123', 'original-123', 'converted-123');
    logger.clearLogs();
    const logs = logger.getLogs();
    expect(logs.length).toBe(0);
  });
});

// ── SimilarityReportGenerator Tests ─────────────────────────────

describe('SimilarityReportGenerator', () => {
  let reportGenerator: SimilarityReportGenerator;

  beforeEach(() => {
    reportGenerator = new SimilarityReportGenerator();
  });

  it('should generate report', () => {
    const result = {
      comparisonId: 'cmp-123',
      originalFileId: 'original-123',
      convertedFileId: 'converted-123',
      status: 'passed' as const,
      overallSimilarity: 95,
      qualityGrade: 'A' as const,
      layoutSimilarity: 95,
      textSimilarity: 95,
      fontSimilarity: 95,
      tableSimilarity: 95,
      imageSimilarity: 95,
      chartSimilarity: 95,
      metadataSimilarity: 95,
      ocrSimilarity: 95,
      accessibilitySimilarity: 95,
      securitySimilarity: 95,
      differences: [],
      recommendations: ['Test recommendation'],
      recommendedRetry: false,
      recommendedEngine: null,
      comparisonDuration: 100,
      timestamp: new Date(),
      comparatorResults: [],
    };

    const report = reportGenerator.generateReport(result);
    expect(report.reportId).toBeDefined();
    expect(report.comparisonId).toBe('cmp-123');
    expect(report.summary.overallSimilarity).toBe(95);
    expect(report.summary.qualityGrade).toBe('A');
  });

  it('should format report as text', () => {
    const result = {
      comparisonId: 'cmp-123',
      originalFileId: 'original-123',
      convertedFileId: 'converted-123',
      status: 'passed' as const,
      overallSimilarity: 95,
      qualityGrade: 'A' as const,
      layoutSimilarity: 95,
      textSimilarity: 95,
      fontSimilarity: 95,
      tableSimilarity: 95,
      imageSimilarity: 95,
      chartSimilarity: 95,
      metadataSimilarity: 95,
      ocrSimilarity: 95,
      accessibilitySimilarity: 95,
      securitySimilarity: 95,
      differences: [],
      recommendations: ['Test recommendation'],
      recommendedRetry: false,
      recommendedEngine: null,
      comparisonDuration: 100,
      timestamp: new Date(),
      comparatorResults: [],
    };

    const report = reportGenerator.generateReport(result);
    const text = reportGenerator.formatReportAsText(report);
    expect(text).toContain('SIMILARITY REPORT');
    expect(text).toContain('SUMMARY');
    expect(text).toContain('FINDINGS');
  });
});

// ── SimilarityEngine Tests ──────────────────────────────────────

describe('SimilarityEngine', () => {
  let engine: SimilarityEngine;

  beforeEach(() => {
    engine = new SimilarityEngine();
  });

  it('should create engine with default configuration', () => {
    expect(engine).toBeDefined();
    const config = engine.getConfiguration();
    expect(config.enabledComparators).toContain('layout');
    expect(config.enabledComparators).toContain('text');
    expect(config.enabledComparators).toContain('font');
  });

  it('should create engine with custom configuration', () => {
    const customEngine = new SimilarityEngine({
      retryThreshold: 80,
      recommendedEngineThreshold: 90,
    });
    const config = customEngine.getConfiguration();
    expect(config.retryThreshold).toBe(80);
    expect(config.recommendedEngineThreshold).toBe(90);
  });

  it('should compare documents', async () => {
    const request = createMockComparisonRequest();
    const result = await engine.compare(request);
    expect(result.comparisonId).toBeDefined();
    expect(result.originalFileId).toBe('original-123');
    expect(result.convertedFileId).toBe('converted-123');
    expect(result.status).toBeDefined();
    expect(result.overallSimilarity).toBeGreaterThanOrEqual(0);
    expect(result.overallSimilarity).toBeLessThanOrEqual(100);
    expect(result.qualityGrade).toBeDefined();
  });

  it('should compare layout only', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();
    const result = await engine.compareLayout(original, converted);
    expect(result.comparatorType).toBe('layout');
  });

  it('should compare text only', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();
    const result = await engine.compareText(original, converted);
    expect(result.comparatorType).toBe('text');
  });

  it('should compare fonts only', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();
    const result = await engine.compareFonts(original, converted);
    expect(result.comparatorType).toBe('font');
  });

  it('should compare tables only', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();
    const result = await engine.compareTables(original, converted);
    expect(result.comparatorType).toBe('table');
  });

  it('should compare images only', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();
    const result = await engine.compareImages(original, converted);
    expect(result.comparatorType).toBe('image');
  });

  it('should compare metadata only', async () => {
    const original = createMockDocumentInfo();
    const converted = createMockDocumentInfo();
    const result = await engine.compareMetadata(original, converted);
    expect(result.comparatorType).toBe('metadata');
  });

  it('should generate difference map', () => {
    const differences = [
      createMockDifference({ page: 1 }),
      createMockDifference({ page: 2 }),
    ];
    const map = engine.generateDifferenceMap('cmp-123', 5, differences);
    expect(map.mapId).toBeDefined();
    expect(map.comparisonId).toBe('cmp-123');
  });

  it('should generate similarity report', () => {
    const result = {
      comparisonId: 'cmp-123',
      originalFileId: 'original-123',
      convertedFileId: 'converted-123',
      status: 'passed' as const,
      overallSimilarity: 95,
      qualityGrade: 'A' as const,
      layoutSimilarity: 95,
      textSimilarity: 95,
      fontSimilarity: 95,
      tableSimilarity: 95,
      imageSimilarity: 95,
      chartSimilarity: 95,
      metadataSimilarity: 95,
      ocrSimilarity: 95,
      accessibilitySimilarity: 95,
      securitySimilarity: 95,
      differences: [],
      recommendations: [],
      recommendedRetry: false,
      recommendedEngine: null,
      comparisonDuration: 100,
      timestamp: new Date(),
      comparatorResults: [],
    };
    const report = engine.generateSimilarityReport(result);
    expect(report.reportId).toBeDefined();
  });

  it('should get comparison history', () => {
    const history = engine.getComparisonHistory();
    expect(history.length).toBe(0);
  });

  it('should get trend data', () => {
    const trendData = engine.getTrendData();
    expect(trendData).toBeDefined();
  });

  it('should get event publisher', () => {
    const publisher = engine.getEventPublisher();
    expect(publisher).toBeDefined();
  });

  it('should get logger', () => {
    const logger = engine.getLogger();
    expect(logger).toBeDefined();
  });

  it('should get pipeline', () => {
    const pipeline = engine.getPipeline();
    expect(pipeline).toBeDefined();
  });

  it('should compare multiple documents sequentially', async () => {
    const request1 = createMockComparisonRequest({ originalFileId: 'original-1' });
    const request2 = createMockComparisonRequest({ originalFileId: 'original-2' });

    const result1 = await engine.compare(request1);
    const result2 = await engine.compare(request2);

    expect(result1.originalFileId).toBe('original-1');
    expect(result2.originalFileId).toBe('original-2');

    const history = engine.getComparisonHistory();
    expect(history.length).toBe(2);
  });
});
