/**
 * Worker Health Manager
 *
 * Monitors and manages worker health status.
 */

import type {
  WorkerInfo,
  WorkerHealth,
  HealthIssue,
  WorkerPoolConfiguration,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';

// ── Health Manager ──────────────────────────────────────────────

export class WorkerHealthManager {
  private registry: WorkerRegistry;
  private config: WorkerPoolConfiguration;
  private healthHistory: Map<string, WorkerHealth[]> = new Map();
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;

  constructor(registry: WorkerRegistry, config: WorkerPoolConfiguration) {
    this.registry = registry;
    this.config = config;
  }

  /**
   * Start health monitoring
   */
  startHealthMonitoring(): void {
    if (this.healthCheckInterval) return;

    this.healthCheckInterval = setInterval(
      () => this.performHealthChecks(),
      this.config.healthCheckIntervalMs,
    );
  }

  /**
   * Stop health monitoring
   */
  stopHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  /**
   * Perform health checks on all workers
   */
  async performHealthChecks(): Promise<void> {
    const workers = await this.registry.getWorkers();

    for (const worker of workers) {
      const health = await this.checkWorkerHealth(worker);
      await this.updateWorkerHealth(worker.workerId, health);
    }
  }

  /**
   * Check health of a specific worker
   */
  async checkWorkerHealth(worker: WorkerInfo): Promise<WorkerHealth> {
    const issues: HealthIssue[] = [];
    let score = 100;

    // Check heartbeat
    const heartbeatAge = Date.now() - worker.lastHeartbeat.getTime();
    if (heartbeatAge > this.config.heartbeatTimeoutMs) {
      issues.push({
        code: 'HEARTBEAT_MISSING',
        message: `Heartbeat missing for ${heartbeatAge}ms`,
        severity: 'high',
        detectedAt: new Date(),
        resolvedAt: null,
      });
      score -= 30;
    }

    // Check CPU usage
    if (worker.cpuUsage > 90) {
      issues.push({
        code: 'HIGH_CPU',
        message: `CPU usage at ${worker.cpuUsage}%`,
        severity: 'medium',
        detectedAt: new Date(),
        resolvedAt: null,
      });
      score -= 15;
    }

    // Check memory usage
    if (worker.memoryUsage > 90) {
      issues.push({
        code: 'HIGH_MEMORY',
        message: `Memory usage at ${worker.memoryUsage}%`,
        severity: 'medium',
        detectedAt: new Date(),
        resolvedAt: null,
      });
      score -= 15;
    }

    // Check load
    if (worker.currentLoad > 95) {
      issues.push({
        code: 'HIGH_LOAD',
        message: `Current load at ${worker.currentLoad}%`,
        severity: 'low',
        detectedAt: new Date(),
        resolvedAt: null,
      });
      score -= 10;
    }

    // Determine status
    let status: WorkerHealth['status'];
    if (score >= 80) {
      status = 'healthy';
    } else if (score >= 60) {
      status = 'degraded';
    } else if (score >= 40) {
      status = 'unhealthy';
    } else {
      status = 'critical';
    }

    const now = new Date();
    const health: WorkerHealth = {
      workerId: worker.workerId,
      timestamp: now,
      score: Math.max(0, score),
      status,
      issues,
      lastCheck: now,
      nextCheck: new Date(now.getTime() + this.config.healthCheckIntervalMs),
    };

    return health;
  }

  /**
   * Update worker health
   */
  async updateWorkerHealth(workerId: string, health: WorkerHealth): Promise<void> {
    // Store health history
    const history = this.healthHistory.get(workerId) ?? [];
    history.push(health);
    if (history.length > 100) {
      history.shift();
    }
    this.healthHistory.set(workerId, history);

    // Update worker health score
    await this.registry.update(workerId, { healthScore: health.score });

    // Update worker state based on health
    if (health.status === 'critical') {
      await this.registry.updateState(workerId, 'unhealthy');
    } else if (health.status === 'unhealthy' && health.score < 30) {
      await this.registry.updateState(workerId, 'failed');
    }
  }

  /**
   * Get worker health
   */
  async getWorkerHealth(workerId: string): Promise<WorkerHealth | null> {
    const history = this.healthHistory.get(workerId);
    if (!history || history.length === 0) return null;

    return history[history.length - 1];
  }

  /**
   * Get worker health history
   */
  getWorkerHealthHistory(workerId: string): readonly WorkerHealth[] {
    return this.healthHistory.get(workerId) ?? [];
  }

  /**
   * Get average health score
   */
  async getAverageHealthScore(): Promise<number> {
    const workers = await this.registry.getWorkers();
    if (workers.length === 0) return 100;

    const totalScore = workers.reduce((sum, w) => sum + w.healthScore, 0);
    return totalScore / workers.length;
  }

  /**
   * Get unhealthy workers
   */
  async getUnhealthyWorkers(): Promise<readonly WorkerInfo[]> {
    const workers = await this.registry.getWorkers();
    return workers.filter(w => w.healthScore < 50);
  }

  /**
   * Get critical workers
   */
  async getCriticalWorkers(): Promise<readonly WorkerInfo[]> {
    const workers = await this.registry.getWorkers();
    return workers.filter(w => w.healthScore < 30);
  }

  /**
   * Get health summary
   */
  async getHealthSummary(): Promise<{
    totalWorkers: number;
    healthyWorkers: number;
    degradedWorkers: number;
    unhealthyWorkers: number;
    criticalWorkers: number;
    averageHealthScore: number;
  }> {
    const workers = await this.registry.getWorkers();
    const total = workers.length;
    let healthy = 0;
    let degraded = 0;
    let unhealthy = 0;
    let critical = 0;

    for (const worker of workers) {
      if (worker.healthScore >= 80) {
        healthy++;
      } else if (worker.healthScore >= 60) {
        degraded++;
      } else if (worker.healthScore >= 40) {
        unhealthy++;
      } else {
        critical++;
      }
    }

    return {
      totalWorkers: total,
      healthyWorkers: healthy,
      degradedWorkers: degraded,
      unhealthyWorkers: unhealthy,
      criticalWorkers: critical,
      averageHealthScore: total > 0 ? workers.reduce((sum, w) => sum + w.healthScore, 0) / total : 100,
    };
  }

  /**
   * Clear health history
   */
  clearHistory(): void {
    this.healthHistory.clear();
  }
}

// ── Health Utilities ────────────────────────────────────────────

/**
 * Get health status color
 */
export function getHealthStatusColor(status: WorkerHealth['status']): string {
  const colors: Record<WorkerHealth['status'], string> = {
    healthy: 'green',
    degraded: 'yellow',
    unhealthy: 'orange',
    critical: 'red',
  };
  return colors[status] ?? 'gray';
}

/**
 * Format health score
 */
export function formatHealthScore(score: number): string {
  if (score >= 80) return 'Good';
  if (score >= 60) return 'Fair';
  if (score >= 40) return 'Poor';
  return 'Critical';
}