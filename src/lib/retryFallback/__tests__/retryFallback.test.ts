/**
 * Retry Fallback Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  RetryFallbackManager,
  FailureAnalyzer,
  RecoveryPlanner,
  RetryManager,
  FallbackManager,
  StrategySelector,
  RetryPolicy,
  FallbackPolicy,
  RecoveryHistory,
  RecoveryMetricsManager,
  RecoveryEventPublisher,
  RecoveryLogger,
} from '../index';
import type {
  FailureInfo,
  RecoveryPlan,
  RetryFallbackConfiguration,
  RecoveryExecutor,
} from '../index';
import {
  getFailureCategoryLabel,
  getRecoveryStrategyLabel,
  getRecoveryStatusLabel,
  isRetryStrategy,
  isPermanentFailure,
} from '../index';

// ── Mock Data ───────────────────────────────────────────────────

const createMockFailureInfo = (overrides?: Partial<FailureInfo>): FailureInfo => ({
  failureId: `failure-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
  jobId: 'job-123',
  category: 'engine_failure',
  message: 'Conversion failed: LibreOffice engine error',
  stackTrace: null,
  timestamp: new Date(),
  engineUsed: 'local_libreoffice',
  workerId: 'worker-1',
  operation: 'word_to_pdf',
  documentType: 'docx',
  complexityLevel: 'medium',
  executionTime: 5000,
  similarityScore: null,
  qualityScore: null,
  metadata: {
    retryCount: 0,
    maxRetries: 3,
  },
  ...overrides,
});

const createMockRecoveryPlan = (overrides?: Partial<RecoveryPlan>): RecoveryPlan => ({
  recoveryId: `recovery-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
  jobId: 'job-123',
  strategy: 'retry_different_engine',
  reason: 'Engine failure',
  selectedEngine: 'cloud_convert',
  selectedWorker: null,
  retryCount: 0,
  maxRetries: 3,
  expectedQuality: 85,
  expectedSimilarity: 85,
  estimatedDuration: 6000,
  estimatedSuccessProbability: 0.7,
  warnings: [],
  createdAt: new Date(),
  ...overrides,
});

const _createMockConfiguration = (overrides?: Partial<RetryFallbackConfiguration>): RetryFallbackConfiguration => ({
  retryPolicy: {
    maxRetries: 3,
    backoffType: 'exponential',
    initialDelayMs: 1000,
    maxDelayMs: 30000,
    backoffMultiplier: 2,
    retryWindowMs: 300000,
    retryConditions: [],
  },
  fallbackPolicy: {
    enabledStrategies: ['retry_different_engine', 'retry_different_worker'],
    engineSelectionCriteria: {
      preferHighSimilarity: true,
      preferLowLatency: false,
      preferHighSuccessRate: true,
      maxComplexity: 'high',
      requiredCapabilities: [],
    },
    workerSelectionCriteria: {
      preferHealthyWorkers: true,
      preferLowLoad: true,
      avoidRecentFailures: true,
      minHealthScore: 0.7,
    },
    similarityThresholds: {
      accept: 99,
      warning: 97,
      retry: 95,
      fallback: 90,
    },
    qualityThresholds: {
      accept: 95,
      warning: 90,
      retry: 85,
      fallback: 80,
    },
  },
  enableAutomaticRecovery: true,
  maxConcurrentRecoveries: 5,
  recoveryTimeoutMs: 300000,
  enableManualEscalation: true,
  enableEngineLearning: true,
  ...overrides,
});

const createMockExecutor = (success: boolean = true): RecoveryExecutor => ({
  execute: async () => success,
});

// ── Utility Function Tests ──────────────────────────────────────

describe('Utility Functions', () => {
  it('should get failure category label', () => {
    expect(getFailureCategoryLabel('worker_failure')).toBe('Worker Failure');
    expect(getFailureCategoryLabel('engine_failure')).toBe('Engine Failure');
    expect(getFailureCategoryLabel('storage_failure')).toBe('Storage Failure');
    expect(getFailureCategoryLabel('timeout')).toBe('Timeout');
  });

  it('should get recovery strategy label', () => {
    expect(getRecoveryStrategyLabel('retry_same_worker')).toBe('Retry Same Worker');
    expect(getRecoveryStrategyLabel('retry_different_engine')).toBe('Retry Different Engine');
    expect(getRecoveryStrategyLabel('manual_escalation')).toBe('Manual Escalation');
    expect(getRecoveryStrategyLabel('permanent_failure')).toBe('Permanent Failure');
  });

  it('should get recovery status label', () => {
    expect(getRecoveryStatusLabel('pending')).toBe('Pending');
    expect(getRecoveryStatusLabel('executing')).toBe('Executing');
    expect(getRecoveryStatusLabel('completed')).toBe('Completed');
    expect(getRecoveryStatusLabel('failed')).toBe('Failed');
  });

  it('should check if strategy is retry', () => {
    expect(isRetryStrategy('retry_same_worker')).toBe(true);
    expect(isRetryStrategy('retry_different_engine')).toBe(true);
    expect(isRetryStrategy('manual_escalation')).toBe(false);
    expect(isRetryStrategy('permanent_failure')).toBe(false);
  });

  it('should check if failure is permanent', () => {
    expect(isPermanentFailure('permanent_failure')).toBe(true);
    expect(isPermanentFailure('manual_escalation')).toBe(true);
    expect(isPermanentFailure('retry_same_worker')).toBe(false);
    expect(isPermanentFailure('retry_different_engine')).toBe(false);
  });
});

// ── FailureAnalyzer Tests ───────────────────────────────────────

describe('FailureAnalyzer', () => {
  let analyzer: FailureAnalyzer;

  beforeEach(() => {
    analyzer = new FailureAnalyzer();
  });

  it('should analyze failure', async () => {
    const failure = createMockFailureInfo();
    const analysis = await analyzer.analyze(failure);
    expect(analysis.failureId).toBe(failure.failureId);
    expect(analysis.category).toBeDefined();
    expect(analysis.severity).toBeDefined();
    expect(analysis.recoverable).toBeDefined();
    expect(analysis.rootCause).toBeDefined();
    expect(analysis.recommendedStrategies.length).toBeGreaterThan(0);
  });

  it('should categorize worker failure', async () => {
    const failure = createMockFailureInfo({ message: 'Worker process crashed' });
    const analysis = await analyzer.analyze(failure);
    expect(analysis.category).toBe('worker_failure');
  });

  it('should categorize engine failure', async () => {
    const failure = createMockFailureInfo({ message: 'LibreOffice engine error' });
    const analysis = await analyzer.analyze(failure);
    expect(analysis.category).toBe('engine_failure');
  });

  it('should categorize timeout', async () => {
    const failure = createMockFailureInfo({ message: 'Operation timed out' });
    const analysis = await analyzer.analyze(failure);
    expect(analysis.category).toBe('timeout');
  });

  it('should detect non-recoverable failure', async () => {
    const failure = createMockFailureInfo({ message: 'Unsupported document format' });
    const analysis = await analyzer.analyze(failure);
    expect(analysis.recoverable).toBe(false);
  });
});

// ── RecoveryPlanner Tests ───────────────────────────────────────

describe('RecoveryPlanner', () => {
  let planner: RecoveryPlanner;

  beforeEach(() => {
    planner = new RecoveryPlanner();
  });

  it('should create recovery plan', async () => {
    const failure = createMockFailureInfo();
    const availableEngines = ['local_libreoffice', 'cloud_convert', 'enterprise_engine'];
    const availableWorkers = ['worker-1', 'worker-2', 'worker-3'];

    const plan = await planner.createPlan(failure, availableEngines, availableWorkers);
    expect(plan.recoveryId).toBeDefined();
    expect(plan.jobId).toBe('job-123');
    expect(plan.strategy).toBeDefined();
    expect(plan.selectedEngine).toBeDefined();
  });
});

// ── RetryManager Tests ──────────────────────────────────────────

describe('RetryManager', () => {
  let manager: RetryManager;

  beforeEach(() => {
    manager = new RetryManager();
  });

  it('should check if should retry', () => {
    const failure = createMockFailureInfo();
    expect(manager.shouldRetry(failure)).toBe(true);
  });

  it('should not retry when max retries exceeded', () => {
    const failure = createMockFailureInfo({
      metadata: { retryCount: 3, maxRetries: 3 },
    });
    expect(manager.shouldRetry(failure)).toBe(false);
  });

  it('should calculate delay with exponential backoff', () => {
    expect(manager.calculateDelay(0)).toBe(1000);
    expect(manager.calculateDelay(1)).toBe(2000);
    expect(manager.calculateDelay(2)).toBe(4000);
    expect(manager.calculateDelay(3)).toBe(8000);
  });

  it('should start and complete retry', () => {
    const plan = createMockRecoveryPlan();
    manager.startRetry(plan.recoveryId, plan);
    manager.completeRetry(plan.recoveryId, true);
    expect(manager.getActiveRetries().length).toBe(0);
  });
});

// ── FallbackManager Tests ───────────────────────────────────────

describe('FallbackManager', () => {
  let manager: FallbackManager;

  beforeEach(() => {
    manager = new FallbackManager();
  });

  it('should check if should fallback', () => {
    const failure = createMockFailureInfo();
    expect(manager.shouldFallback(failure, 85, 80)).toBe(true);
  });

  it('should not fallback when scores are high', () => {
    const failure = createMockFailureInfo({ category: 'timeout' });
    expect(manager.shouldFallback(failure, 99, 95)).toBe(false);
  });

  it('should select fallback engine', () => {
    const failure = createMockFailureInfo();
    const availableEngines = ['local_libreoffice', 'cloud_convert', 'enterprise_engine'];
    const engine = manager.selectFallbackEngine('local_libreoffice', failure, availableEngines);
    expect(engine).toBeDefined();
    expect(engine).not.toBe('local_libreoffice');
  });

  it('should select fallback worker', () => {
    const failure = createMockFailureInfo();
    const availableWorkers = ['worker-1', 'worker-2', 'worker-3'];
    const worker = manager.selectFallbackWorker('worker-1', failure, availableWorkers);
    expect(worker).toBeDefined();
    expect(worker).not.toBe('worker-1');
  });

  it('should get fallback strategy', () => {
    const failure = createMockFailureInfo();
    expect(manager.getFallbackStrategy(failure, 0)).toBe('retry_different_engine');
    expect(manager.getFallbackStrategy(failure, 1)).toBe('retry_different_worker');
    expect(manager.getFallbackStrategy(failure, 2)).toBe('retry_enterprise_engine');
    expect(manager.getFallbackStrategy(failure, 3)).toBe('manual_escalation');
  });
});

// ── StrategySelector Tests ──────────────────────────────────────

describe('StrategySelector', () => {
  let selector: StrategySelector;

  beforeEach(() => {
    selector = new StrategySelector();
  });

  it('should select strategy', async () => {
    const failure = createMockFailureInfo();
    const analysis = await new FailureAnalyzer().analyze(failure);
    const context = {
      complexityLevel: 'medium',
      qualityRequired: false,
      timeSensitive: false,
      availableEngines: ['local_libreoffice', 'cloud_convert'],
      availableWorkers: ['worker-1', 'worker-2'],
    };

    const strategy = await selector.selectStrategy(failure, analysis, context);
    expect(strategy).toBeDefined();
  });

  it('should update strategy performance', () => {
    selector.updateStrategyPerformance('retry_different_engine', true, 5000);
    selector.updateStrategyPerformance('retry_different_engine', false, 6000);
    const scores = selector.getStrategyScores();
    expect(scores.length).toBeGreaterThan(0);
  });
});

// ── RetryPolicy Tests ───────────────────────────────────────────

describe('RetryPolicy', () => {
  let policy: RetryPolicy;

  beforeEach(() => {
    policy = new RetryPolicy();
  });

  it('should check if should retry', () => {
    expect(policy.shouldRetry('engine_failure', 0)).toBe(true);
    expect(policy.shouldRetry('engine_failure', 2)).toBe(true);
    expect(policy.shouldRetry('engine_failure', 3)).toBe(false);
  });

  it('should not retry cancellation', () => {
    expect(policy.shouldRetry('cancellation', 0)).toBe(false);
  });

  it('should not retry unsupported document', () => {
    expect(policy.shouldRetry('unsupported_document', 0)).toBe(false);
  });

  it('should calculate delay', () => {
    expect(policy.calculateDelay('engine_failure', 0)).toBe(2000);
    expect(policy.calculateDelay('engine_failure', 1)).toBe(4000);
    expect(policy.calculateDelay('engine_failure', 2)).toBe(8000);
  });

  it('should get max retries for category', () => {
    expect(policy.getMaxRetries('worker_failure')).toBe(3);
    expect(policy.getMaxRetries('engine_failure')).toBe(3);
    expect(policy.getMaxRetries('storage_failure')).toBe(2);
  });
});

// ── FallbackPolicy Tests ────────────────────────────────────────

describe('FallbackPolicy', () => {
  let policy: FallbackPolicy;

  beforeEach(() => {
    policy = new FallbackPolicy();
  });

  it('should check if should fallback', () => {
    expect(policy.shouldFallback('engine_failure', null, null)).toBe(true);
    expect(policy.shouldFallback('validation_failure', null, null)).toBe(true);
    expect(policy.shouldFallback('worker_failure', null, null)).toBe(false);
  });

  it('should get similarity action', () => {
    expect(policy.getSimilarityAction(99)).toBe('accept');
    expect(policy.getSimilarityAction(97)).toBe('warning');
    expect(policy.getSimilarityAction(95)).toBe('retry');
    expect(policy.getSimilarityAction(85)).toBe('fallback');
  });

  it('should get quality action', () => {
    expect(policy.getQualityAction(95)).toBe('accept');
    expect(policy.getQualityAction(90)).toBe('warning');
    expect(policy.getQualityAction(85)).toBe('retry');
    expect(policy.getQualityAction(75)).toBe('fallback');
  });

  it('should check if strategy is enabled', () => {
    expect(policy.isStrategyEnabled('retry_different_engine')).toBe(true);
    expect(policy.isStrategyEnabled('retry_same_worker')).toBe(false);
  });
});

// ── RecoveryHistory Tests ───────────────────────────────────────

describe('RecoveryHistory', () => {
  let history: RecoveryHistory;

  beforeEach(() => {
    history = new RecoveryHistory();
  });

  it('should add entry', () => {
    history.addEntry({
      recoveryId: 'recovery-123',
      jobId: 'job-123',
      failureCategory: 'engine_failure',
      strategy: 'retry_different_engine',
      success: true,
      retryCount: 1,
      fallbackCount: 0,
      duration: 5000,
      timestamp: new Date(),
      originalEngine: 'local_libreoffice',
      finalEngine: 'cloud_convert',
      finalWorker: null,
      similarityScore: 95,
      qualityScore: 90,
    });
    expect(history.getEntryCount()).toBe(1);
  });

  it('should get history', () => {
    history.addEntry({
      recoveryId: 'recovery-123',
      jobId: 'job-123',
      failureCategory: 'engine_failure',
      strategy: 'retry_different_engine',
      success: true,
      retryCount: 1,
      fallbackCount: 0,
      duration: 5000,
      timestamp: new Date(),
      originalEngine: 'local_libreoffice',
      finalEngine: 'cloud_convert',
      finalWorker: null,
      similarityScore: 95,
      qualityScore: 90,
    });
    const entries = history.getHistory();
    expect(entries.length).toBe(1);
  });

  it('should get statistics', () => {
    history.addEntry({
      recoveryId: 'recovery-123',
      jobId: 'job-123',
      failureCategory: 'engine_failure',
      strategy: 'retry_different_engine',
      success: true,
      retryCount: 1,
      fallbackCount: 0,
      duration: 5000,
      timestamp: new Date(),
      originalEngine: 'local_libreoffice',
      finalEngine: 'cloud_convert',
      finalWorker: null,
      similarityScore: 95,
      qualityScore: 90,
    });
    const stats = history.getStatistics();
    expect(stats.total).toBe(1);
    expect(stats.successful).toBe(1);
    expect(stats.successRate).toBe(100);
  });
});

// ── RecoveryMetricsManager Tests ────────────────────────────────

describe('RecoveryMetricsManager', () => {
  let metricsManager: RecoveryMetricsManager;

  beforeEach(() => {
    metricsManager = new RecoveryMetricsManager();
  });

  it('should record recovery', () => {
    metricsManager.recordRecovery({
      recoveryId: 'recovery-123',
      jobId: 'job-123',
      failureCategory: 'engine_failure',
      strategy: 'retry_different_engine',
      success: true,
      retryCount: 1,
      fallbackCount: 0,
      duration: 5000,
      timestamp: new Date(),
      originalEngine: 'local_libreoffice',
      finalEngine: 'cloud_convert',
      finalWorker: null,
      similarityScore: 95,
      qualityScore: 90,
    });
    const metrics = metricsManager.getMetrics();
    expect(metrics.totalRecoveries).toBe(1);
    expect(metrics.successfulRecoveries).toBe(1);
  });

  it('should format metrics', () => {
    const metrics = metricsManager.getMetrics();
    const formatted = metricsManager.formatMetrics(metrics);
    expect(formatted).toContain('Recovery Metrics');
    expect(formatted).toContain('Total Recoveries');
  });
});

// ── RecoveryEventPublisher Tests ────────────────────────────────

describe('RecoveryEventPublisher', () => {
  let eventPublisher: RecoveryEventPublisher;

  beforeEach(() => {
    eventPublisher = new RecoveryEventPublisher();
  });

  it('should subscribe to recovery event', () => {
    const handler = vi.fn();
    const unsubscribe = eventPublisher.subscribe('retry.started' as any, handler);
    expect(typeof unsubscribe).toBe('function');
  });

  it('should publish retry started event', () => {
    const handler = vi.fn();
    eventPublisher.subscribe('retry.started' as any, handler);
    eventPublisher.publishRetryStarted('recovery-123', 'job-123', 'retry_different_engine');
    expect(handler).toHaveBeenCalled();
  });

  it('should unsubscribe from recovery event', () => {
    const handler = vi.fn();
    const unsubscribe = eventPublisher.subscribe('retry.started' as any, handler);
    unsubscribe();
    eventPublisher.publishRetryStarted('recovery-123', 'job-123', 'retry_different_engine');
    expect(handler).not.toHaveBeenCalled();
  });
});

// ── RecoveryLogger Tests ────────────────────────────────────────

describe('RecoveryLogger', () => {
  let logger: RecoveryLogger;

  beforeEach(() => {
    logger = new RecoveryLogger();
  });

  it('should log failure analysis', () => {
    logger.logFailureAnalysis('recovery-123', 'job-123', 'engine_failure', 'Test failure');
    const logs = logger.getLogs();
    expect(logs.length).toBe(1);
  });

  it('should log retry started', () => {
    logger.logRetryStarted('recovery-123', 'job-123', 'retry_different_engine', 0);
    const logs = logger.getLogs();
    expect(logs.length).toBe(1);
  });

  it('should get logs by recovery ID', () => {
    logger.logFailureAnalysis('recovery-123', 'job-123', 'engine_failure', 'Test failure');
    logger.logFailureAnalysis('recovery-456', 'job-456', 'worker_failure', 'Test failure');
    const logs = logger.getLogsByRecoveryId('recovery-123');
    expect(logs.length).toBe(1);
  });

  it('should clear logs', () => {
    logger.logFailureAnalysis('recovery-123', 'job-123', 'engine_failure', 'Test failure');
    logger.clearLogs();
    const logs = logger.getLogs();
    expect(logs.length).toBe(0);
  });
});

// ── RetryFallbackManager Tests ──────────────────────────────────

describe('RetryFallbackManager', () => {
  let manager: RetryFallbackManager;

  beforeEach(() => {
    manager = new RetryFallbackManager();
  });

  it('should create manager with default configuration', () => {
    expect(manager).toBeDefined();
    const config = manager.getConfiguration();
    expect(config.enableAutomaticRecovery).toBe(true);
    expect(config.maxConcurrentRecoveries).toBe(5);
  });

  it('should create manager with custom configuration', () => {
    const customManager = new RetryFallbackManager({
      maxConcurrentRecoveries: 10,
      recoveryTimeoutMs: 600000,
    });
    const config = customManager.getConfiguration();
    expect(config.maxConcurrentRecoveries).toBe(10);
    expect(config.recoveryTimeoutMs).toBe(600000);
  });

  it('should analyze failure', async () => {
    const failure = createMockFailureInfo();
    const analysis = await manager.analyzeFailure(failure);
    expect(analysis.failureId).toBe(failure.failureId);
    expect(analysis.category).toBeDefined();
  });

  it('should create recovery plan', async () => {
    const failure = createMockFailureInfo();
    const availableEngines = ['local_libreoffice', 'cloud_convert', 'enterprise_engine'];
    const availableWorkers = ['worker-1', 'worker-2', 'worker-3'];

    const plan = await manager.createRecoveryPlan(failure, availableEngines, availableWorkers);
    expect(plan.recoveryId).toBeDefined();
    expect(plan.jobId).toBe('job-123');
    expect(plan.strategy).toBeDefined();
  });

  it('should execute recovery', async () => {
    const failure = createMockFailureInfo();
    const availableEngines = ['local_libreoffice', 'cloud_convert', 'enterprise_engine'];
    const availableWorkers = ['worker-1', 'worker-2', 'worker-3'];

    const plan = await manager.createRecoveryPlan(failure, availableEngines, availableWorkers);
    const executor = createMockExecutor(true);
    const result = await manager.executeRecovery(failure, plan, executor);
    expect(result.recoveryId).toBe(plan.recoveryId);
    expect(result.success).toBe(true);
  });

  it('should retry operation', async () => {
    const failure = createMockFailureInfo();
    const executor = createMockExecutor(true);
    const result = await manager.retry(failure, executor);
    expect(result.recoveryId).toBeDefined();
    expect(result.success).toBe(true);
  });

  it('should fallback operation', async () => {
    const failure = createMockFailureInfo();
    const executor = createMockExecutor(true);
    const result = await manager.fallback(failure, executor);
    expect(result.recoveryId).toBeDefined();
    expect(result.success).toBe(true);
  });

  it('should cancel recovery', async () => {
    const failure = createMockFailureInfo();
    const availableEngines = ['local_libreoffice', 'cloud_convert'];
    const availableWorkers = ['worker-1', 'worker-2'];

    const plan = await manager.createRecoveryPlan(failure, availableEngines, availableWorkers);
    // Start a recovery in background
    const executor = createMockExecutor(true);
    manager.executeRecovery(failure, plan, executor).catch(() => {});
    // Try to cancel
    const cancelled = manager.cancelRecovery(plan.recoveryId);
    expect(typeof cancelled).toBe('boolean');
  });

  it('should get recovery history', () => {
    const history = manager.getRecoveryHistory();
    expect(history.length).toBe(0);
  });

  it('should get recovery metrics', () => {
    const metrics = manager.getRecoveryMetrics();
    expect(metrics).toBeDefined();
    expect(metrics.totalRecoveries).toBe(0);
  });

  it('should get active recoveries', () => {
    const active = manager.getActiveRecoveries();
    expect(active.length).toBe(0);
  });

  it('should get event publisher', () => {
    const publisher = manager.getEventPublisher();
    expect(publisher).toBeDefined();
  });

  it('should get logger', () => {
    const logger = manager.getLogger();
    expect(logger).toBeDefined();
  });

  it('should get configuration', () => {
    const config = manager.getConfiguration();
    expect(config).toBeDefined();
    expect(config.retryPolicy).toBeDefined();
    expect(config.fallbackPolicy).toBeDefined();
  });
});
