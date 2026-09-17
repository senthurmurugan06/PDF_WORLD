/**
 * Worker Recovery Manager
 *
 * Manages worker recovery and auto-restart logic.
 */

import type {
  WorkerInfo,
  WorkerPoolConfiguration,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';
import { WorkerLifecycleManager } from './WorkerLifecycleManager';

// ── Recovery Manager ────────────────────────────────────────────

export class WorkerRecoveryManager {
  private registry: WorkerRegistry;
  private config: WorkerPoolConfiguration;
  private recoveryAttempts: Map<string, number> = new Map();
  private recoveryHistory: Map<string, { timestamp: Date; success: boolean; reason: string }[]> = new Map();

  constructor(
    registry: WorkerRegistry,
    _lifecycleManager: WorkerLifecycleManager,
    config: WorkerPoolConfiguration,
  ) {
    this.registry = registry;
    this.config = config;
  }

  /**
   * Attempt to recover a failed worker
   */
  async recoverWorker(workerId: string, reason: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    // Check if recovery is enabled
    if (!this.config.autoRecover) {
      return false;
    }

    // Check recovery attempts
    const attempts = this.recoveryAttempts.get(workerId) ?? 0;
    if (attempts >= this.config.failedThreshold) {
      return false;
    }

    // Attempt recovery
    try {
      // Update state to restarting
      await this.registry.updateState(workerId, 'restarting');

      // Simulate recovery process
      await this.simulateRecovery(worker);

      // Update state to idle
      await this.registry.updateState(workerId, 'idle');

      // Reset recovery attempts on success
      this.recoveryAttempts.delete(workerId);

      // Record recovery
      this.recordRecovery(workerId, true, reason);

      return true;
    } catch (error) {
      // Increment recovery attempts
      this.recoveryAttempts.set(workerId, attempts + 1);

      // Record failed recovery
      this.recordRecovery(workerId, false, reason);

      return false;
    }
  }

  /**
   * Auto-restart failed workers
   */
  async autoRestartWorkers(): Promise<readonly string[]> {
    if (!this.config.autoRestart) {
      return [];
    }

    const failedWorkers = await this.registry.getWorkersByState('failed');
    const restartedWorkerIds: string[] = [];

    for (const worker of failedWorkers) {
      const success = await this.recoverWorker(worker.workerId, 'Auto restart');
      if (success) {
        restartedWorkerIds.push(worker.workerId);
      }
    }

    return restartedWorkerIds;
  }

  /**
   * Replace a failed worker
   */
  async replaceWorker(workerId: string): Promise<WorkerInfo | null> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return null;

    // Unregister failed worker
    await this.registry.unregister(workerId);

    // Create new worker with same configuration
    const newWorker = await this.createReplacementWorker(worker);

    return newWorker;
  }

  /**
   * Move jobs from a worker
   */
  async moveJobsFromWorker(_workerId: string): Promise<readonly string[]> {
    // In real implementation, this would move jobs to other workers
    // For now, return empty array
    return [];
  }

  /**
   * Get recovery history
   */
  getRecoveryHistory(workerId: string): readonly { timestamp: Date; success: boolean; reason: string }[] {
    return this.recoveryHistory.get(workerId) ?? [];
  }

  /**
   * Get recovery attempts
   */
  getRecoveryAttempts(workerId: string): number {
    return this.recoveryAttempts.get(workerId) ?? 0;
  }

  /**
   * Reset recovery attempts
   */
  resetRecoveryAttempts(workerId: string): void {
    this.recoveryAttempts.delete(workerId);
  }

  /**
   * Check if worker can be recovered
   */
  async canRecover(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    if (!this.config.autoRecover) {
      return false;
    }

    const attempts = this.recoveryAttempts.get(workerId) ?? 0;
    return attempts < this.config.failedThreshold;
  }

  /**
   * Get workers needing recovery
   */
  async getWorkersNeedingRecovery(): Promise<readonly WorkerInfo[]> {
    const failedWorkers = await this.registry.getWorkersByState('failed');
    return failedWorkers.filter(w => {
      const attempts = this.recoveryAttempts.get(w.workerId) ?? 0;
      return attempts < this.config.failedThreshold;
    });
  }

  /**
   * Get workers that are unrecoverable
   */
  async getUnrecoverableWorkers(): Promise<readonly WorkerInfo[]> {
    const failedWorkers = await this.registry.getWorkersByState('failed');
    return failedWorkers.filter(w => {
      const attempts = this.recoveryAttempts.get(w.workerId) ?? 0;
      return attempts >= this.config.failedThreshold;
    });
  }

  /**
   * Get recovery statistics
   */
  async getRecoveryStatistics(): Promise<{
    totalRecoveries: number;
    successfulRecoveries: number;
    failedRecoveries: number;
    averageRecoveryTime: number;
    workersNeedingRecovery: number;
    unrecoverableWorkers: number;
  }> {
    let totalRecoveries = 0;
    let successfulRecoveries = 0;
    let failedRecoveries = 0;

    for (const history of this.recoveryHistory.values()) {
      for (const entry of history) {
        totalRecoveries++;
        if (entry.success) {
          successfulRecoveries++;
        } else {
          failedRecoveries++;
        }
      }
    }

    const workersNeedingRecovery = (await this.getWorkersNeedingRecovery()).length;
    const unrecoverableWorkers = (await this.getUnrecoverableWorkers()).length;

    return {
      totalRecoveries,
      successfulRecoveries,
      failedRecoveries,
      averageRecoveryTime: 0, // Would need to track timing
      workersNeedingRecovery,
      unrecoverableWorkers,
    };
  }

  private async simulateRecovery(worker: WorkerInfo): Promise<void> {
    // Simulate recovery time
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Reset worker metrics
    await this.registry.update(worker.workerId, {
      healthScore: 100,
      currentLoad: 0,
      cpuUsage: 0,
      memoryUsage: 0,
      currentJobId: null,
    });
  }

  private async createReplacementWorker(original: WorkerInfo): Promise<WorkerInfo> {
    const newWorkerId = `worker-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const registration = {
      workerId: newWorkerId,
      workerName: `Replacement Worker ${newWorkerId}`,
      workerType: original.workerType,
      engine: original.engine,
      maxConcurrentJobs: original.maxConcurrentJobs,
      capabilities: original.capabilities,
      supportedOperations: original.supportedOperations,
      metadata: original.metadata,
    };

    return this.registry.register(registration);
  }

  private recordRecovery(workerId: string, success: boolean, reason: string): void {
    const history = this.recoveryHistory.get(workerId) ?? [];
    history.push({
      timestamp: new Date(),
      success,
      reason,
    });

    // Keep only last 100 entries
    if (history.length > 100) {
      history.shift();
    }

    this.recoveryHistory.set(workerId, history);
  }
}

// ── Recovery Utilities ──────────────────────────────────────────

/**
 * Get recovery status color
 */
export function getRecoveryStatusColor(success: boolean): string {
  return success ? 'green' : 'red';
}

/**
 * Format recovery attempt
 */
export function formatRecoveryAttempt(
  workerId: string,
  attempt: number,
  success: boolean,
): string {
  return `Worker ${workerId} recovery attempt ${attempt}: ${success ? 'SUCCESS' : 'FAILED'}`;
}
