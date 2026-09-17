/**
 * Retry Fallback Manager
 *
 * Main orchestrator for the Enterprise Automatic Retry & Fallback Manager.
 * Automatically recovers from failures without requiring user intervention.
 */

import type {
  RetryFallbackConfiguration,
  FailureInfo,
  RecoveryPlan,
  RecoveryResult,
  RecoveryHistoryEntry,
  RecoveryStatus,
} from './RecoveryTypes';
import { FailureAnalyzer, type FailureAnalysis } from './FailureAnalyzer';
import { RecoveryPlanner } from './RecoveryPlanner';
import { RetryManager } from './RetryManager';
import { FallbackManager } from './FallbackManager';
import { StrategySelector } from './StrategySelector';
import { RetryPolicy } from './RetryPolicy';
import { FallbackPolicy } from './FallbackPolicy';
import { RecoveryHistory } from './RecoveryHistory';
import { RecoveryMetricsManager } from './RecoveryMetrics';
import { RecoveryEventPublisher } from './RecoveryEvents';
import { RecoveryLogger } from './RecoveryLogger';

// ── Default Configuration ───────────────────────────────────────

const DEFAULT_CONFIGURATION: RetryFallbackConfiguration = {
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
    enabledStrategies: [
      'retry_different_engine',
      'retry_different_worker',
      'retry_enterprise_engine',
      'retry_cloud_engine',
      'retry_offline_engine',
    ],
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
};

// ── Retry Fallback Manager ──────────────────────────────────────

export class RetryFallbackManager {
  private config: RetryFallbackConfiguration;
  private failureAnalyzer: FailureAnalyzer;
  private recoveryPlanner: RecoveryPlanner;
  private retryManager: RetryManager;
  private fallbackManager: FallbackManager;
  private strategySelector: StrategySelector;
  private retryPolicy: RetryPolicy;
  private fallbackPolicy: FallbackPolicy;
  private recoveryHistory: RecoveryHistory;
  private metricsManager: RecoveryMetricsManager;
  private eventPublisher: RecoveryEventPublisher;
  private logger: RecoveryLogger;
  private activeRecoveries: Map<string, RecoveryState> = new Map();

  constructor(config?: Partial<RetryFallbackConfiguration>) {
    this.config = { ...DEFAULT_CONFIGURATION, ...config };
    this.failureAnalyzer = new FailureAnalyzer();
    this.recoveryPlanner = new RecoveryPlanner();
    this.retryManager = new RetryManager(this.config.retryPolicy);
    this.fallbackManager = new FallbackManager(this.config.fallbackPolicy);
    this.strategySelector = new StrategySelector();
    this.retryPolicy = new RetryPolicy(this.config.retryPolicy);
    this.fallbackPolicy = new FallbackPolicy(this.config.fallbackPolicy);
    this.recoveryHistory = new RecoveryHistory();
    this.metricsManager = new RecoveryMetricsManager();
    this.eventPublisher = new RecoveryEventPublisher();
    this.logger = new RecoveryLogger();
  }

  /**
   * Analyze failure
   */
  async analyzeFailure(failure: FailureInfo): Promise<FailureAnalysis> {
    const analysis = await this.failureAnalyzer.analyze(failure);
    this.logger.logFailureAnalysis(failure.failureId, failure.jobId, analysis.category, analysis.rootCause);
    return analysis;
  }

  /**
   * Create recovery plan
   */
  async createRecoveryPlan(
    failure: FailureInfo,
    availableEngines: ReadonlyArray<string>,
    availableWorkers: ReadonlyArray<string>
  ): Promise<RecoveryPlan> {
    const plan = await this.recoveryPlanner.createPlan(failure, availableEngines, availableWorkers);
    this.logger.logRecoveryPlanCreated(plan);
    return plan;
  }

