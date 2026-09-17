// ============================================================
// PDFWorld Performance - Worker Optimizer
// ============================================================

import { WorkerPool, WorkerTask, WorkerResult } from '../types';

export interface WorkerOptimizerConfig {
  poolSize: number;
  maxQueueSize: number;
  taskTimeout: number;
  enableWarmup: boolean;
}

export class WorkerOptimizer {
  private config: WorkerOptimizerConfig;
  private pool: WorkerPool;
  private tasks: Map<string, WorkerTask> = new Map();
  private results: Map<string, WorkerResult> = new Map();

  constructor(config: Partial<WorkerOptimizerConfig> = {}) {
    this.config = {
      poolSize: config.poolSize || 4,
      maxQueueSize: config.maxQueueSize || 100,
      taskTimeout: config.taskTimeout || 30000,
      enableWarmup: config.enableWarmup ?? true,
    };

    this.pool = {
      size: this.config.poolSize,
      activeWorkers: 0,
      idleWorkers: this.config.poolSize,
      queueSize: 0,
    };
  }

  async initialize(): Promise<void> {
    if (this.config.enableWarmup) {
      await this.warmup();
    }
  }

  async executeTask(
    type: string,
    data: unknown,
    priority: 'low' | 'medium' | 'high' = 'medium'
  ): Promise<WorkerResult> {
    const taskId = this.generateTaskId();
    const task: WorkerTask = {
      id: taskId,
      type,
      data,
      priority,
      timeout: this.config.taskTimeout,
    };

    this.tasks.set(taskId, task);

    const startTime = Date.now();
    this.pool.activeWorkers++;
    this.pool.idleWorkers--;
    this.pool.queueSize++;

    try {
      await this.simulateTaskExecution(task);

      const result: WorkerResult = {
        taskId,
        success: true,
        data: { processed: true },
        duration: Date.now() - startTime,
      };

      this.results.set(taskId, result);
      return result;
    } catch (error) {
      const result: WorkerResult = {
        taskId,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };

      this.results.set(taskId, result);
      return result;
    } finally {
      this.pool.activeWorkers--;
      this.pool.idleWorkers++;
      this.pool.queueSize--;
      this.tasks.delete(taskId);
    }
  }

  async getPool(): Promise<WorkerPool> {
    return { ...this.pool };
  }

  async getQueueSize(): Promise<number> {
    return this.tasks.size;
  }

  async getResult(taskId: string): Promise<WorkerResult | undefined> {
    return this.results.get(taskId);
  }

  async clearResults(): Promise<void> {
    this.results.clear();
  }

  async getStats(): Promise<{
    pool: WorkerPool;
    totalTasks: number;
    successfulTasks: number;
    failedTasks: number;
    averageDuration: number;
  }> {
    const results = Array.from(this.results.values());
    const successful = results.filter((r) => r.success);
    const failed = results.filter((r) => !r.success);
    const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

    return {
      pool: { ...this.pool },
      totalTasks: results.length,
      successfulTasks: successful.length,
      failedTasks: failed.length,
      averageDuration: results.length > 0 ? totalDuration / results.length : 0,
    };
  }

  async resize(newSize: number): Promise<void> {
    this.pool.size = newSize;
    this.pool.idleWorkers = newSize - this.pool.activeWorkers;
  }

  private async warmup(): Promise<void> {
    console.log(`Warming up worker pool with ${this.config.poolSize} workers`);
  }

  private async simulateTaskExecution(_task: WorkerTask): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  private generateTaskId(): string {
    return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const createWorkerOptimizer = (config?: Partial<WorkerOptimizerConfig>): WorkerOptimizer => {
  return new WorkerOptimizer(config);
};
