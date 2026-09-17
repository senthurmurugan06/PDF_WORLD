/**
 * Worker Monitor
 *
 * Monitors worker performance and provides real-time metrics.
 */

import type {
  WorkerInfo,
  WorkerMetrics,
  WorkerPoolStatistics,
  WorkerPoolConfiguration,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';

// ── Worker Monitor ──────────────────────────────────────────────

export class WorkerMonitor {
  private registry: WorkerRegistry;
  private metricsHistory: Map<string, WorkerMetrics[]> = new Map();
  private monitoringInterval: ReturnType<typeof setInterval> | null = null;

  constructor(registry: WorkerRegistry, _config: WorkerPoolConfiguration) {
    this.registry = registry;
  }

  /**
   * Start monitoring
   */
  startMonitoring(intervalMs: number = 10000): void {
    if (this.monitoringInterval) return;

    this.monitoringInterval = setInterval(
      () => this.collectMetrics(),
      intervalMs,
    );
  }

  /**
   * Stop monitoring
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  /**
   * Collect metrics from all workers
   */
  async collectMetrics(): Promise<void> {
    const workers = await this.registry.getWorkers();

    for (const worker of workers) {
      const metrics = this.calculateWorkerMetrics(worker);
      this.storeMetrics(worker.workerId, metrics);
    }
  }

  /**
   * Calculate metrics for a worker
   */
  calculateWorkerMetrics(worker: WorkerInfo): WorkerMetrics {
    const history = this.metricsHistory.get(worker.workerId) ?? [];
    const lastMetrics = history[history.length - 1];

    const uptimeMs = Date.now() - worker.startedAt.getTime();
    const busyTimeMs = lastMetrics ? lastMetrics.totalBusyTimeMs : 0;
    const idleTimeMs = lastMetrics ? lastMetrics.totalIdleTimeMs : 0;

    return {
      workerId: worker.workerId,
      timestamp: new Date(),
      totalJobsProcessed: lastMetrics ? lastMetrics.totalJobsProcessed + (worker.currentJobId ? 1 : 0) : 0,
      totalJobsCompleted: lastMetrics ? lastMetrics.totalJobsCompleted : 0,
      totalJobsFailed: lastMetrics ? lastMetrics.totalJobsFailed : 0,
      averageProcessingTimeMs: lastMetrics ? lastMetrics.averageProcessingTimeMs : 0,
      averageSuccessRate: lastMetrics ? lastMetrics.averageSuccessRate : 100,
      currentQueueLength: worker.currentJobId ? 1 : 0,
      totalUptimeMs: uptimeMs,
      totalBusyTimeMs: busyTimeMs + (worker.status === 'busy' ? 10000 : 0),
      totalIdleTimeMs: idleTimeMs + (worker.status === 'idle' ? 10000 : 0),
      peakMemoryUsage: Math.max(worker.memoryUsage, lastMetrics?.peakMemoryUsage ?? 0),
      peakCpuUsage: Math.max(worker.cpuUsage, lastMetrics?.peakCpuUsage ?? 0),
    };
  }

  /**
   * Get worker metrics
   */
  getWorkerMetrics(workerId: string): WorkerMetrics | null {
    const history = this.metricsHistory.get(workerId);
    if (!history || history.length === 0) return null;
    return history[history.length - 1];
  }

  /**
   * Get worker metrics history
   */
  getWorkerMetricsHistory(workerId: string): readonly WorkerMetrics[] {
    return this.metricsHistory.get(workerId) ?? [];
  }

  /**
   * Get pool statistics
   */
  async getPoolStatistics(): Promise<WorkerPoolStatistics> {
    const workers = await this.registry.getWorkers();
    const totalWorkers = workers.length;
    const activeWorkers = workers.filter(w => w.status === 'idle' || w.status === 'busy').length;
    const idleWorkers = workers.filter(w => w.status === 'idle').length;
    const busyWorkers = workers.filter(w => w.status === 'busy').length;
    const pausedWorkers = workers.filter(w => w.status === 'paused').length;
    const unhealthyWorkers = workers.filter(w => w.status === 'unhealthy').length;
    const failedWorkers = workers.filter(w => w.status === 'failed').length;

    const totalJobsProcessed = workers.reduce((sum, w) => {
      const metrics = this.metricsHistory.get(w.workerId)?.pop();
      return sum + (metrics?.totalJobsProcessed ?? 0);
    }, 0);

    const totalJobsCompleted = workers.reduce((sum, w) => {
      const metrics = this.metricsHistory.get(w.workerId)?.pop();
      return sum + (metrics?.totalJobsCompleted ?? 0);
    }, 0);

    const totalJobsFailed = workers.reduce((sum, w) => {
      const metrics = this.metricsHistory.get(w.workerId)?.pop();
      return sum + (metrics?.totalJobsFailed ?? 0);
    }, 0);

    const averageProcessingTime = workers.reduce((sum, w) => {
      const metrics = this.metricsHistory.get(w.workerId)?.pop();
      return sum + (metrics?.averageProcessingTimeMs ?? 0);
    }, 0) / Math.max(1, totalWorkers);

    const averageSuccessRate = workers.reduce((sum, w) => {
      const metrics = this.metricsHistory.get(w.workerId)?.pop();
      return sum + (metrics?.averageSuccessRate ?? 100);
    }, 0) / Math.max(1, totalWorkers);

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
      totalJobsProcessed,
      totalJobsCompleted,
      totalJobsFailed,
      averageProcessingTimeMs: averageProcessingTime,
      averageSuccessRate,
      currentQueueLength: busyWorkers,
      overallLoad,
      overallHealth,
    };
  }

  /**
   * Get worker utilization
   */
  async getWorkerUtilization(workerId: string): Promise<{
    cpuUtilization: number;
    memoryUtilization: number;
    jobUtilization: number;
    uptime: number;
  } | null> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return null;

    const uptimeMs = Date.now() - worker.startedAt.getTime();
    return {
      cpuUtilization: worker.cpuUsage,
      memoryUtilization: worker.memoryUsage,
      jobUtilization: worker.maxConcurrentJobs > 0
        ? (worker.currentJobId ? 1 : 0) / worker.maxConcurrentJobs * 100
        : 0,
      uptime: uptimeMs,
    };
  }

  /**
   * Get top workers by performance
   */
  async getTopWorkers(count: number = 5): Promise<readonly WorkerInfo[]> {
    const workers = await this.registry.getWorkers();
    return [...workers]
      .sort((a: WorkerInfo, b: WorkerInfo) => b.healthScore - a.healthScore)
      .slice(0, count);
  }

  /**
   * Get workers by load
   */
  async getWorkersByLoad(): Promise<readonly WorkerInfo[]> {
    const workers = await this.registry.getWorkers();
    return [...workers].sort((a: WorkerInfo, b: WorkerInfo) => a.currentLoad - b.currentLoad);
  }

  /**
   * Clear metrics history
   */
  clearMetricsHistory(): void {
    this.metricsHistory.clear();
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

// ── Monitor Utilities ───────────────────────────────────────────

/**
 * Format utilization percentage
 */
export function formatUtilization(percent: number): string {
  return `${Math.round(percent)}%`;
}

/**
 * Format uptime
 */
export function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days}d ${hours % 24}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}