  /**
   * Execute recovery
   */
  async executeRecovery(
    failure: FailureInfo,
    plan: RecoveryPlan,
    executor: RecoveryExecutor
  ): Promise<RecoveryResult> {
    const startTime = Date.now();
    const recoveryId = plan.recoveryId;

    // Check if we can start recovery
    if (this.activeRecoveries.size >= this.config.maxConcurrentRecoveries) {
      this.logger.logManualReviewRequired(recoveryId, failure.jobId, 'Max concurrent recoveries reached');
      return this.createManualReviewResult(failure, plan, 'Max concurrent recoveries reached');
    }

    // Start recovery
    this.activeRecoveries.set(recoveryId, {
      recoveryId,
      jobId: failure.jobId,
      plan,
      status: 'executing',
      startTime: new Date(),
    });

    this.logger.logRetryStarted(recoveryId, failure.jobId, plan.strategy, plan.retryCount);

    try {
      // Execute based on strategy
      let result: RecoveryResult;

      if (plan.strategy.startsWith('retry_')) {
        // Retry strategy
        this.eventPublisher.publishRetryStarted(recoveryId, failure.jobId, plan.strategy);
        result = await this.executeRetry(failure, plan, executor);
        this.eventPublisher.publishRetryCompleted(recoveryId, failure.jobId, result.success);
      } else if (plan.strategy.includes('different')) {
        // Fallback strategy
        this.eventPublisher.publishFallbackStarted(recoveryId, failure.jobId, plan.strategy);
        result = await this.executeFallback(failure, plan, executor);
        this.eventPublisher.publishFallbackCompleted(recoveryId, failure.jobId, result.success);
      } else {
        // Manual escalation or permanent failure
        result = this.createManualReviewResult(failure, plan, plan.reason);
      }

      // Record history
      this.recoveryHistory.addEntry({
        recoveryId,
        jobId: failure.jobId,
        failureCategory: failure.category,
        strategy: plan.strategy,
        success: result.success,
        retryCount: result.retryCount,
        fallbackCount: result.fallbackCount,
        duration: result.duration,
        timestamp: new Date(),
        originalEngine: failure.engineUsed,
        finalEngine: result.finalEngine,
        finalWorker: null,
        similarityScore: result.similarityScores[result.similarityScores.length - 1] ?? null,
        qualityScore: result.qualityScores[result.qualityScores.length - 1] ?? null,
      });

      // Record metrics
      this.metricsManager.recordRecovery({
        recoveryId,
        jobId: failure.jobId,
        failureCategory: failure.category,
        strategy: plan.strategy,
        success: result.success,
        retryCount: result.retryCount,
        fallbackCount: result.fallbackCount,
        duration: result.duration,
        timestamp: new Date(),
        originalEngine: failure.engineUsed,
        finalEngine: result.finalEngine,
        finalWorker: null,
        similarityScore: result.similarityScores[result.similarityScores.length - 1] ?? null,
        qualityScore: result.qualityScores[result.qualityScores.length - 1] ?? null,
      });

      // Publish events
      if (result.success) {
        this.eventPublisher.publishRecoverySucceeded(recoveryId, failure.jobId, plan.strategy);
        this.logger.logRecoverySucceeded(result);
      } else {
        this.eventPublisher.publishRecoveryFailed(recoveryId, failure.jobId, 'Recovery execution failed');
        this.logger.logRecoveryFailed(result, 'Recovery execution failed');
      }

      // Update strategy performance
      this.strategySelector.updateStrategyPerformance(plan.strategy, result.success, result.duration);

      // Log audit trail
      this.logger.logAuditTrail(result);

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown recovery error';

      const result: RecoveryResult = {
        recoveryId,
        jobId: failure.jobId,
        status: 'failed',
        strategy: plan.strategy,
        success: false,
        retryCount: plan.retryCount,
        fallbackCount: 0,
        previousWorkers: [],
        previousEngines: [failure.engineUsed],
        failureReasons: [errorMessage],
        similarityScores: [],
        qualityScores: [],
        executionTimes: [],
        finalEngine: plan.selectedEngine,
        finalWorker: plan.selectedWorker,
        duration,
        timestamp: new Date(),
      };

      this.eventPublisher.publishRecoveryFailed(recoveryId, failure.jobId, errorMessage);
      this.logger.logRecoveryFailed(result, errorMessage);

      return result;
    } finally {
      this.activeRecoveries.delete(recoveryId);
    }
  }

