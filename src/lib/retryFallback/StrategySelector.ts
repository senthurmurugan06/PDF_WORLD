/**
 * Strategy Selector
 *
 * Selects optimal recovery strategy based on failure analysis and context.
 */

import type {
  FailureInfo,
  RecoveryStrategy,
  FailureCategory,
} from './RecoveryTypes';
import { FailureAnalyzer, type FailureAnalysis } from './FailureAnalyzer';

// ── Strategy Selector ───────────────────────────────────────────

export class StrategySelector {
  private _analyzer: FailureAnalyzer;
  private _strategyScores: Map<RecoveryStrategy, StrategyScore> = new Map();



  constructor() {
    this._analyzer = new FailureAnalyzer();
    this.initializeStrategyScores();
  }

  /**
   * Initialize strategy scores
   */
  private initializeStrategyScores(): void {
    const strategies: RecoveryStrategy[] = [
      'retry_same_worker',
      'retry_different_worker',
      'retry_same_engine',
      'retry_different_engine',
      'retry_different_engine_version',
      'retry_lower_quality_profile',
      'retry_higher_quality_profile',
      'retry_enterprise_engine',
      'retry_cloud_engine',
      'retry_offline_engine',
      'manual_escalation',
      'permanent_failure',
    ];

    for (const strategy of strategies) {
      this._strategyScores.set(strategy, {
        strategy,
        successRate: 0.5,
        avgRecoveryTime: 5000,
        lastUsed: null,
        useCount: 0,
      });
    }
  }

  /**
   * Select strategy
   */
  async selectStrategy(
    failure: FailureInfo,
    analysis: FailureAnalysis,
    context: StrategyContext
  ): Promise<RecoveryStrategy> {
    // Get candidate strategies
    const candidates = analysis.recommendedStrategies;

    if (candidates.length === 0) {
      return 'manual_escalation';
    }

    // Score each candidate
    const scored = candidates.map(strategy => ({
      strategy,
      score: this.scoreStrategy(strategy, failure, analysis, context),
    }));

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    return scored[0].strategy;
  }

  /**
   * Score strategy
   */
  private scoreStrategy(
    strategy: RecoveryStrategy,
    failure: FailureInfo,
    _analysis: FailureAnalysis,
    context: StrategyContext
  ): number {
    let score = 50; // Base score

    // Historical performance factor
    const strategyScore = this._strategyScores.get(strategy);
    if (strategyScore) {
      score += strategyScore.successRate * 30;
    }

    // Failure category factor
    score += this.getCategoryScore(strategy, failure.category);

    // Context factor
    score += this.getContextScore(strategy, context);

    // Complexity factor
    score += this.getComplexityScore(strategy, failure.complexityLevel);

    // Retry count factor
    const retryCount = (failure.metadata['retryCount'] as number) ?? 0;
    if (retryCount > 0) {
      // Prefer different strategies for retries
      if (strategy.includes('different')) {
        score += 10;
      }
    }

    return score;
  }

  /**
   * Get category score
   */
  private getCategoryScore(strategy: RecoveryStrategy, category: FailureCategory): number {
    const categoryStrategyMap: Record<FailureCategory, RecoveryStrategy[]> = {
      worker_failure: ['retry_different_worker', 'retry_same_engine'],
      engine_failure: ['retry_different_engine', 'retry_different_engine_version'],
      storage_failure: ['retry_same_engine'],
      validation_failure: ['retry_different_engine', 'retry_higher_quality_profile'],
      similarity_failure: ['retry_higher_quality_profile', 'retry_enterprise_engine'],
      timeout: ['retry_different_engine', 'retry_offline_engine'],
      cancellation: [],
      network_failure: ['retry_same_engine', 'retry_cloud_engine'],
      corrupted_output: ['retry_different_engine', 'retry_different_worker'],
      unsupported_document: [],
      resource_exhaustion: ['retry_different_worker', 'retry_offline_engine'],
      unexpected_exception: ['retry_different_engine', 'retry_different_worker'],
    };

    const preferredStrategies = categoryStrategyMap[category] ?? [];
    if (preferredStrategies.includes(strategy)) {
      return 20;
    }

    return 0;
  }

  /**
   * Get context score
   */
  private getContextScore(strategy: RecoveryStrategy, context: StrategyContext): number {
    let score = 0;

    // High complexity - prefer enterprise engines
    if (context.complexityLevel === 'high' && strategy === 'retry_enterprise_engine') {
      score += 15;
    }

    // Low complexity - prefer offline engines
    if (context.complexityLevel === 'low' && strategy === 'retry_offline_engine') {
      score += 10;
    }

    // Quality required - prefer higher quality
    if (context.qualityRequired && strategy === 'retry_higher_quality_profile') {
      score += 20;
    }

    // Time sensitive - prefer faster engines
    if (context.timeSensitive && strategy === 'retry_offline_engine') {
      score += 10;
    }

    return score;
  }

  /**
   * Get complexity score
   */
  private getComplexityScore(strategy: RecoveryStrategy, complexityLevel: string): number {
    if (complexityLevel === 'high') {
      if (strategy === 'retry_enterprise_engine') return 15;
      if (strategy === 'retry_cloud_engine') return 10;
    }

    if (complexityLevel === 'low') {
      if (strategy === 'retry_offline_engine') return 10;
      if (strategy === 'retry_same_engine') return 5;
    }

    return 0;
  }

  /**
   * Update strategy performance
   */
  updateStrategyPerformance(strategy: RecoveryStrategy, success: boolean, recoveryTime: number): void {
    const current = this._strategyScores.get(strategy);
    if (current) {
      const newUseCount = current.useCount + 1;
      const newSuccessRate = (current.successRate * current.useCount + (success ? 1 : 0)) / newUseCount;
      const newAvgRecoveryTime = (current.avgRecoveryTime * current.useCount + recoveryTime) / newUseCount;

      this._strategyScores.set(strategy, {
        ...current,
        successRate: newSuccessRate,
        avgRecoveryTime: newAvgRecoveryTime,
        lastUsed: new Date(),
        useCount: newUseCount,
      });
    }
  }

  /**
   * Get strategy scores
   */
  getStrategyScores(): readonly StrategyScore[] {
    return Array.from(this._strategyScores.values());
  }
}

// ── Supporting Types ────────────────────────────────────────────

interface StrategyScore {
  readonly strategy: RecoveryStrategy;
  successRate: number;
  avgRecoveryTime: number;
  lastUsed: Date | null;
  useCount: number;
}

interface StrategyContext {
  readonly complexityLevel: string;
  readonly qualityRequired: boolean;
  readonly timeSensitive: boolean;
  readonly availableEngines: ReadonlyArray<string>;
  readonly availableWorkers: ReadonlyArray<string>;
}
