/**
 * Worker Metrics
 *
 * Collects and manages worker performance metrics.
 */

import type {
  WorkerInfo,
  WorkerMetrics,
  WorkerPoolStatistics,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';

// ── Worker Metrics Manager ──────────────────────────────────────

export class WorkerMetricsManager {
  private registry: WorkerRegistry;
  private metricsHistory: Map<string, WorkerMetrics[]> = new Map();
  private poolMetricsHistory: WorkerPoolStatistics[] = [];

  constructor(registry: WorkerRegistry) {
    this.registry = registry;
  }

  /**
   * Record worker metrics
   */
  async recordMetrics(workerId: string): Promise<WorkerMetrics | null> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return null;

    const metrics = this.calculateMetrics(worker);
    this.storeMetrics(workerId, metrics);

    return metrics;
  }

  /**
   * Calculate metrics for worker
   */
  calculateMetrics(worker: WorkerInfo): WorkerMetrics {
    const history = this.metricsHistory.get(worker.workerId) ?? [];
    const lastMetrics = history[history.length - 1];

    const uptimeMs = Date.now() - worker.startedAt.getTime();
    const busyTimeMs = lastMetrics ? lastMetrics.totalBusyTimeMs : 0;
    const idleTimeMs = lastMetrics ? lastMetrics.totalIdleTimeMs : 0;

    return {
      workerId: worker.workerId,
      timestamp: new Date(),
      totalJobsProcessed: lastMetrics ? lastMetrics.totalJobsProcessed : 0,
      totalJobsCompleted: lastMetrics ? lastMetrics.totalJobsCompleted : 0,
      totalJobsFailed: lastMetrics ? lastMetrics.totalJobsFailed : 0,
      averageProcessingTimeMs: lastMetrics ? lastMetrics.averageProcessingTimeMs : 0,
      averageSuccessRate: lastMetrics ? lastMetrics.averageSuccessRate : 100,
      currentQueueLength: worker.currentJobId ? 1 : 0,
      totalUptimeMs: uptimeMs,
      totalBusyTimeMs: busyTimeMs,
      totalIdleTimeMs: idleTimeMs,
      peakMemoryUsage: Math.max(worker.memoryUsage, lastMetrics?.peakMemoryUsage ?? 0),
      peakCpuUsage: Math.max(worker.cpuUsage, lastMetrics?.peakCpuUsage ?? 0),
    };
  }

  /**
   * Get worker metrics
   */
  getMetrics(workerId: string): WorkerMetrics | null {
    const history = this.metricsHistory.get(workerId);
    if (!history || history.length === 0) return null;
    return history[history.length - 1];
  }

  /**
   * Get worker metrics history
   */
  getMetricsHistory(workerId: string, limit: number = 100): readonly WorkerMetrics[] {
    const history = this.metricsHistory.get(workerId) ?? [];
    return history.slice(-limit);
  }

  /**
   * Record pool metrics
   */
  async recordPoolMetrics(): Promise<WorkerPoolStatistics> {
    const workers = await this.registry.getWorkers();
    const stats = this.calculatePoolStatistics(workers);
    this.poolMetricsHistory.push(stats);

    // Keep only last 1000 entries
    if (this.poolMetricsHistory.length > 1000) {
      this.poolMetricsHistory.shift();
    }

    return stats;
  }

  /**
   * Calculate pool statistics
   */
  calculatePoolStatistics(workers: readonly WorkerInfo[]): WorkerPoolStatistics {
    const totalWorkers = workers.length;
    const activeWorkers = workers.filter(w => w.status === 'idle' || w.status === 'busy').length;
    const idleWorkers = workers.filter(w => w.status === 'idle').length;
    const busyWorkers = workers.filter(w => w.status === 'busy').length;
    const pausedWorkers = workers.filter(w => w.status === 'paused').length;
    const unhealthyWorkers = workers.filter(w => w.status === 'unhealthy').length;
    const failedWorkers = workers.filter(w => w.status === 'failed').length;

    const overallLoad = totalWorkers > 0
      ? workers.reduce((sum, w) => sum + w.currentLoad, 0) / totalWorkers
      : 0;

    const overallHealth = totalWorkers > 0
      ? workers.reduce((sum, w) => sum + w.healthScore, 0) / totalWorkers
      : 100;

    return {
      totalWorkers,
      activeWorkers,
      idleWorkers,
      busyWorkers,
      pausedWorkers,
      unhealthyWorkers,
      failedWorkers,
      totalJobsProcessed: 0,
      totalJobsCompleted: 0,
      totalJobsFailed: 0,
      averageProcessingTimeMs: 0,
      averageSuccessRate: 100,
      currentQueueLength: busyWorkers,
      overallLoad,
      overallHealth,
    };
  }

  /**
   * Get pool metrics history
   */
  getPoolMetricsHistory(limit: number = 100): readonly WorkerPoolStatistics[] {
    return this.poolMetricsHistory.slice(-limit);
  }

  /**
   * Get worker performance score
   */
  getPerformanceScore(workerId: string): number {
    const metrics = this.getMetrics(workerId);
    if (!metrics) return 0;

    let score = 100;

    // Penalize for failures
    if (metrics.totalJobsProcessed > 0) {
      const failureRate = metrics.totalJobsFailed / metrics.totalJobsProcessed;
      score -= failureRate * 50;
    }

    // Penalize for high processing time
    if (metrics.averageProcessingTimeMs > 60000) {
      score -= 20;
    } else if (metrics.averageProcessingTimeMs > 30000) {
      score -= 10;
    }

    // Penalize for high resource usage
    score -= (metrics.peakCpuUsage / 100) * 15;
    score -= (metrics.peakMemoryUsage / 100) * 15;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Get top performing workers
   */
  async getTopPerformers(count: number = 5): Promise<readonly { workerId: string; score: number }[]> {
    const workers = await this.registry.getWorkers();
    const scores = workers.map(w => ({
      workerId: w.workerId,
      score: this.getPerformanceScore(w.workerId),
    }));

    return scores
      .sort((a, b) => b.score - a.score)
      .slice(0, count);
  }

  /**
   * Get worker utilization rate
   */
  getUtilizationRate(workerId: string): number {
    const metrics = this.getMetrics(workerId);
    if (!metrics) return 0;

    const totalTime = metrics.totalBusyTimeMs + metrics.totalIdleTimeMs;
    if (totalTime === 0) return 0;

    return (metrics.totalBusyTimeMs / totalTime) * 100;
  }

  /**
   * Get average metrics across all workers
   */
  async getAverageMetrics(): Promise<{
    averageProcessingTime: number;
    averageSuccessRate: number;
    averageUtilization: number;
    averageHealthScore: number;
  }> {
    const workers = await this.registry.getWorkers();
    if (workers.length === 0) {
      return {
        averageProcessingTime: 0,
        averageSuccessRate: 100,
        averageUtilization: 0,
        averageHealthScore: 100,
      };
    }

    let totalProcessingTime = 0;
    let totalSuccessRate = 0;
    let totalUtilization = 0;
    let totalHealthScore = 0;

    for (const worker of workers) {
      const metrics = this.getMetrics(worker.workerId);
      totalProcessingTime += metrics?.averageProcessingTimeMs ?? 0;
      totalSuccessRate += metrics?.averageSuccessRate ?? 100;
      totalUtilization += this.getUtilizationRate(worker.workerId);
      totalHealthScore += worker.healthScore;
    }

    const count = workers.length;
    return {
      averageProcessingTime: totalProcessingTime / count,
      averageSuccessRate: totalSuccessRate / count,
      averageUtilization: totalUtilization / count,
      averageHealthScore: totalHealthScore / count,
    };
  }

  /**
   * Clear metrics
   */
  clearMetrics(): void {
    this.metricsHistory.clear();
    this.poolMetricsHistory = [];
  }

  private storeMetrics(workerId: string, metrics: WorkerMetrics): void {
    const history = this.metricsHistory.get(workerId) ?? [];
    history.push(metrics);

    // Keep only last 1000 metrics
    if (history.length > 1000) {
      history.shift();
    }

    this.metricsHistory.set(workerId, history);
  }
}

// ── Metrics Utilities ───────────────────────────────────────────

/**
 * Format metrics for display
 */
export function formatMetrics(metrics: WorkerMetrics): string {
  return [
    `Worker: ${metrics.workerId}`,
    `Jobs: ${metrics.totalJobsProcessed} processed, ${metrics.totalJobsCompleted} completed, ${metrics.totalJobsFailed} failed`,
    `Success Rate: ${metrics.averageSuccessRate.toFixed(1)}%`,
    `Processing Time: ${metrics.averageProcessingTimeMs.toFixed(0)}ms`,
    `Uptime: ${formatDuration(metrics.totalUptimeMs)}`,
    `Peak CPU: ${metrics.peakCpuUsage.toFixed(1)}%`,
    `Peak Memory: ${metrics.peakMemoryUsage.toFixed(1)}%`,
  ].join('\n');
}

/**
 * Format duration
 */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}