  /**
   * Execute retry
   */
  private async executeRetry(
    failure: FailureInfo,
    plan: RecoveryPlan,
    executor: RecoveryExecutor
  ): Promise<RecoveryResult> {
    const startTime = Date.now();

    try {
      const success = await executor.execute(plan.selectedEngine, plan.selectedWorker);
      const duration = Date.now() - startTime;

      return {
        recoveryId: plan.recoveryId,
        jobId: failure.jobId,
        status: success ? 'completed' : 'failed',
        strategy: plan.strategy,
        success,
        retryCount: plan.retryCount + 1,
        fallbackCount: 0,
        previousWorkers: failure.workerId ? [failure.workerId] : [],
        previousEngines: [failure.engineUsed],
        failureReasons: success ? [] : ['Retry failed'],
        similarityScores: [],
        qualityScores: [],
        executionTimes: [duration],
        finalEngine: plan.selectedEngine,
        finalWorker: plan.selectedWorker,
        duration,
        timestamp: new Date(),
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Retry execution failed';

      return {
        recoveryId: plan.recoveryId,
        jobId: failure.jobId,
        status: 'failed',
        strategy: plan.strategy,
        success: false,
        retryCount: plan.retryCount + 1,
        fallbackCount: 0,
        previousWorkers: failure.workerId ? [failure.workerId] : [],
        previousEngines: [failure.engineUsed],
        failureReasons: [errorMessage],
        similarityScores: [],
        qualityScores: [],
        executionTimes: [duration],
        finalEngine: plan.selectedEngine,
        finalWorker: plan.selectedWorker,
        duration,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Execute fallback
   */
  private async executeFallback(
    failure: FailureInfo,
    plan: RecoveryPlan,
    executor: RecoveryExecutor
  ): Promise<RecoveryResult> {
    const startTime = Date.now();

    try {
      const success = await executor.execute(plan.selectedEngine, plan.selectedWorker);
      const duration = Date.now() - startTime;

      return {
        recoveryId: plan.recoveryId,
        jobId: failure.jobId,
        status: success ? 'completed' : 'failed',
        strategy: plan.strategy,
        success,
        retryCount: plan.retryCount,
        fallbackCount: 1,
        previousWorkers: failure.workerId ? [failure.workerId] : [],
        previousEngines: [failure.engineUsed],
        failureReasons: success ? [] : ['Fallback failed'],
        similarityScores: [],
        qualityScores: [],
        executionTimes: [duration],
        finalEngine: plan.selectedEngine,
        finalWorker: plan.selectedWorker,
        duration,
        timestamp: new Date(),
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Fallback execution failed';

      return {
        recoveryId: plan.recoveryId,
        jobId: failure.jobId,
        status: 'failed',
        strategy: plan.strategy,
        success: false,
        retryCount: plan.retryCount,
        fallbackCount: 1,
        previousWorkers: failure.workerId ? [failure.workerId] : [],
        previousEngines: [failure.engineUsed],
        failureReasons: [errorMessage],
        similarityScores: [],
        qualityScores: [],
        executionTimes: [duration],
        finalEngine: plan.selectedEngine,
        finalWorker: plan.selectedWorker,
        duration,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Create manual review result
   */
  private createManualReviewResult(failure: FailureInfo, plan: RecoveryPlan, reason: string): RecoveryResult {
    return {
      recoveryId: plan.recoveryId,
      jobId: failure.jobId,
      status: 'manual_review',
      strategy: plan.strategy,
      success: false,
      retryCount: plan.retryCount,
      fallbackCount: 0,
      previousWorkers: failure.workerId ? [failure.workerId] : [],
      previousEngines: [failure.engineUsed],
      failureReasons: [reason],
      similarityScores: [],
      qualityScores: [],
      executionTimes: [],
      finalEngine: plan.selectedEngine,
      finalWorker: plan.selectedWorker,
      duration: 0,
      timestamp: new Date(),
    };
  }

  /**
   * Retry operation
   */
  async retry(
    failure: FailureInfo,
    executor: RecoveryExecutor
  ): Promise<RecoveryResult> {
    const availableEngines = ['local_libreoffice', 'cloud_convert', 'enterprise_engine'];
    const availableWorkers = ['worker-1', 'worker-2', 'worker-3'];

    const plan = await this.createRecoveryPlan(failure, availableEngines, availableWorkers);
    return this.executeRecovery(failure, plan, executor);
  }

  /**
   * Fallback operation
   */
  async fallback(
    failure: FailureInfo,
    executor: RecoveryExecutor
  ): Promise<RecoveryResult> {
    const availableEngines = ['local_libreoffice', 'cloud_convert', 'enterprise_engine'];
    const availableWorkers = ['worker-1', 'worker-2', 'worker-3'];

    const plan = await this.createRecoveryPlan(failure, availableEngines, availableWorkers);
    return this.executeRecovery(failure, plan, executor);
  }

  /**
   * Cancel recovery
   */
  cancelRecovery(recoveryId: string): boolean {
    const state = this.activeRecoveries.get(recoveryId);
    if (state) {
      state.status = 'cancelled';
      this.activeRecoveries.delete(recoveryId);
      this.retryManager.cancelRetry(recoveryId);
      return true;
    }
    return false;
  }

  /**
   * Get recovery history
   */
  getRecoveryHistory(limit?: number): readonly RecoveryHistoryEntry[] {
    return this.recoveryHistory.getHistory(limit);
  }

  /**
   * Get recovery metrics
   */
  getRecoveryMetrics() {
    return this.metricsManager.getMetrics();
  }

  /**
   * Get active recoveries
   */
  getActiveRecoveries(): readonly RecoveryState[] {
    return Array.from(this.activeRecoveries.values());
  }

  /**
   * Get event publisher
   */
  getEventPublisher(): RecoveryEventPublisher {
    return this.eventPublisher;
  }

  /**
   * Get logger
   */
  getLogger(): RecoveryLogger {
    return this.logger;
  }

  /**
   * Get configuration
   */
  getConfiguration(): RetryFallbackConfiguration {
    return { ...this.config };
  }
}

// ── Supporting Types ────────────────────────────────────────────

export interface RecoveryExecutor {
  execute(engine: string, worker: string | null): Promise<boolean>;
}

interface RecoveryState {
  readonly recoveryId: string;
  readonly jobId: string;
  readonly plan: RecoveryPlan;
  status: RecoveryStatus;
  readonly startTime: Date;
}
