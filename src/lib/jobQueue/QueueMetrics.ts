/**
 * Queue Metrics
 *
 * Collects and manages queue performance metrics.
 */

import type {
  QueueName,
  QueueMetrics,
  QueueStatistics,
} from './QueueTypes';
import { QueueRegistry } from './QueueRegistry';

// ── Queue Metrics Manager ───────────────────────────────────────

export class QueueMetricsManager {
  private registry: QueueRegistry;
  private metricsHistory: Map<QueueName, QueueMetrics[]> = new Map();
  private statisticsHistory: QueueStatistics[] = [];
  private dispatchTimestamps: Map<string, Date> = new Map();

  constructor(registry: QueueRegistry) {
    this.registry = registry;
  }

  /**
   * Record job dispatch
   */
  recordDispatch(jobId: string): void {
    this.dispatchTimestamps.set(jobId, new Date());
  }

  /**
   * Record job completion
   */
  recordCompletion(jobId: string): void {
    this.dispatchTimestamps.delete(jobId);
  }

  /**
   * Get queue metrics
   */
  async getQueueMetrics(queueName: QueueName): Promise<QueueMetrics> {
    const jobs = await this.registry.getQueueJobs(queueName);
    const length = jobs.length;

    // Calculate metrics
    let totalWaitTime = 0;
    let waitCount = 0;
    let totalProcessingTime = 0;
    let processingCount = 0;

    for (const job of jobs) {
      if (job.queuedAt && job.startedAt) {
        totalWaitTime += job.startedAt.getTime() - job.queuedAt.getTime();
        waitCount++;
      }

      if (job.startedAt) {
        const end = job.completedAt ?? new Date();
        totalProcessingTime += end.getTime() - job.startedAt.getTime();
        processingCount++;
      }
    }

    const averageWaitTimeMs = waitCount > 0 ? totalWaitTime / waitCount : 0;
    const averageProcessingTimeMs = processingCount > 0 ? totalProcessingTime / processingCount : 0;

    // Calculate rates
    const processingRate = this.calculateProcessingRate(queueName);
    const dispatchRate = this.calculateDispatchRate(queueName);
    const retryCount = jobs.filter(j => j.status === 'retrying').length;
    const failedCount = jobs.filter(j => j.status === 'failed').length;
    const failureRate = length > 0 ? (failedCount / length) * 100 : 0;

    const metrics: QueueMetrics = {
      queueName,
      timestamp: new Date(),
      length,
      processingRate,
      averageWaitTimeMs,
      averageProcessingTimeMs,
      retryCount,
      failureRate,
      dispatchRate,
      throughput: processingRate,
    };

    // Store metrics history
    this.storeMetrics(queueName, metrics);

    return metrics;
  }

