/**
 * Recovery Metrics
 *
 * Tracks recovery metrics including success rates and performance.
 */

import type {
  RecoveryMetrics as RecoveryMetricsType,
  RecoveryHistoryEntry,
  FailureCategory,
} from './RecoveryTypes';

// ── Recovery Metrics Manager ────────────────────────────────────

export class RecoveryMetricsManager {
  private metricsHistory: RecoveryMetricsType[] = [];
  private recoveryHistory: RecoveryHistoryEntry[] = [];
  private failureCategories: Map<FailureCategory, number> = new Map();
  private engineRecoveries: Map<string, { attempts: number; successful: number }> = new Map();
  private workerRecoveries: Map<string, { attempts: number; successful: number }> = new Map();

  /**
   * Record recovery
   */
  recordRecovery(entry: RecoveryHistoryEntry): void {
    this.recoveryHistory.push(entry);

    // Track failure categories
    const categoryCount = this.failureCategories.get(entry.failureCategory) ?? 0;
    this.failureCategories.set(entry.failureCategory, categoryCount + 1);

    // Track engine recoveries
    const engineData = this.engineRecoveries.get(entry.finalEngine) ?? { attempts: 0, successful: 0 };
    this.engineRecoveries.set(entry.finalEngine, {
      attempts: engineData.attempts + 1,
      successful: engineData.successful + (entry.success ? 1 : 0),
    });

    // Track worker recoveries
    if (entry.finalWorker) {
      const workerData = this.workerRecoveries.get(entry.finalWorker) ?? { attempts: 0, successful: 0 };
      this.workerRecoveries.set(entry.finalWorker, {
        attempts: workerData.attempts + 1,
        successful: workerData.successful + (entry.success ? 1 : 0),
      });
    }

    // Keep only last 10000 entries
    if (this.recoveryHistory.length > 10000) {
      this.recoveryHistory.shift();
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): RecoveryMetricsType {
    const results = this.recoveryHistory;
    const totalRecoveries = results.length;
    const successfulRecoveries = results.filter(r => r.success).length;
    const failedRecoveries = totalRecoveries - successfulRecoveries;

    const retrySuccessRate = totalRecoveries > 0
      ? (results.filter(r => r.strategy.startsWith('retry_') && r.success).length /
         results.filter(r => r.strategy.startsWith('retry_')).length) * 100
      : 0;

    const fallbackSuccessRate = totalRecoveries > 0
      ? (results.filter(r => r.strategy.includes('different') && r.success).length /
         results.filter(r => r.strategy.includes('different')).length) * 100
      : 0;

    const averageRecoveryTime = totalRecoveries > 0
      ? results.reduce((sum, r) => sum + r.duration, 0) / totalRecoveries
      : 0;

    const recoveryFrequency = this.calculateRecoveryFrequency();

    const failureCategories = this.getFailureCategoryMetrics();
    const engineRecoveryPerformance = this.getEngineRecoveryPerformance();
    const workerRecoveryPerformance = this.getWorkerRecoveryPerformance();

    const metrics: RecoveryMetricsType = {
      timestamp: new Date(),
      totalRecoveries,
      successfulRecoveries,
      failedRecoveries,
      retrySuccessRate,
      fallbackSuccessRate,
      averageRecoveryTime,
      recoveryFrequency,
      failureCategories,
      engineRecoveryPerformance,
      workerRecoveryPerformance,
    };

    this.metricsHistory.push(metrics);
    if (this.metricsHistory.length > 1000) {
      this.metricsHistory.shift();
    }

    return metrics;
  }

  /**
   * Calculate recovery frequency
   */
  private calculateRecoveryFrequency(): number {
    if (this.recoveryHistory.length < 2) return 0;

    const first = this.recoveryHistory[0];
    const last = this.recoveryHistory[this.recoveryHistory.length - 1];
    const timeSpan = last.timestamp.getTime() - first.timestamp.getTime();
    const hours = timeSpan / (1000 * 60 * 60);

    return hours > 0 ? this.recoveryHistory.length / hours : 0;
  }

  /**
   * Get failure category metrics
   */
  private getFailureCategoryMetrics(): ReadonlyArray<{ category: FailureCategory; count: number; percentage: number; averageRecoveryTime: number }> {
    const total = this.recoveryHistory.length;

    return Array.from(this.failureCategories.entries()).map(([category, count]) => {
      const categoryEntries = this.recoveryHistory.filter(r => r.failureCategory === category);
      const avgTime = categoryEntries.length > 0
        ? categoryEntries.reduce((sum, r) => sum + r.duration, 0) / categoryEntries.length
        : 0;

      return {
        category,
        count,
        percentage: total > 0 ? (count / total) * 100 : 0,
        averageRecoveryTime: avgTime,
      };
    });
  }

  /**
   * Get engine recovery performance
   */
  private getEngineRecoveryPerformance(): ReadonlyArray<{ engine: string; recoveryAttempts: number; successfulRecoveries: number; successRate: number }> {
    return Array.from(this.engineRecoveries.entries()).map(([engine, data]) => ({
      engine,
      recoveryAttempts: data.attempts,
      successfulRecoveries: data.successful,
      successRate: data.attempts > 0 ? (data.successful / data.attempts) * 100 : 0,
    }));
  }

  /**
   * Get worker recovery performance
   */
  private getWorkerRecoveryPerformance(): ReadonlyArray<{ worker: string; recoveryAttempts: number; successfulRecoveries: number; successRate: number }> {
    return Array.from(this.workerRecoveries.entries()).map(([worker, data]) => ({
      worker,
      recoveryAttempts: data.attempts,
      successfulRecoveries: data.successful,
      successRate: data.attempts > 0 ? (data.successful / data.attempts) * 100 : 0,
    }));
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit: number = 100): readonly RecoveryMetricsType[] {
    return this.metricsHistory.slice(-limit);
  }

  /**
   * Get recovery history
   */
  getRecoveryHistory(limit: number = 100): readonly RecoveryHistoryEntry[] {
    return this.recoveryHistory.slice(-limit);
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.recoveryHistory = [];
    this.failureCategories.clear();
    this.engineRecoveries.clear();
    this.workerRecoveries.clear();
  }

  /**
   * Format metrics
   */
  formatMetrics(metrics: RecoveryMetricsType): string {
    return [
      `Recovery Metrics (${metrics.timestamp.toISOString()})`,
      `Total Recoveries: ${metrics.totalRecoveries}`,
      `Successful: ${metrics.successfulRecoveries}`,
      `Failed: ${metrics.failedRecoveries}`,
      `Retry Success Rate: ${metrics.retrySuccessRate.toFixed(1)}%`,
      `Fallback Success Rate: ${metrics.fallbackSuccessRate.toFixed(1)}%`,
      `Average Recovery Time: ${(metrics.averageRecoveryTime / 1000).toFixed(2)}s`,
      `Recovery Frequency: ${metrics.recoveryFrequency.toFixed(2)} per hour`,
    ].join('\n');
  }
}
