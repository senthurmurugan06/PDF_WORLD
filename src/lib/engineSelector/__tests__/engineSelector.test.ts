/**
 * Engine Selector Tests
 *
 * Unit tests for the Intelligent Engine Selector subsystem.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  EngineSelector,
  ScoringEngine,
  RuleEngine,
  FallbackPlanner,
  ProfileManager,
  ResourceMonitor,
  SelectionEventEmitter,
  SelectionLogger,
  createSelectionEvent,
  DEFAULT_PROFILES,
} from '../index';
import type {
  SelectionInput,
  SelectionResult,
  RankedEngine,
  ProfileWeights,
} from '../SelectionTypes';
import type { DocumentAnalysis } from '../../analyzers/types';
import type { ComplexityResult } from '../../complexityAnalyzer/ComplexityTypes';
import type { EngineRegistration } from '../../engineCapabilityRegistry/RegistryTypes';
import { createEngineRegistration } from '../../engineCapabilityRegistry/EngineMetadata';

// ── Test Fixtures ───────────────────────────────────────────────

const createMockDocumentAnalysis = (overrides?: Partial<DocumentAnalysis>): DocumentAnalysis => ({
  fileName: 'test.pdf',
  fileType: 'pdf',
  fileCategory: 'pdf',
  fileSize: 1024 * 100,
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

const createMockComplexityResult = (score = 20): ComplexityResult => ({
  complexityLevel: score <= 20 ? 'very_simple' : score <= 40 ? 'simple' : 'medium',
  complexityScore: score,
  estimatedMemory: 128,
  estimatedCPU: 'low',
  estimatedConversionTime: 5000,
  recommendedEngine: 'client',
  reasoning: 'Simple document',
  warnings: [],
  factors: [],
  rulesTriggered: [],
  analysisDurationMs: 10,
});

const createMockEngine = (overrides?: Partial<EngineRegistration>): EngineRegistration =>
  createEngineRegistration({
    metadata: {
      engineId: 'test_engine',
      engineName: 'Test Engine',
      engineVersion: '1.0.0',
      vendor: 'Test',
      engineType: 'client',
      description: 'Test engine',
      enabled: true,
    },
    capabilities: {
      supportedFormats: ['pdf'],
      supportedOperations: ['merge_pdf', 'split_pdf'],
      supportedLanguages: ['en'],
      capabilityCategories: ['pdf_editing'],
      maximumFileSize: 100 * 1024 * 1024,
      maximumPages: 1000,
      supportsOCR: false,
      supportsTables: true,
      supportsCharts: false,
      supportsPivotTables: false,
      supportsSmartArt: false,
      supportsForms: true,
      supportsAnnotations: true,
      supportsBookmarks: true,
      supportsHeaders: false,
      supportsFooters: false,
      supportsDigitalSignatures: false,
      supportsPasswordProtectedFiles: false,
      supportsEmbeddedFonts: true,
      supportsHyperlinks: true,
      supportsMetadata: true,
      supportsImages: true,
      supportsVectorGraphics: true,
      supportsTransparentImages: true,
      supportsBatchProcessing: false,
      supportsStreaming: false,
      supportsAsync: false,
      supportsRealtimeProgress: false,
      offlineCapable: true,
      requiresInternet: false,
      requiresLicense: false,
    },
    ...overrides,
  });

const createMockInput = (overrides?: Partial<SelectionInput>): SelectionInput => ({
  documentAnalysis: createMockDocumentAnalysis(),
  complexityResult: createMockComplexityResult(),
  operation: 'merge_pdf',
  profile: 'balanced',
  systemResources: {
    availableMemoryMB: 2048,
    totalMemoryMB: 4096,
    cpuUsage: 0.3,
    activeJobs: 0,
    maxConcurrentJobs: 4,
    timestamp: new Date(),
  },
  ...overrides,
});

// ── ProfileManager Tests ────────────────────────────────────────

describe('ProfileManager', () => {
  let manager: ProfileManager;

  beforeEach(() => {
    manager = new ProfileManager();
  });

  it('creates profile manager', () => {
    expect(manager).toBeDefined();
  });

  it('gets weights for profile', () => {
    const weights = manager.getWeights('fast');
    expect(weights).toBeDefined();
    expect(weights.processingSpeed).toBeGreaterThan(0.4);
  });

  it('gets available profiles', () => {
    const profiles = manager.getAvailableProfiles();
    expect(profiles.length).toBeGreaterThan(0);
    expect(profiles).toContain('fast');
    expect(profiles).toContain('balanced');
    expect(profiles).toContain('high_quality');
  });

  it('gets recommended profile by complexity', () => {
    expect(manager.getRecommendedProfile(10)).toBe('fast');
    expect(manager.getRecommendedProfile(30)).toBe('balanced');
    expect(manager.getRecommendedProfile(50)).toBe('high_quality');
    expect(manager.getRecommendedProfile(80)).toBe('enterprise');
    expect(manager.getRecommendedProfile(95)).toBe('lossless');
  });

  it('sets custom weights', () => {
    const customWeights: ProfileWeights = {
      layoutFidelity: 0.5,
      conversionAccuracy: 0.3,
      processingSpeed: 0.1,
      currentLoad: 0.05,
      engineHealth: 0.05,
      memoryUsage: 0.0,
      queueLength: 0.0,
    };
    manager.setCustomWeights(customWeights);

    const weights = manager.getWeights('custom');
    expect(weights.layoutFidelity).toBeGreaterThan(0.4);
  });

  it('gets profile description', () => {
    const desc = manager.getProfileDescription('fast');
    expect(desc).toBeDefined();
    expect(desc.length).toBeGreaterThan(0);
  });
});

// ── ResourceMonitor Tests ───────────────────────────────────────

describe('ResourceMonitor', () => {
  let monitor: ResourceMonitor;

  beforeEach(() => {
    monitor = new ResourceMonitor();
  });

  it('creates resource monitor', () => {
    expect(monitor).toBeDefined();
  });

  it('gets system resources', () => {
    const resources = monitor.getSystemResourcesSync();
    expect(resources).toBeDefined();
    expect(resources.availableMemoryMB).toBeGreaterThan(0);
    expect(resources.totalMemoryMB).toBeGreaterThan(0);
  });

  it('calculates engine load', () => {
    const engine = createMockEngine();
    const resources = monitor.getSystemResourcesSync();

    const load = monitor.calculateEngineLoad(engine, resources);
    expect(load).toBeGreaterThanOrEqual(0);
    expect(load).toBeLessThanOrEqual(1);
  });

  it('checks resource availability', () => {
    const engine = createMockEngine();
    const resources = monitor.getSystemResourcesSync();

    const hasEnough = monitor.hasEnoughResources(engine, resources, 64);
    expect(hasEnough).toBe(true);
  });

  it('gets resource pressure', () => {
    const resources = monitor.getSystemResourcesSync();
    const pressure = monitor.getResourcePressure(resources);
    expect(['low', 'medium', 'high', 'critical']).toContain(pressure);
  });

  it('estimates memory requirement', () => {
    const memory = monitor.estimateMemoryRequirement(1024 * 1024, 10, false, false);
    expect(memory).toBeGreaterThan(0);
  });
});

// ── ScoringEngine Tests ─────────────────────────────────────────

describe('ScoringEngine', () => {
  let engine: ScoringEngine;

  beforeEach(() => {
    engine = new ScoringEngine();
  });

  it('creates scoring engine', () => {
    expect(engine).toBeDefined();
  });

  it('calculates score for engine', () => {
    const mockEngine = createMockEngine();
    const input = createMockInput();
    const weights = DEFAULT_PROFILES.balanced;

    const result = engine.calculateScore(mockEngine, input, weights);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
    expect(result.factors.length).toBeGreaterThan(0);
  });

  it('calculates adjusted score', () => {
    const adjustments = [
      { factor: 'boost', adjustment: 0.1, reason: 'Test boost' },
    ];

    const result = engine.calculateAdjustedScore(0.5, adjustments);
    expect(result.score).toBeCloseTo(0.6, 1);
  });
});

// ── RuleEngine Tests ────────────────────────────────────────────

describe('RuleEngine', () => {
  let engine: RuleEngine;

  beforeEach(() => {
    engine = new RuleEngine();
  });

  it('creates rule engine', () => {
    expect(engine).toBeDefined();
  });

  it('gets default rules', () => {
    const rules = engine.getRules();
    expect(rules.length).toBeGreaterThan(0);
  });

  it('evaluates rules', () => {
    const input = createMockInput();
    const rankedEngines: RankedEngine[] = [{
      engine: createMockEngine(),
      score: 0.7,
      reason: 'Test',
      factors: [],
    }];

    const context = {
      input,
      rankedEngines,
      systemResources: input.systemResources,
    };

    const results = engine.evaluate(context);
    expect(results).toBeDefined();
  });
});

// ── FallbackPlanner Tests ───────────────────────────────────────

describe('FallbackPlanner', () => {
  let planner: FallbackPlanner;

  beforeEach(() => {
    planner = new FallbackPlanner();
  });

  it('creates fallback planner', () => {
    expect(planner).toBeDefined();
  });

  it('creates fallback plan', () => {
    const engines = [
      createMockEngine({ metadata: { engineId: 'engine1', engineName: 'Engine 1', engineVersion: '1.0.0', vendor: 'Test', engineType: 'client', description: 'Test', enabled: true } }),
      createMockEngine({ metadata: { engineId: 'engine2', engineName: 'Engine 2', engineVersion: '1.0.0', vendor: 'Test', engineType: 'local', description: 'Test', enabled: true } }),
    ];

    const plan = planner.createPlan(engines);
    expect(plan.primary).toBeDefined();
    expect(plan.retryStrategy).toBeDefined();
  });

  it('gets next engine in chain', () => {
    const engines = [
      createMockEngine({ metadata: { engineId: 'engine1', engineName: 'Engine 1', engineVersion: '1.0.0', vendor: 'Test', engineType: 'client', description: 'Test', enabled: true } }),
      createMockEngine({ metadata: { engineId: 'engine2', engineName: 'Engine 2', engineVersion: '1.0.0', vendor: 'Test', engineType: 'local', description: 'Test', enabled: true } }),
    ];

    const plan = planner.createPlan(engines);
    const next = planner.getNextEngine(plan, 'engine1');
    expect(next?.metadata.engineId).toBe('engine2');
  });
});

// ── SelectionEventEmitter Tests ─────────────────────────────────

describe('SelectionEventEmitter', () => {
  let emitter: SelectionEventEmitter;

  beforeEach(() => {
    emitter = new SelectionEventEmitter();
  });

  it('creates event emitter', () => {
    expect(emitter).toBeDefined();
  });

  it('subscribes to events', () => {
    const listener = vi.fn();
    emitter.on('engine_selected', listener);

    expect(emitter.getListenerCount('engine_selected')).toBe(1);
  });

  it('emits events', () => {
    const listener = vi.fn();
    emitter.on('engine_selected', listener);

    const event = createSelectionEvent('engine_selected', 'test_engine');
    emitter.emit(event);

    expect(listener).toHaveBeenCalledWith(event);
  });

  it('clears all listeners', () => {
    emitter.on('engine_selected', vi.fn());
    emitter.clear();

    expect(emitter.getTotalListenerCount()).toBe(0);
  });
});

// ── SelectionLogger Tests ───────────────────────────────────────

describe('SelectionLogger', () => {
  let logger: SelectionLogger;

  beforeEach(() => {
    logger = new SelectionLogger();
  });

  it('creates logger', () => {
    expect(logger).toBeDefined();
  });

  it('logs info messages', () => {
    logger.info('Test message');
    expect(logger.getLogCount()).toBe(1);
  });

  it('logs selection result', () => {
    const result: SelectionResult = {
      selectedEngine: createMockEngine(),
      selectionReason: 'Test reason',
      selectionScore: 0.8,
      alternativeEngines: [],
      estimatedConversionTime: 5000,
      estimatedMemory: 128,
      estimatedCPU: 'low',
      expectedQuality: 0.9,
      expectedLayoutFidelity: 0.85,
      expectedSuccessRate: 0.95,
      warnings: [],
      selectionDurationMs: 100,
    };

    logger.logSelectionResult(result);
    expect(logger.getLogCount()).toBe(1);
  });

  it('clears logs', () => {
    logger.info('Test');
    logger.clear();
    expect(logger.getLogCount()).toBe(0);
  });
});

// ── Integration Tests ───────────────────────────────────────────

describe('Integration', () => {
  it('full selection workflow', async () => {
    const selector = new EngineSelector();
    selector.setLoggingEnabled(false);

    const engines = [
      createMockEngine(),
      createMockEngine({
        metadata: {
          engineId: 'local_engine',
          engineName: 'Local Engine',
          engineVersion: '1.0.0',
          vendor: 'Test',
          engineType: 'local',
          description: 'Test',
          enabled: true,
        },
      }),
    ];

    const result = await selector.select(
      createMockDocumentAnalysis(),
      createMockComplexityResult(),
      'merge_pdf',
      'balanced',
      engines,
    );

    expect(result).toBeDefined();
    expect(result.selectedEngine).toBeDefined();
    expect(result.selectionScore).toBeGreaterThanOrEqual(0);
    expect(result.selectionScore).toBeLessThanOrEqual(1);
    expect(result.selectionReason).toBeDefined();
  });

  it('selects with user preferences', async () => {
    const selector = new EngineSelector();
    selector.setLoggingEnabled(false);

    const engines = [createMockEngine()];

    const result = await selector.select(
      createMockDocumentAnalysis(),
      createMockComplexityResult(),
      'merge_pdf',
      'fast',
      engines,
      { preferOffline: true },
    );

    expect(result).toBeDefined();
  });

  it('gets ranking', () => {
    const selector = new EngineSelector();

    const engines = [
      createMockEngine(),
      createMockEngine({
        metadata: {
          engineId: 'local_engine',
          engineName: 'Local Engine',
          engineVersion: '1.0.0',
          vendor: 'Test',
          engineType: 'local',
          description: 'Test',
          enabled: true,
        },
      }),
    ];

    const ranking = selector.getRanking(
      createMockDocumentAnalysis(),
      createMockComplexityResult(),
      'merge_pdf',
      'balanced',
      engines,
    );

    expect(ranking.length).toBe(2);
    expect(ranking[0].score).toBeGreaterThanOrEqual(ranking[1].score);
  });

  it('compares two engines', () => {
    const selector = new EngineSelector();

    const engineA = createMockEngine();
    const engineB = createMockEngine({
      metadata: {
        engineId: 'engine_b',
        engineName: 'Engine B',
        engineVersion: '1.0.0',
        vendor: 'Test',
        engineType: 'local',
        description: 'Test',
        enabled: true,
      },
    });

    const result = selector.compare(
      engineA,
      engineB,
      createMockDocumentAnalysis(),
      createMockComplexityResult(),
      'merge_pdf',
    );

    expect(result.winner).toBeDefined();
    expect(result.scoreA).toBeGreaterThanOrEqual(0);
    expect(result.scoreB).toBeGreaterThanOrEqual(0);
  });
});
