/**
 * Recovery History
 *
 * Maintains history of recovery attempts and outcomes.
 */

import type {
  RecoveryHistoryEntry,
  FailureCategory,
  RecoveryStrategy,
} from './RecoveryTypes';

// ── Recovery History ────────────────────────────────────────────

export class RecoveryHistory {
  private entries: RecoveryHistoryEntry[] = [];
  private maxEntries: number;

  constructor(config?: { maxEntries?: number }) {
    this.maxEntries = config?.maxEntries ?? 10000;
  }

  /**
   * Add entry
   */
  addEntry(entry: RecoveryHistoryEntry): void {
    this.entries.push(entry);

    // Keep only last N entries
    if (this.entries.length > this.maxEntries) {
      this.entries.shift();
    }
  }

  /**
   * Get history
   */
  getHistory(limit?: number): readonly RecoveryHistoryEntry[] {
    if (limit) {
      return this.entries.slice(-limit);
    }
    return [...this.entries];
  }

  /**
   * Get history by job
   */
  getHistoryByJob(jobId: string): readonly RecoveryHistoryEntry[] {
    return this.entries.filter(e => e.jobId === jobId);
  }

  /**
   * Get history by category
   */
  getHistoryByCategory(category: FailureCategory): readonly RecoveryHistoryEntry[] {
    return this.entries.filter(e => e.failureCategory === category);
  }

  /**
   * Get history by strategy
   */
  getHistoryByStrategy(strategy: RecoveryStrategy): readonly RecoveryHistoryEntry[] {
    return this.entries.filter(e => e.strategy === strategy);
  }

  /**
   * Get successful recoveries
   */
  getSuccessfulRecoveries(): readonly RecoveryHistoryEntry[] {
    return this.entries.filter(e => e.success);
  }

  /**
   * Get failed recoveries
   */
  getFailedRecoveries(): readonly RecoveryHistoryEntry[] {
    return this.entries.filter(e => !e.success);
  }

  /**
   * Get statistics
   */
  getStatistics(): RecoveryStatistics {
    const total = this.entries.length;
    const successful = this.entries.filter(e => e.success).length;
    const failed = total - successful;

    const avgRetryCount = total > 0
      ? this.entries.reduce((sum, e) => sum + e.retryCount, 0) / total
      : 0;

    const avgDuration = total > 0
      ? this.entries.reduce((sum, e) => sum + e.duration, 0) / total
      : 0;

    const categoryBreakdown = this.getCategoryBreakdown();
    const strategyBreakdown = this.getStrategyBreakdown();
    const engineBreakdown = this.getEngineBreakdown();

    return {
      total,
      successful,
      failed,
      successRate: total > 0 ? (successful / total) * 100 : 0,
      avgRetryCount,
      avgDuration,
      categoryBreakdown,
      strategyBreakdown,
      engineBreakdown,
    };
  }

  /**
   * Get category breakdown
   */
  private getCategoryBreakdown(): ReadonlyArray<CategoryBreakdown> {
    const breakdown = new Map<FailureCategory, number>();

    for (const entry of this.entries) {
      breakdown.set(entry.failureCategory, (breakdown.get(entry.failureCategory) ?? 0) + 1);
    }

    return Array.from(breakdown.entries()).map(([category, count]) => ({
      category,
      count,
      percentage: this.entries.length > 0 ? (count / this.entries.length) * 100 : 0,
    }));
  }

  /**
   * Get strategy breakdown
   */
  private getStrategyBreakdown(): ReadonlyArray<StrategyBreakdown> {
    const breakdown = new Map<RecoveryStrategy, { count: number; successful: number }>();

    for (const entry of this.entries) {
      const current = breakdown.get(entry.strategy) ?? { count: 0, successful: 0 };
      breakdown.set(entry.strategy, {
        count: current.count + 1,
        successful: current.successful + (entry.success ? 1 : 0),
      });
    }

    return Array.from(breakdown.entries()).map(([strategy, data]) => ({
      strategy,
      count: data.count,
      successful: data.successful,
      successRate: data.count > 0 ? (data.successful / data.count) * 100 : 0,
    }));
  }

  /**
   * Get engine breakdown
   */
  private getEngineBreakdown(): ReadonlyArray<EngineBreakdown> {
    const breakdown = new Map<string, { count: number; successful: number }>();

    for (const entry of this.entries) {
      const engine = entry.finalEngine;
      const current = breakdown.get(engine) ?? { count: 0, successful: 0 };
      breakdown.set(engine, {
        count: current.count + 1,
        successful: current.successful + (entry.success ? 1 : 0),
      });
    }

    return Array.from(breakdown.entries()).map(([engine, data]) => ({
      engine,
      count: data.count,
      successful: data.successful,
      successRate: data.count > 0 ? (data.successful / data.count) * 100 : 0,
    }));
  }

  /**
   * Clear history
   */
  clearHistory(): void {
    this.entries = [];
  }

  /**
   * Get entry count
   */
  getEntryCount(): number {
    return this.entries.length;
  }
}

// ── Supporting Types ────────────────────────────────────────────

interface RecoveryStatistics {
  readonly total: number;
  readonly successful: number;
  readonly failed: number;
  readonly successRate: number;
  readonly avgRetryCount: number;
  readonly avgDuration: number;
  readonly categoryBreakdown: ReadonlyArray<CategoryBreakdown>;
  readonly strategyBreakdown: ReadonlyArray<StrategyBreakdown>;
  readonly engineBreakdown: ReadonlyArray<EngineBreakdown>;
}

interface CategoryBreakdown {
  readonly category: FailureCategory;
  readonly count: number;
  readonly percentage: number;
}

interface StrategyBreakdown {
  readonly strategy: RecoveryStrategy;
  readonly count: number;
  readonly successful: number;
  readonly successRate: number;
}

interface EngineBreakdown {
  readonly engine: string;
  readonly count: number;
  readonly successful: number;
  readonly successRate: number;
}