  /**
   * Get overall statistics
   */
  async getStatistics(): Promise<QueueStatistics> {
    const queueNames = this.registry.getAllQueueNames();
    let totalJobs = 0;
    let queuedJobs = 0;
    let processingJobs = 0;
    let completedJobs = 0;
    let failedJobs = 0;
    let retryingJobs = 0;
    let cancelledJobs = 0;
    let deadLetterJobs = 0;
    let totalWaitTime = 0;
    let waitCount = 0;
    let totalProcessingTime = 0;
    let processingCount = 0;

    for (const queueName of queueNames) {
      const jobs = await this.registry.getQueueJobs(queueName);
      totalJobs += jobs.length;

      for (const job of jobs) {
        if (job.status === 'queued' || job.status === 'ready') queuedJobs++;
        if (job.status === 'processing') processingJobs++;
        if (job.status === 'completed') completedJobs++;
        if (job.status === 'failed') failedJobs++;
        if (job.status === 'retrying') retryingJobs++;
        if (job.status === 'cancelled') cancelledJobs++;
        if (job.status === 'dead_letter') deadLetterJobs++;

        if (job.queuedAt && job.startedAt) {
          totalWaitTime += job.startedAt.getTime() - job.queuedAt.getTime();
          waitCount++;
        }

        if (job.startedAt) {
          const end = job.completedAt ?? new Date();
          totalProcessingTime += end.getTime() - job.startedAt.getTime();
          processingCount++;
        }
      }
    }

    const averageWaitTimeMs = waitCount > 0 ? totalWaitTime / waitCount : 0;
    const averageProcessingTimeMs = processingCount > 0 ? totalProcessingTime / processingCount : 0;

    const statistics: QueueStatistics = {
      totalJobs,
      queuedJobs,
      processingJobs,
      completedJobs,
      failedJobs,
      retryingJobs,
      cancelledJobs,
      deadLetterJobs,
      averageWaitTimeMs,
      averageProcessingTimeMs,
      throughput: this.calculateOverallThroughput(),
      utilization: totalJobs > 0 ? (processingJobs / totalJobs) * 100 : 0,
    };

    this.statisticsHistory.push(statistics);
    if (this.statisticsHistory.length > 1000) {
      this.statisticsHistory.shift();
    }

    return statistics;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(queueName: QueueName, limit: number = 100): readonly QueueMetrics[] {
    const history = this.metricsHistory.get(queueName) ?? [];
    return history.slice(-limit);
  }

  /**
   * Get statistics history
   */
  getStatisticsHistory(limit: number = 100): readonly QueueStatistics[] {
    return this.statisticsHistory.slice(-limit);
  }

  /**
   * Get performance summary
   */
  async getPerformanceSummary(): Promise<{
    totalThroughput: number;
    averageWaitTime: number;
    averageProcessingTime: number;
    successRate: number;
    retryRate: number;
    failureRate: number;
  }> {
    const stats = await this.getStatistics();
    const totalProcessed = stats.completedJobs + stats.failedJobs;
    const successRate = totalProcessed > 0 ? (stats.completedJobs / totalProcessed) * 100 : 100;
    const retryRate = stats.totalJobs > 0 ? (stats.retryingJobs / stats.totalJobs) * 100 : 0;
    const failureRate = totalProcessed > 0 ? (stats.failedJobs / totalProcessed) * 100 : 0;

    return {
      totalThroughput: stats.throughput,
      averageWaitTime: stats.averageWaitTimeMs,
      averageProcessingTime: stats.averageProcessingTimeMs,
      successRate,
      retryRate,
      failureRate,
    };
  }

  private calculateProcessingRate(queueName: QueueName): number {
    const history = this.metricsHistory.get(queueName) ?? [];
    if (history.length < 2) return 0;

    const recent = history.slice(-10);
    const timeSpan = recent[recent.length - 1].timestamp.getTime() - recent[0].timestamp.getTime();
    const jobsProcessed = recent.reduce((sum, m) => sum + m.throughput, 0);

    return timeSpan > 0 ? (jobsProcessed / timeSpan) * 1000 : 0; // jobs per second
  }

  private calculateDispatchRate(queueName: QueueName): number {
    // Simplified: use processing rate as proxy
    return this.calculateProcessingRate(queueName);
  }

  private calculateOverallThroughput(): number {
    if (this.statisticsHistory.length < 2) return 0;

    const recent = this.statisticsHistory.slice(-10);
    return recent.reduce((sum, s) => sum + s.throughput, 0) / recent.length;
  }

  private storeMetrics(queueName: QueueName, metrics: QueueMetrics): void {
    const history = this.metricsHistory.get(queueName) ?? [];
    history.push(metrics);

    if (history.length > 1000) {
      history.shift();
    }

    this.metricsHistory.set(queueName, history);
  }
}

// ── Metrics Utilities ───────────────────────────────────────────

/**
 * Create metrics manager
 */
export function createMetricsManager(registry: QueueRegistry): QueueMetricsManager {
  return new QueueMetricsManager(registry);
}

/**
 * Format metrics for display
 */
export function formatMetrics(metrics: QueueMetrics): string {
  return [
    `Queue: ${metrics.queueName}`,
    `Length: ${metrics.length}`,
    `Processing Rate: ${metrics.processingRate.toFixed(2)} jobs/s`,
    `Average Wait Time: ${(metrics.averageWaitTimeMs / 1000).toFixed(1)}s`,
    `Average Processing Time: ${(metrics.averageProcessingTimeMs / 1000).toFixed(1)}s`,
    `Retry Count: ${metrics.retryCount}`,
    `Failure Rate: ${metrics.failureRate.toFixed(1)}%`,
  ].join('\n');
}

/**
 * Format statistics for display
 */
export function formatStatistics(stats: QueueStatistics): string {
  return [
    `Total Jobs: ${stats.totalJobs}`,
    `Queued: ${stats.queuedJobs}`,
    `Processing: ${stats.processingJobs}`,
    `Completed: ${stats.completedJobs}`,
    `Failed: ${stats.failedJobs}`,
    `Retrying: ${stats.retryingJobs}`,
    `Cancelled: ${stats.cancelledJobs}`,
    `Dead Letter: ${stats.deadLetterJobs}`,
    `Average Wait Time: ${(stats.averageWaitTimeMs / 1000).toFixed(1)}s`,
    `Average Processing Time: ${(stats.averageProcessingTimeMs / 1000).toFixed(1)}s`,
    `Throughput: ${stats.throughput.toFixed(2)} jobs/s`,
    `Utilization: ${stats.utilization.toFixed(1)}%`,
  ].join('\n');
}
