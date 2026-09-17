/**
 * Worker Scaler
 *
 * Manages worker scaling based on load and policies.
 */

import type {
  WorkerInfo,
  ScalingPolicy,
  ScalingAction,
  WorkerPoolConfiguration,
  WorkerPoolStatistics,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';

// ── Worker Scaler ───────────────────────────────────────────────

export class WorkerScaler {
  private registry: WorkerRegistry;
  private config: WorkerPoolConfiguration;
  private lastScalingAction: Date | null = null;
  private scalingHistory: ScalingAction[] = [];

  constructor(registry: WorkerRegistry, config: WorkerPoolConfiguration) {
    this.registry = registry;
    this.config = config;
  }

  /**
   * Evaluate scaling needs
   */
  async evaluateScaling(): Promise<ScalingAction> {
    const stats = await this.getStatistics();
    const policy = this.config.scalingPolicy;

    if (!policy.enabled) {
      return {
        action: 'no_change',
        currentWorkers: stats.totalWorkers,
        targetWorkers: stats.totalWorkers,
        reason: 'Scaling disabled',
        timestamp: new Date(),
      };
    }

    // Check cooldown
    if (this.lastScalingAction) {
      const timeSinceLastAction = Date.now() - this.lastScalingAction.getTime();
      if (timeSinceLastAction < policy.cooldownMs) {
        return {
          action: 'no_change',
          currentWorkers: stats.totalWorkers,
          targetWorkers: stats.totalWorkers,
          reason: 'Cooldown period',
          timestamp: new Date(),
        };
      }
    }

    // Check if scale up needed
    if (stats.overallLoad > policy.scaleUpThreshold) {
      const targetWorkers = Math.min(
        stats.totalWorkers + policy.scaleUpStep,
        policy.maxWorkers,
      );

      if (targetWorkers > stats.totalWorkers) {
        const action: ScalingAction = {
          action: 'scale_up',
          currentWorkers: stats.totalWorkers,
          targetWorkers,
          reason: `Load ${stats.overallLoad.toFixed(1)}% exceeds threshold ${policy.scaleUpThreshold}%`,
          timestamp: new Date(),
        };

        this.recordScalingAction(action);
        return action;
      }
    }

    // Check if scale down needed
    if (stats.overallLoad < policy.scaleDownThreshold) {
      const targetWorkers = Math.max(
        stats.totalWorkers - policy.scaleDownStep,
        policy.minWorkers,
      );

      if (targetWorkers < stats.totalWorkers) {
        const action: ScalingAction = {
          action: 'scale_down',
          currentWorkers: stats.totalWorkers,
          targetWorkers,
          reason: `Load ${stats.overallLoad.toFixed(1)}% below threshold ${policy.scaleDownThreshold}%`,
          timestamp: new Date(),
        };

        this.recordScalingAction(action);
        return action;
      }
    }

    return {
      action: 'no_change',
      currentWorkers: stats.totalWorkers,
      targetWorkers: stats.totalWorkers,
      reason: 'Within thresholds',
      timestamp: new Date(),
    };
  }

  /**
   * Scale up workers
   */
  async scaleUp(count: number): Promise<readonly WorkerInfo[]> {
    const policy = this.config.scalingPolicy;
    const stats = await this.getStatistics();

    const actualCount = Math.min(count, policy.maxWorkers - stats.totalWorkers);
    if (actualCount <= 0) {
      return [];
    }

    const newWorkers: WorkerInfo[] = [];
    for (let i = 0; i < actualCount; i++) {
      const worker = await this.createWorker();
      newWorkers.push(worker);
    }

    const action: ScalingAction = {
      action: 'scale_up',
      currentWorkers: stats.totalWorkers,
      targetWorkers: stats.totalWorkers + actualCount,
      reason: `Manual scale up by ${actualCount}`,
      timestamp: new Date(),
    };

    this.recordScalingAction(action);
    return newWorkers;
  }

  /**
   * Scale down workers
   */
  async scaleDown(count: number): Promise<readonly string[]> {
    const policy = this.config.scalingPolicy;
    const stats = await this.getStatistics();

    const actualCount = Math.min(count, stats.totalWorkers - policy.minWorkers);
    if (actualCount <= 0) {
      return [];
    }

    // Get idle workers to remove
    const idleWorkers = await this.registry.getWorkersByState('idle');
    const workersToRemove = idleWorkers.slice(0, actualCount);

    const removedWorkerIds: string[] = [];
    for (const worker of workersToRemove) {
      await this.registry.unregister(worker.workerId);
      removedWorkerIds.push(worker.workerId);
    }

    const action: ScalingAction = {
      action: 'scale_down',
      currentWorkers: stats.totalWorkers,
      targetWorkers: stats.totalWorkers - removedWorkerIds.length,
      reason: `Manual scale down by ${removedWorkerIds.length}`,
      timestamp: new Date(),
    };

    this.recordScalingAction(action);
    return removedWorkerIds;
  }

  /**
   * Get scaling policy
   */
  getScalingPolicy(): ScalingPolicy {
    return this.config.scalingPolicy;
  }

  /**
   * Update scaling policy
   */
  updateScalingPolicy(policy: Partial<ScalingPolicy>): void {
    const updatedPolicy = {
      ...this.config.scalingPolicy,
      ...policy,
    };
    this.config = { ...this.config, scalingPolicy: updatedPolicy };
  }

  /**
   * Get scaling history
   */
  getScalingHistory(): readonly ScalingAction[] {
    return this.scalingHistory;
  }

  /**
   * Get last scaling action
   */
  getLastScalingAction(): ScalingAction | null {
    return this.lastScalingAction
      ? this.scalingHistory[this.scalingHistory.length - 1] ?? null
      : null;
  }

  /**
   * Check if scaling is possible
   */
  async canScaleUp(): Promise<boolean> {
    const stats = await this.getStatistics();
    return stats.totalWorkers < this.config.scalingPolicy.maxWorkers;
  }

  /**
   * Check if downscaling is possible
   */
  async canScaleDown(): Promise<boolean> {
    const stats = await this.getStatistics();
    return stats.totalWorkers > this.config.scalingPolicy.minWorkers;
  }

  /**
   * Get recommended scaling action
   */
  async getRecommendedAction(): Promise<{
    action: 'scale_up' | 'scale_down' | 'no_change';
    reason: string;
    targetWorkers: number;
  }> {
    const scaling = await this.evaluateScaling();
    return {
      action: scaling.action,
      reason: scaling.reason,
      targetWorkers: scaling.targetWorkers,
    };
  }

  private async getStatistics(): Promise<WorkerPoolStatistics> {
    const workers = await this.registry.getWorkers();
    const totalWorkers = workers.length;
    const overallLoad = totalWorkers > 0
      ? workers.reduce((sum, w) => sum + w.currentLoad, 0) / totalWorkers
      : 0;

    return {
      totalWorkers,
      activeWorkers: workers.filter(w => w.status === 'idle' || w.status === 'busy').length,
      idleWorkers: workers.filter(w => w.status === 'idle').length,
      busyWorkers: workers.filter(w => w.status === 'busy').length,
      pausedWorkers: workers.filter(w => w.status === 'paused').length,
      unhealthyWorkers: workers.filter(w => w.status === 'unhealthy').length,
      failedWorkers: workers.filter(w => w.status === 'failed').length,
      totalJobsProcessed: 0,
      totalJobsCompleted: 0,
      totalJobsFailed: 0,
      averageProcessingTimeMs: 0,
      averageSuccessRate: 100,
      currentQueueLength: 0,
      overallLoad,
      overallHealth: 100,
    };
  }

  private async createWorker(): Promise<WorkerInfo> {
    const workerId = `worker-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const registration = {
      workerId,
      workerName: `Auto Worker ${workerId}`,
      workerType: 'general' as const,
      engine: 'libreoffice',
      maxConcurrentJobs: 5,
      capabilities: ['conversion'],
      supportedOperations: ['word_to_pdf', 'excel_to_pdf', 'powerpoint_to_pdf'] as const,
      metadata: {},
    };

    return this.registry.register(registration);
  }

  private recordScalingAction(action: ScalingAction): void {
    this.scalingHistory.push(action);
    this.lastScalingAction = action.timestamp;

    // Keep only last 100 actions
    if (this.scalingHistory.length > 100) {
      this.scalingHistory.shift();
    }
  }
}

// ── Scaling Utilities ───────────────────────────────────────────

/**
 * Format scaling action
 */
export function formatScalingAction(action: ScalingAction): string {
  return `${action.action}: ${action.currentWorkers} → ${action.targetWorkers} (${action.reason})`;
}

/**
 * Get scaling status color
 */
export function getScalingStatusColor(action: ScalingAction['action']): string {
  const colors: Record<ScalingAction['action'], string> = {
    scale_up: 'green',
    scale_down: 'red',
    no_change: 'gray',
  };
  return colors[action] ?? 'gray';
}
