/**
 * Fallback Policy
 *
 * Defines fallback policies for selecting alternative engines and workers.
 */

import type {
  FallbackPolicyConfig,
  RecoveryStrategy,
  FailureCategory,
} from './RecoveryTypes';

// ── Fallback Policy ─────────────────────────────────────────────

export class FallbackPolicy {
  private config: FallbackPolicyConfig;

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
   * Check if should fallback
   */
  shouldFallback(category: FailureCategory, similarityScore: number | null, qualityScore: number | null): boolean {
    // Check similarity thresholds
    if (similarityScore !== null && similarityScore < this.config.similarityThresholds.fallback) {
      return true;
    }

    // Check quality thresholds
    if (qualityScore !== null && qualityScore < this.config.qualityThresholds.fallback) {
      return true;
    }

    // Check failure category
    const fallbackCategories: FailureCategory[] = ['engine_failure', 'validation_failure', 'similarity_failure', 'corrupted_output'];
    if (fallbackCategories.includes(category)) {
      return true;
    }

    return false;
  }

  /**
   * Get similarity action
   */
  getSimilarityAction(similarityScore: number): 'accept' | 'warning' | 'retry' | 'fallback' {
    if (similarityScore >= this.config.similarityThresholds.accept) {
      return 'accept';
    }
    if (similarityScore >= this.config.similarityThresholds.warning) {
      return 'warning';
    }
    if (similarityScore >= this.config.similarityThresholds.retry) {
      return 'retry';
    }
    return 'fallback';
  }

  /**
   * Get quality action
   */
  getQualityAction(qualityScore: number): 'accept' | 'warning' | 'retry' | 'fallback' {
    if (qualityScore >= this.config.qualityThresholds.accept) {
      return 'accept';
    }
    if (qualityScore >= this.config.qualityThresholds.warning) {
      return 'warning';
    }
    if (qualityScore >= this.config.qualityThresholds.retry) {
      return 'retry';
    }
    return 'fallback';
  }

  /**
   * Get enabled strategies
   */
  getEnabledStrategies(): readonly RecoveryStrategy[] {
    return this.config.enabledStrategies;
  }

  /**
   * Is strategy enabled
   */
  isStrategyEnabled(strategy: RecoveryStrategy): boolean {
    return this.config.enabledStrategies.includes(strategy);
  }

  /**
   * Get config
   */
  getConfig(): FallbackPolicyConfig {
    return { ...this.config };
  }
}
