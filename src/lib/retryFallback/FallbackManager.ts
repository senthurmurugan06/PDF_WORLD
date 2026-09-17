/**
 * Fallback Manager
 *
 * Manages fallback operations to alternative engines and workers.
 */

import type {
  FailureInfo,
  RecoveryStrategy,
  FallbackPolicyConfig,
} from './RecoveryTypes';

// ── Fallback Manager ────────────────────────────────────────────

// ── Fallback Manager ────────────────────────────────────────────

export class FallbackManager {
  private config: FallbackPolicyConfig;
  private enginePerformance: Map<string, EnginePerformanceData> = new Map();
  private workerHealth: Map<string, WorkerHealthData> = new Map();

  constructor(config?: Partial<FallbackPolicyConfig>) {
    this.config = {
      enabledStrategies: config?.enabledStrategies ?? [
        'retry_different_engine',
        'retry_different_worker',
        'retry_enterprise_engine',
        'retry_cloud_engine',
        'retry_offline_engine',
      ],
      engineSelectionCriteria: config?.engineSelectionCriteria ?? {
        preferHighSimilarity: true,
        preferLowLatency: false,
        preferHighSuccessRate: true,
        maxComplexity: 'high',
        requiredCapabilities: [],
      },
      workerSelectionCriteria: config?.workerSelectionCriteria ?? {
        preferHealthyWorkers: true,
        preferLowLoad: true,
        avoidRecentFailures: true,
        minHealthScore: 0.7,
      },
      similarityThresholds: config?.similarityThresholds ?? {
        accept: 99,
        warning: 97,
        retry: 95,
        fallback: 90,
      },
      qualityThresholds: config?.qualityThresholds ?? {
        accept: 95,
        warning: 90,
        retry: 85,
        fallback: 80,
      },
    };
  }

  /**
   * Should fallback
   */
  shouldFallback(failure: FailureInfo, similarityScore: number | null, qualityScore: number | null): boolean {
    // Check similarity thresholds
    if (similarityScore !== null && similarityScore < this.config.similarityThresholds.fallback) {
      return true;
    }

    // Check quality thresholds
    if (qualityScore !== null && qualityScore < this.config.qualityThresholds.fallback) {
      return true;
    }

    // Check failure category
    const fallbackCategories = ['engine_failure', 'validation_failure', 'similarity_failure', 'corrupted_output'];
    if (fallbackCategories.includes(failure.category)) {
      return true;
    }

    return false;
  }

  /**
   * Select fallback engine
   */
  selectFallbackEngine(currentEngine: string, failure: FailureInfo, availableEngines: ReadonlyArray<string>): string | null {
    const candidates = availableEngines.filter(e => e !== currentEngine);
    if (candidates.length === 0) return null;

    // Score each candidate
    const scored = candidates.map(engine => ({
      engine,
      score: this.scoreEngine(engine, failure),
    }));

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    return scored[0].engine;
  }

  /**
   * Select fallback worker
   */
  selectFallbackWorker(currentWorker: string | null, _failure: FailureInfo, availableWorkers: ReadonlyArray<string>): string | null {
    const candidates = availableWorkers.filter(w => w !== currentWorker);
    if (candidates.length === 0) return null;

    // Score each candidate
    const scored = candidates.map(worker => ({
      worker,
      score: this.scoreWorker(worker),
    }));

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    return scored[0].worker;
  }

  /**
   * Get fallback strategy
   */
  getFallbackStrategy(_failure: FailureInfo, retryCount: number): RecoveryStrategy {
    if (retryCount === 0) {
      return 'retry_different_engine';
    }

    if (retryCount === 1) {
      return 'retry_different_worker';
    }

    if (retryCount === 2) {
      return 'retry_enterprise_engine';
    }

    if (retryCount >= 3) {
      return 'manual_escalation';
    }

    return 'retry_different_engine';
  }

  /**
   * Score engine
   */
  private scoreEngine(engine: string, _failure: FailureInfo): number {
    let score = 50; // Base score

    const performance = this.enginePerformance.get(engine);
    if (performance) {
      // Success rate factor
      score += performance.successRate * 30;

      // Similarity factor
      score += (performance.averageSimilarity / 100) * 20;

      // Quality factor
      score += (performance.averageQuality / 100) * 10;

      // Runtime factor (lower is better)
      if (performance.averageRuntime < 5000) {
        score += 10;
      }
    }

    // Adjust based on engine type preference
    if (this.config.engineSelectionCriteria.preferHighSimilarity && engine.includes('enterprise')) {
      score += 15;
    }

    if (this.config.engineSelectionCriteria.preferLowLatency && engine.includes('local')) {
      score += 10;
    }

    return score;
  }

  /**
   * Score worker
   */
  private scoreWorker(worker: string): number {
    let score = 50; // Base score

    const health = this.workerHealth.get(worker);
    if (health) {
      // Health score factor
      score += health.healthScore * 40;

      // Load factor (lower load is better)
      score += (1 - health.currentLoad) * 30;

      // Recent failures factor
      if (health.recentFailures === 0) {
        score += 20;
      } else if (health.recentFailures < 3) {
        score += 10;
      }
    }

    return score;
  }

  /**
   * Update engine performance
   */
  updateEnginePerformance(engine: string, data: EnginePerformanceData): void {
    this.enginePerformance.set(engine, data);
  }

  /**
   * Update worker health
   */
  updateWorkerHealth(worker: string, data: WorkerHealthData): void {
    this.workerHealth.set(worker, data);
  }

  /**
   * Get config
   */
  getConfig(): FallbackPolicyConfig {
    return { ...this.config };
  }
}

// ── Supporting Types ────────────────────────────────────────────

interface EnginePerformanceData {
  readonly successRate: number;
  readonly averageSimilarity: number;
  readonly averageQuality: number;
  readonly averageRuntime: number;
}

interface WorkerHealthData {
  readonly healthScore: number;
  readonly currentLoad: number;
  readonly recentFailures: number;
}
