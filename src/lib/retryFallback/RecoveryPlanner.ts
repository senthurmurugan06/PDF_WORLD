/**
 * Recovery Planner
 *
 * Generates recovery plans based on failure analysis.
 */

import type {
  FailureInfo,
  RecoveryPlan,
  RecoveryStrategy,
} from './RecoveryTypes';
import { FailureAnalyzer, type FailureAnalysis } from './FailureAnalyzer';

// ── Recovery Planner ────────────────────────────────────────────

export class RecoveryPlanner {
  private analyzer: FailureAnalyzer;
  private enginePerformance: Map<string, EnginePerformanceData> = new Map();

  constructor() {
    this.analyzer = new FailureAnalyzer();
  }

  /**
   * Create recovery plan
   */
  async createPlan(failure: FailureInfo, availableEngines: ReadonlyArray<string>, availableWorkers: ReadonlyArray<string>): Promise<RecoveryPlan> {
    // Analyze failure
    const analysis = await this.analyzer.analyze(failure);

    // Select strategy
    const strategy = this.selectStrategy(analysis, failure);

    // Select engine
    const selectedEngine = this.selectEngine(strategy, failure, availableEngines);

    // Select worker
    const selectedWorker = this.selectWorker(strategy, failure, availableWorkers);

    // Calculate estimates
    const estimates = this.calculateEstimates(strategy, selectedEngine, failure);

    // Generate warnings
    const warnings = this.generateWarnings(analysis, strategy, failure);

    return {
      recoveryId: `recovery-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      jobId: failure.jobId,
      strategy,
      reason: analysis.rootCause,
      selectedEngine,
      selectedWorker,
      retryCount: (failure.metadata['retryCount'] as number) ?? 0,
      maxRetries: (failure.metadata['maxRetries'] as number) ?? 3,
      expectedQuality: estimates.expectedQuality,
      expectedSimilarity: estimates.expectedSimilarity,
      estimatedDuration: estimates.estimatedDuration,
      estimatedSuccessProbability: estimates.estimatedSuccessProbability,
      warnings,
      createdAt: new Date(),
    };
  }

  /**
   * Select strategy
   */
  private selectStrategy(analysis: FailureAnalysis, failure: FailureInfo): RecoveryStrategy {
    if (!analysis.recoverable) {
      return 'permanent_failure';
    }

    if (analysis.recommendedStrategies.length === 0) {
      return 'manual_escalation';
    }

    // Select based on failure category and history
    const retryCount = (failure.metadata['retryCount'] as number) ?? 0;

    if (retryCount === 0) {
      // First attempt - use first recommended strategy
      return analysis.recommendedStrategies[0];
    }

    if (retryCount < 3) {
      // Multiple attempts - cycle through strategies
      const index = retryCount % analysis.recommendedStrategies.length;
      return analysis.recommendedStrategies[index];
    }

    // Many attempts - escalate
    if (analysis.severity === 'critical') {
      return 'manual_escalation';
    }

    return 'retry_different_engine';
  }

  /**
   * Select engine
   */
  private selectEngine(strategy: RecoveryStrategy, failure: FailureInfo, availableEngines: ReadonlyArray<string>): string {
    const currentEngine = failure.engineUsed;

    switch (strategy) {
      case 'retry_same_engine':
        return currentEngine;

      case 'retry_different_engine':
        return this.findDifferentEngine(currentEngine, availableEngines);

      case 'retry_enterprise_engine':
        return this.findEnterpriseEngine(availableEngines) ?? currentEngine;

      case 'retry_cloud_engine':
        return this.findCloudEngine(availableEngines) ?? currentEngine;

      case 'retry_offline_engine':
        return this.findOfflineEngine(availableEngines) ?? currentEngine;

      default:
        return currentEngine;
    }
  }

  /**
   * Find different engine
   */
  private findDifferentEngine(currentEngine: string, availableEngines: ReadonlyArray<string>): string {
    const differentEngines = availableEngines.filter(e => e !== currentEngine);
    if (differentEngines.length === 0) return currentEngine;

    // Select based on performance
    let bestEngine = differentEngines[0];
    let bestScore = 0;

    for (const engine of differentEngines) {
      const performance = this.enginePerformance.get(engine);
      const score = performance ? performance.successRate * 100 : 50;
      if (score > bestScore) {
        bestScore = score;
        bestEngine = engine;
      }
    }

    return bestEngine;
  }

  /**
   * Find enterprise engine
   */
  private findEnterpriseEngine(availableEngines: ReadonlyArray<string>): string | null {
    return availableEngines.find(e => e.includes('enterprise')) ?? null;
  }

  /**
   * Find cloud engine
   */
  private findCloudEngine(availableEngines: ReadonlyArray<string>): string | null {
    return availableEngines.find(e => e.includes('cloud')) ?? null;
  }

  /**
   * Find offline engine
   */
  private findOfflineEngine(availableEngines: ReadonlyArray<string>): string | null {
    return availableEngines.find(e => e.includes('offline') || e.includes('local')) ?? null;
  }

  /**
   * Select worker
   */
  private selectWorker(strategy: RecoveryStrategy, failure: FailureInfo, availableWorkers: ReadonlyArray<string>): string | null {
    const currentWorker = failure.workerId;

    switch (strategy) {
      case 'retry_same_worker':
        return currentWorker;

      case 'retry_different_worker':
        return this.findDifferentWorker(currentWorker, availableWorkers);

      default:
        return null; // Let system assign
    }
  }

  /**
   * Find different worker
   */
  private findDifferentWorker(currentWorker: string | null, availableWorkers: ReadonlyArray<string>): string | null {
    const differentWorkers = availableWorkers.filter(w => w !== currentWorker);
    if (differentWorkers.length === 0) return currentWorker;
    return differentWorkers[0];
  }

  /**
   * Calculate estimates
   */
  private calculateEstimates(strategy: RecoveryStrategy, engine: string, failure: FailureInfo): RecoveryEstimates {
    const performance = this.enginePerformance.get(engine);

    const baseQuality = 85;
    const baseSimilarity = 85;
    const baseDuration = failure.executionTime * 1.2;
    const baseSuccessProbability = 0.7;

    let qualityMultiplier = 1.0;
    let similarityMultiplier = 1.0;
    let durationMultiplier = 1.0;
    let successMultiplier = 1.0;

    // Adjust based on strategy
    switch (strategy) {
      case 'retry_higher_quality_profile':
        qualityMultiplier = 1.1;
        similarityMultiplier = 1.1;
        durationMultiplier = 1.3;
        break;

      case 'retry_lower_quality_profile':
        qualityMultiplier = 0.9;
        similarityMultiplier = 0.9;
        durationMultiplier = 0.8;
        successMultiplier = 1.2;
        break;

      case 'retry_enterprise_engine':
        qualityMultiplier = 1.2;
        similarityMultiplier = 1.2;
        durationMultiplier = 1.5;
        successMultiplier = 1.1;
        break;

      case 'retry_cloud_engine':
        qualityMultiplier = 1.1;
        similarityMultiplier = 1.1;
        durationMultiplier = 0.9;
        break;

      case 'retry_offline_engine':
        qualityMultiplier = 1.0;
        similarityMultiplier = 1.0;
        durationMultiplier = 1.1;
        successMultiplier = 1.1;
        break;
    }

    // Adjust based on engine performance
    if (performance) {
      qualityMultiplier *= performance.successRate;
      similarityMultiplier *= performance.averageSimilarity / 100;
      successMultiplier *= performance.successRate;
    }

    return {
      expectedQuality: Math.min(100, baseQuality * qualityMultiplier),
      expectedSimilarity: Math.min(100, baseSimilarity * similarityMultiplier),
      estimatedDuration: Math.round(baseDuration * durationMultiplier),
      estimatedSuccessProbability: Math.min(1.0, baseSuccessProbability * successMultiplier),
    };
  }

  /**
   * Generate warnings
   */
  private generateWarnings(analysis: FailureAnalysis, strategy: RecoveryStrategy, failure: FailureInfo): ReadonlyArray<string> {
    const warnings: string[] = [];

    if (analysis.severity === 'critical') {
      warnings.push('Critical failure detected. Recovery may not be successful.');
    }

    if (analysis.confidence < 0.5) {
      warnings.push('Low confidence in failure analysis. Recovery strategy may not be optimal.');
    }

    const retryCount = (failure.metadata['retryCount'] as number) ?? 0;
    if (retryCount >= 2) {
      warnings.push(`This is retry attempt ${retryCount + 1}. Consider manual review if this attempt fails.`);
    }

    if (strategy === 'manual_escalation') {
      warnings.push('Manual review required. Automatic recovery not possible.');
    }

    return warnings;
  }

  /**
   * Update engine performance
   */
  updateEnginePerformance(engine: string, data: EnginePerformanceData): void {
    this.enginePerformance.set(engine, data);
  }

  /**
   * Get engine performance
   */
  getEnginePerformance(engine: string): EnginePerformanceData | undefined {
    return this.enginePerformance.get(engine);
  }
}

// ── Supporting Types ────────────────────────────────────────────

interface RecoveryEstimates {
  readonly expectedQuality: number;
  readonly expectedSimilarity: number;
  readonly estimatedDuration: number;
  readonly estimatedSuccessProbability: number;
}

interface EnginePerformanceData {
  readonly successRate: number;
  readonly averageSimilarity: number;
  readonly averageQuality: number;
  readonly averageRuntime: number;
}
