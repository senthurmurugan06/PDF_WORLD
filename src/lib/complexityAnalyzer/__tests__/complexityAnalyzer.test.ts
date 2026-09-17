/**
 * Complexity Analyzer Tests
 *
 * Unit tests for the Document Complexity Analyzer Service.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { DocumentAnalysis } from '../../analyzers/types';
import {
  ComplexityAnalyzerImpl,
  createComplexityAnalyzer,
  RuleEngine,
  calculateComplexityScore,
  determineComplexityLevel,
  estimateResources,
  recommendEngine,
  ALL_COMPLEXITY_RULES,
} from '../index';
import type { ComplexityConfig } from '../ComplexityTypes';

// ── Test Fixtures ───────────────────────────────────────────────

const createMockAnalysis = (overrides?: Partial<DocumentAnalysis>): DocumentAnalysis => ({
  fileName: 'test.pdf',
  fileType: 'pdf',
  fileCategory: 'pdf',
  fileSize: 1024 * 100, // 100KB
  mimeType: 'application/pdf',
  metadata: {
    pageCount: 10,
    fileSize: 1024 * 100,
    mimeType: 'application/pdf',
    fileExtension: '.pdf',
    orientation: 'portrait',
  },
  features: {
    scanned: false,
    encrypted: false,
    passwordProtected: false,
    hasDigitalSignature: false,
    hasForms: false,
    hasOcrRequired: false,
    hasEmbeddedFonts: false,
    hasImages: false,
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
  },
  statistics: {
    characterCount: 5000,
    wordCount: 1000,
    sentenceCount: 50,
    paragraphCount: 20,
    lineCount: 100,
    imageCount: 0,
    tableCount: 0,
    chartCount: 0,
    formFieldCount: 0,
    hyperlinkCount: 0,
    estimatedReadingTimeSeconds: 60,
    estimatedProcessingTimeMs: 2000,
  },
  language: {
    primaryLanguage: 'en',
    languages: [{ code: 'en', name: 'English', confidence: 0.9 }],
    confidence: 0.9,
  },
  complexity: {
    score: 20,
    level: 'simple',
    factors: [],
  },
  engineCompatibility: {
    engines: [],
    recommended: 'client',
    reasons: [],
  },
  warnings: [],
  analysisDurationMs: 100,
  analysisTimestamp: new Date(),
  ...overrides,
});

// ── ComplexityAnalyzer Tests ────────────────────────────────────

describe('ComplexityAnalyzer', () => {
  let analyzer: ComplexityAnalyzerImpl;

  beforeEach(() => {
    analyzer = createComplexityAnalyzer();
  });

  it('creates analyzer with default config', () => {
    expect(analyzer).toBeDefined();
  });

  it('creates analyzer with custom config', () => {
    const custom = createComplexityAnalyzer({
      enableDetailedLogging: true,
      scoreAdjustments: { medium: 5 },
    });
    expect(custom).toBeDefined();
  });

  it('analyzes simple document', () => {
    const analysis = createMockAnalysis();
    const result = analyzer.analyze(analysis);

    expect(result.complexityScore).toBeGreaterThanOrEqual(0);
    expect(result.complexityScore).toBeLessThanOrEqual(100);
    expect(result.complexityLevel).toBeDefined();
    expect(result.recommendedEngine).toBeDefined();
    expect(result.reasoning).toBeDefined();
    expect(result.analysisDurationMs).toBeGreaterThanOrEqual(0);
  });

  it('analyzes complex document', () => {
    const analysis = createMockAnalysis({
      fileSize: 200 * 1024 * 1024, // 200MB
      metadata: {
        pageCount: 500,
        fileSize: 200 * 1024 * 1024,
        mimeType: 'application/pdf',
        fileExtension: '.pdf',
        orientation: 'portrait',
      },
      features: {
        scanned: false,
        encrypted: false,
        passwordProtected: false,
        hasDigitalSignature: true,
        hasForms: true,
        hasOcrRequired: false,
        hasEmbeddedFonts: true,
        hasImages: true,
        hasTables: true,
        hasCharts: true,
        hasShapes: true,
        hasHyperlinks: true,
        hasHeaders: true,
        hasFooters: true,
        hasWatermarks: true,
        hasQrCodes: false,
        hasBarcodes: false,
        hasComments: true,
        hasBookmarks: true,
        hasAttachments: true,
        hasLogos: false,
      },
      statistics: {
        characterCount: 100000,
        wordCount: 50000,
        sentenceCount: 2000,
        paragraphCount: 500,
        lineCount: 3000,
        imageCount: 150,
        tableCount: 25,
        chartCount: 15,
        formFieldCount: 60,
        hyperlinkCount: 150,
        estimatedReadingTimeSeconds: 3000,
        estimatedProcessingTimeMs: 60000,
      },
    });

    const result = analyzer.analyze(analysis);

    expect(result.complexityScore).toBeGreaterThan(50);
    expect(['complex', 'very_complex', 'enterprise']).toContain(result.complexityLevel);
  });

  it('analyzes encrypted document', () => {
    const analysis = createMockAnalysis({
      features: {
        scanned: false,
        encrypted: true,
        passwordProtected: true,
        hasDigitalSignature: false,
        hasForms: false,
        hasOcrRequired: false,
        hasEmbeddedFonts: false,
        hasImages: false,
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
      },
    });

    const result = analyzer.analyze(analysis);

    expect(result.complexityScore).toBeGreaterThan(20);
    expect(result.warnings.some((w) => w.code === 'ENCRYPTED_DOCUMENT')).toBe(true);
  });

  it('analyzes scanned document', () => {
    const analysis = createMockAnalysis({
      features: {
        scanned: true,
        encrypted: false,
        passwordProtected: false,
        hasDigitalSignature: false,
        hasForms: false,
        hasOcrRequired: true,
        hasEmbeddedFonts: false,
        hasImages: false,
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
      },
    });

    const result = analyzer.analyze(analysis);

    expect(result.complexityScore).toBeGreaterThan(20);
    expect(result.warnings.some((w) => w.code === 'OCR_REQUIRED')).toBe(true);
  });
});

// ── RuleEngine Tests ────────────────────────────────────────────

describe('RuleEngine', () => {
  it('creates rule engine with default rules', () => {
    const engine = new RuleEngine();
    expect(engine.getEnabledRules().length).toBeGreaterThan(0);
  });

  it('evaluates rules against analysis', () => {
    const engine = new RuleEngine();
    const analysis = createMockAnalysis();
    const results = engine.evaluate(analysis);

    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.ruleId && r.ruleName)).toBe(true);
  });

  it('filters rules by category', () => {
    const engine = new RuleEngine();
    const structureRules = engine.getRulesByCategory('structure');
    expect(structureRules.length).toBeGreaterThan(0);
    expect(structureRules.every((r) => r.category === 'structure')).toBe(true);
  });

  it('calculates total score impact', () => {
    const engine = new RuleEngine();
    const analysis = createMockAnalysis();
    const results = engine.evaluate(analysis);
    const totalImpact = engine.calculateTotalScoreImpact(results);

    expect(totalImpact).toBeGreaterThanOrEqual(0);
  });

  it('gets triggered rules only', () => {
    const engine = new RuleEngine();
    const analysis = createMockAnalysis();
    const results = engine.evaluate(analysis);
    const triggered = engine.getTriggeredRules(results);

    expect(triggered.every((r) => r.triggered)).toBe(true);
  });

  it('counts rules by category', () => {
    const engine = new RuleEngine();
    const analysis = createMockAnalysis();
    const results = engine.evaluate(analysis);
    const counts = engine.countByCategory(results);

    expect(counts.structure).toBeGreaterThanOrEqual(0);
    expect(counts.security).toBeGreaterThanOrEqual(0);
  });
});

// ── ComplexityCalculator Tests ──────────────────────────────────

describe('ComplexityCalculator', () => {
  it('calculates score from empty results', () => {
    const score = calculateComplexityScore([]);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('calculates score from triggered rules', () => {
    const score = calculateComplexityScore([
      { ruleId: 'test1', ruleName: 'Test', triggered: true, scoreImpact: 20, reason: 'test' },
      { ruleId: 'test2', ruleName: 'Test', triggered: true, scoreImpact: 15, reason: 'test' },
    ]);
    expect(score).toBeGreaterThan(10); // Base score + impact
  });

  it('determines complexity level from score', () => {
    expect(determineComplexityLevel(10)).toBe('very_simple');
    expect(determineComplexityLevel(30)).toBe('simple');
    expect(determineComplexityLevel(50)).toBe('medium');
    expect(determineComplexityLevel(70)).toBe('complex');
    expect(determineComplexityLevel(85)).toBe('very_complex');
    expect(determineComplexityLevel(95)).toBe('enterprise');
  });
});

// ── ResourceEstimator Tests ─────────────────────────────────────

describe('ResourceEstimator', () => {
  it('estimates resources for simple document', () => {
    const analysis = createMockAnalysis();
    const resources = estimateResources(analysis, 20);

    expect(resources.memoryMB).toBeGreaterThan(0);
    expect(resources.cpuLevel).toBeDefined();
    expect(resources.estimatedTimeMs).toBeGreaterThan(0);
  });

  it('estimates resources for complex document', () => {
    const analysis = createMockAnalysis({
      fileSize: 200 * 1024 * 1024,
      metadata: {
        pageCount: 500,
        fileSize: 200 * 1024 * 1024,
        mimeType: 'application/pdf',
        fileExtension: '.pdf',
        orientation: 'portrait',
      },
      statistics: {
        characterCount: 100000,
        wordCount: 50000,
        sentenceCount: 2000,
        paragraphCount: 500,
        lineCount: 3000,
        imageCount: 150,
        tableCount: 25,
        chartCount: 15,
        formFieldCount: 60,
        hyperlinkCount: 150,
        estimatedReadingTimeSeconds: 3000,
        estimatedProcessingTimeMs: 60000,
      },
    });

    const resources = estimateResources(analysis, 80);

    expect(resources.memoryMB).toBeGreaterThan(100);
    expect(resources.cpuLevel).toBe('high');
  });

  it('sets network required for encrypted documents', () => {
    const analysis = createMockAnalysis({
      features: {
        scanned: false,
        encrypted: true,
        passwordProtected: false,
        hasDigitalSignature: false,
        hasForms: false,
        hasOcrRequired: false,
        hasEmbeddedFonts: false,
        hasImages: false,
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
      },
    });

    const resources = estimateResources(analysis, 30);
    expect(resources.networkRequired).toBe(true);
  });
});

// ── RecommendationEngine Tests ──────────────────────────────────

describe('RecommendationEngine', () => {
  it('recommends client for very simple documents', () => {
    const analysis = createMockAnalysis();
    const engine = recommendEngine(analysis, 'very_simple', 10);
    expect(engine).toBe('client');
  });

  it('recommends local for encrypted documents', () => {
    const analysis = createMockAnalysis({
      features: {
        scanned: false,
        encrypted: true,
        passwordProtected: false,
        hasDigitalSignature: false,
        hasForms: false,
        hasOcrRequired: false,
        hasEmbeddedFonts: false,
        hasImages: false,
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
      },
    });

    const engine = recommendEngine(analysis, 'simple', 30);
    expect(engine).toBe('local');
  });

  it('recommends cloud for very complex documents', () => {
    const analysis = createMockAnalysis();
    const engine = recommendEngine(analysis, 'very_complex', 85);
    expect(engine).toBe('cloud');
  });

  it('recommends enterprise for enterprise documents', () => {
    const analysis = createMockAnalysis();
    const engine = recommendEngine(analysis, 'enterprise', 95);
    expect(engine).toBe('enterprise');
  });

  it('respects engine overrides', () => {
    const analysis = createMockAnalysis();
    const config: Partial<ComplexityConfig> = {
      engineOverrides: { medium: 'cloud' },
    };
    const engine = recommendEngine(analysis, 'medium', 50, config);
    expect(engine).toBe('cloud');
  });
});

// ── Rules Tests ─────────────────────────────────────────────────

describe('ALL_COMPLEXITY_RULES', () => {
  it('has rules defined', () => {
    expect(ALL_COMPLEXITY_RULES.length).toBeGreaterThan(0);
  });

  it('each rule has required fields', () => {
    for (const rule of ALL_COMPLEXITY_RULES) {
      expect(rule.id).toBeDefined();
      expect(rule.name).toBeDefined();
      expect(rule.description).toBeDefined();
      expect(rule.category).toBeDefined();
      expect(rule.severity).toBeDefined();
      expect(rule.weight).toBeGreaterThan(0);
      expect(typeof rule.evaluate).toBe('function');
    }
  });

  it('each rule returns valid result', () => {
    const analysis = createMockAnalysis();
    for (const rule of ALL_COMPLEXITY_RULES) {
      const result = rule.evaluate(analysis);
      expect(result.triggered).toBeDefined();
      expect(result.scoreImpact).toBeGreaterThanOrEqual(0);
      expect(result.reason).toBeDefined();
    }
  });

  it('page count rule triggers for large documents', () => {
    const rule = ALL_COMPLEXITY_RULES.find((r) => r.id === 'structure_page_count_high');
    expect(rule).toBeDefined();

    const analysis = createMockAnalysis({
      metadata: {
        pageCount: 600,
        fileSize: 1024 * 100,
        mimeType: 'application/pdf',
        fileExtension: '.pdf',
        orientation: 'portrait',
      },
    });

    const result = rule!.evaluate(analysis);
    expect(result.triggered).toBe(true);
    expect(result.scoreImpact).toBeGreaterThan(0);
  });

  it('encryption rule triggers for encrypted documents', () => {
    const rule = ALL_COMPLEXITY_RULES.find((r) => r.id === 'security_encryption');
    expect(rule).toBeDefined();

    const analysis = createMockAnalysis({
      features: {
        scanned: false,
        encrypted: true,
        passwordProtected: false,
        hasDigitalSignature: false,
        hasForms: false,
        hasOcrRequired: false,
        hasEmbeddedFonts: false,
        hasImages: false,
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
      },
    });

    const result = rule!.evaluate(analysis);
    expect(result.triggered).toBe(true);
  });
});

// ── Integration Tests ───────────────────────────────────────────

describe('ComplexityAnalyzer Integration', () => {
  it('full pipeline for simple document', () => {
    const analyzer = createComplexityAnalyzer();
    const analysis = createMockAnalysis();
    const result = analyzer.analyze(analysis);

    expect(result.complexityScore).toBeGreaterThanOrEqual(0);
    expect(result.complexityScore).toBeLessThanOrEqual(100);
    expect(result.complexityLevel).toBeDefined();
    expect(result.estimatedMemory).toBeGreaterThan(0);
    expect(result.estimatedCPU).toBeDefined();
    expect(result.estimatedConversionTime).toBeGreaterThan(0);
    expect(result.recommendedEngine).toBeDefined();
    expect(result.reasoning).toBeDefined();
    expect(result.factors).toBeDefined();
    expect(result.rulesTriggered).toBeDefined();
  });

  it('full pipeline for complex document', () => {
    const analyzer = createComplexityAnalyzer();
    const analysis = createMockAnalysis({
      fileSize: 150 * 1024 * 1024,
      metadata: {
        pageCount: 400,
        fileSize: 150 * 1024 * 1024,
        mimeType: 'application/pdf',
        fileExtension: '.pdf',
        orientation: 'portrait',
      },
      features: {
        scanned: false,
        encrypted: false,
        passwordProtected: false,
        hasDigitalSignature: true,
        hasForms: true,
        hasOcrRequired: false,
        hasEmbeddedFonts: true,
        hasImages: true,
        hasTables: true,
        hasCharts: true,
        hasShapes: true,
        hasHyperlinks: true,
        hasHeaders: true,
        hasFooters: true,
        hasWatermarks: true,
        hasQrCodes: false,
        hasBarcodes: false,
        hasComments: true,
        hasBookmarks: true,
        hasAttachments: false,
        hasLogos: false,
      },
      statistics: {
        characterCount: 80000,
        wordCount: 40000,
        sentenceCount: 1500,
        paragraphCount: 400,
        lineCount: 2500,
        imageCount: 100,
        tableCount: 20,
        chartCount: 12,
        formFieldCount: 40,
        hyperlinkCount: 120,
        estimatedReadingTimeSeconds: 2400,
        estimatedProcessingTimeMs: 45000,
      },
    });

    const result = analyzer.analyze(analysis);

    expect(result.complexityScore).toBeGreaterThan(40);
    expect(['medium', 'complex', 'very_complex', 'enterprise']).toContain(result.complexityLevel);
    expect(result.rulesTriggered.length).toBeGreaterThan(0);
  });
});
