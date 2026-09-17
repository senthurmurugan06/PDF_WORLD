/**
 * Execution Metrics
 *
 * Tracks execution metrics including timing, success rates, and utilization.
 */

import type { ExecutionMetrics as ExecutionMetricsType, ExecutionState } from './ExecutionTypes';

// ── Execution Metrics Manager ───────────────────────────────────

export class ExecutionMetricsManager {
  private metricsHistory: ExecutionMetricsType[] = [];
  private executionTimes: Map<string, number> = new Map();
  private queueTimes: Map<string, number> = new Map();
  private stateCounts: Map<ExecutionState, number> = new Map();

  constructor() {
    // Initialize state counts
    const states: ExecutionState[] = [
      'created', 'waiting', 'allocating_worker', 'preparing', 'executing',
      'uploading_output', 'validating', 'completed', 'failed', 'retrying',
      'paused', 'cancelled', 'timeout',
    ];
    for (const state of states) {
      this.stateCounts.set(state, 0);
    }
  }

  /**
   * Record execution start
   */
  recordExecutionStart(executionId: string): void {
    this.executionTimes.set(executionId, Date.now());
  }

  /**
   * Record queue time
   */
  recordQueueTime(executionId: string, queueTimeMs: number): void {
    this.queueTimes.set(executionId, queueTimeMs);
  }

  /**
   * Record execution end
   */
  recordExecutionEnd(executionId: string): number {
    const startTime = this.executionTimes.get(executionId);
    if (!startTime) return 0;

    const duration = Date.now() - startTime;
    this.executionTimes.delete(executionId);
    return duration;
  }

  /**
   * Record state change
   */
  recordStateChange(state: ExecutionState): void {
    const current = this.stateCounts.get(state) ?? 0;
    this.stateCounts.set(state, current + 1);
  }

  /**
   * Get current metrics
   */
  getMetrics(): ExecutionMetricsType {
    const totalExecutions = this.stateCounts.get('completed') ?? 0;
    const activeExecutions = this.getActiveExecutionCount();
    const completedExecutions = this.stateCounts.get('completed') ?? 0;
    const failedExecutions = this.stateCounts.get('failed') ?? 0;
    const cancelledExecutions = this.stateCounts.get('cancelled') ?? 0;
    const retryingExecutions = this.stateCounts.get('retrying') ?? 0;
    const pausedExecutions = this.stateCounts.get('paused') ?? 0;

    const totalProcessed = completedExecutions + failedExecutions;
    const averageExecutionTime = this.calculateAverageExecutionTime();
    const averageQueueTime = this.calculateAverageQueueTime();
    const workerUtilization = this.calculateWorkerUtilization();
    const retryRate = totalProcessed > 0 ? (retryingExecutions / totalProcessed) * 100 : 0;
    const failureRate = totalProcessed > 0 ? (failedExecutions / totalProcessed) * 100 : 0;
    const cancellationRate = totalProcessed > 0 ? (cancelledExecutions / totalProcessed) * 100 : 0;
    const successRate = totalProcessed > 0 ? (completedExecutions / totalProcessed) * 100 : 0;

    const metrics: ExecutionMetricsType = {
      timestamp: new Date(),
      totalExecutions,
      activeExecutions,
      completedExecutions,
      failedExecutions,
      cancelledExecutions,
      retryingExecutions,
      pausedExecutions,
      averageExecutionTime,
      averageQueueTime,
      workerUtilization,
      retryRate,
      failureRate,
      cancellationRate,
      successRate,
    };

    this.metricsHistory.push(metrics);
    if (this.metricsHistory.length > 1000) {
      this.metricsHistory.shift();
    }

    return metrics;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit: number = 100): readonly ExecutionMetricsType[] {
    return this.metricsHistory.slice(-limit);
  }

  /**
   * Get active execution count
   */
  private getActiveExecutionCount(): number {
    return (
      (this.stateCounts.get('created') ?? 0) +
      (this.stateCounts.get('waiting') ?? 0) +
      (this.stateCounts.get('allocating_worker') ?? 0) +
      (this.stateCounts.get('preparing') ?? 0) +
      (this.stateCounts.get('executing') ?? 0) +
      (this.stateCounts.get('uploading_output') ?? 0) +
      (this.stateCounts.get('validating') ?? 0) +
      (this.stateCounts.get('retrying') ?? 0) +
      (this.stateCounts.get('paused') ?? 0)
    );
  }

  /**
   * Calculate average execution time
   */
  private calculateAverageExecutionTime(): number {
    if (this.executionTimes.size === 0) return 0;
    let total = 0;
    const now = Date.now();
    for (const startTime of this.executionTimes.values()) {
      total += now - startTime;
    }
    return total / this.executionTimes.size;
  }

  /**
   * Calculate average queue time
   */
  private calculateAverageQueueTime(): number {
    if (this.queueTimes.size === 0) return 0;
    let total = 0;
    for (const time of this.queueTimes.values()) {
      total += time;
    }
    return total / this.queueTimes.size;
  }

  /**
   * Calculate worker utilization
   */
  private calculateWorkerUtilization(): number {
    const active = this.getActiveExecutionCount();
    const maxConcurrent = 10; // Assume 10 max concurrent
    return Math.min(100, (active / maxConcurrent) * 100);
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.executionTimes.clear();
    this.queueTimes.clear();
    for (const state of this.stateCounts.keys()) {
      this.stateCounts.set(state, 0);
    }
  }

  /**
   * Format metrics
   */
  formatMetrics(metrics: ExecutionMetricsType): string {
    return [
      `Execution Metrics (${metrics.timestamp.toISOString()})`,
      `Total Executions: ${metrics.totalExecutions}`,
      `Active Executions: ${metrics.activeExecutions}`,
      `Completed: ${metrics.completedExecutions}`,
      `Failed: ${metrics.failedExecutions}`,
      `Cancelled: ${metrics.cancelledExecutions}`,
      `Retrying: ${metrics.retryingExecutions}`,
      `Paused: ${metrics.pausedExecutions}`,
      `Average Execution Time: ${(metrics.averageExecutionTime / 1000).toFixed(1)}s`,
      `Average Queue Time: ${(metrics.averageQueueTime / 1000).toFixed(1)}s`,
      `Worker Utilization: ${metrics.workerUtilization.toFixed(1)}%`,
      `Success Rate: ${metrics.successRate.toFixed(1)}%`,
      `Failure Rate: ${metrics.failureRate.toFixed(1)}%`,
      `Retry Rate: ${metrics.retryRate.toFixed(1)}%`,
      `Cancellation Rate: ${metrics.cancellationRate.toFixed(1)}%`,
    ].join('\n');
  }
}
