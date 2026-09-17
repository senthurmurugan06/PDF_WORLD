/**
 * Queue Dispatcher
 *
 * Manages job dispatching to workers.
 */

import type {
  QueueJob,
  DispatchRequest,
  DispatchResult,
} from './QueueTypes';
import { QueueRegistry } from './QueueRegistry';
import { canDispatchJob, compareJobPriority } from './QueueTypes';

// ── Dispatcher Configuration ────────────────────────────────────

export interface DispatcherConfiguration {
  readonly enabled: boolean;
  readonly maxConcurrentDispatches: number;
  readonly dispatchIntervalMs: number;
  readonly requireWorkerAvailable: boolean;
  readonly requireEngineAvailable: boolean;
  readonly requirePipelineApproval: boolean;
  readonly requireSystemHealth: boolean;
}

const DEFAULT_DISPATCHER_CONFIG: DispatcherConfiguration = {
  enabled: true,
  maxConcurrentDispatches: 10,
  dispatchIntervalMs: 1000,
  requireWorkerAvailable: true,
  requireEngineAvailable: true,
  requirePipelineApproval: false,
  requireSystemHealth: true,
};

// ── Queue Dispatcher ────────────────────────────────────────────

export class QueueDispatcher {
  private registry: QueueRegistry;
  private config: DispatcherConfiguration;
  private activeDispatches: Map<string, DispatchRequest> = new Map();
  private dispatchHistory: Array<{ jobId: string; timestamp: Date; success: boolean }> = [];
  private dispatchInterval: ReturnType<typeof setInterval> | null = null;
  private onDispatch?: (request: DispatchRequest) => Promise<DispatchResult>;

  constructor(registry: QueueRegistry, config?: Partial<DispatcherConfiguration>) {
    this.registry = registry;
    this.config = { ...DEFAULT_DISPATCHER_CONFIG, ...config };
  }

  /**
   * Set dispatch handler
   */
  setDispatchHandler(handler: (request: DispatchRequest) => Promise<DispatchResult>): void {
    this.onDispatch = handler;
  }

  /**
   * Start dispatcher
   */
  start(): void {
    if (this.dispatchInterval || !this.config.enabled) return;

    this.dispatchInterval = setInterval(
      () => this.processDispatches(),
      this.config.dispatchIntervalMs,
    );
  }

  /**
   * Stop dispatcher
   */
  stop(): void {
    if (this.dispatchInterval) {
      clearInterval(this.dispatchInterval);
      this.dispatchInterval = null;
    }
  }

  /**
   * Dispatch job
   */
  async dispatchJob(job: QueueJob): Promise<DispatchResult> {
    // Check if job can be dispatched
    if (!canDispatchJob(job)) {
      return {
        success: false,
        jobId: job.jobId,
        workerId: null,
        estimatedStartTime: new Date(),
        estimatedFinishTime: new Date(),
        queuePosition: null,
        reason: 'Job cannot be dispatched',
      };
    }

    // Check concurrent dispatch limit
    if (this.activeDispatches.size >= this.config.maxConcurrentDispatches) {
      return {
        success: false,
        jobId: job.jobId,
        workerId: null,
        estimatedStartTime: new Date(),
        estimatedFinishTime: new Date(),
        queuePosition: null,
        reason: 'Maximum concurrent dispatches reached',
      };
    }

    // Create dispatch request
    const request: DispatchRequest = {
      jobId: job.jobId,
      operation: job.operation,
      priority: job.priority,
      requiredEngine: job.selectedEngine?.metadata.engineId,
      estimatedDurationMs: job.estimatedDuration,
    };

    // Track active dispatch
    this.activeDispatches.set(job.jobId, request);

    try {
      // Call dispatch handler if set
      if (this.onDispatch) {
        const result = await this.onDispatch(request);

        // Record dispatch history
        this.dispatchHistory.push({
          jobId: job.jobId,
          timestamp: new Date(),
          success: result.success,
        });

        // Update job status
        if (result.success) {
          await this.registry.updateJob(job.jobId, {
            status: 'assigned',
            reservationToken: result.workerId,
          });
        }

        return result;
      }

      // Default dispatch (no handler)
      return {
        success: false,
        jobId: job.jobId,
        workerId: null,
        estimatedStartTime: new Date(),
        estimatedFinishTime: new Date(),
        queuePosition: null,
        reason: 'No dispatch handler configured',
      };
    } finally {
      this.activeDispatches.delete(job.jobId);
    }
  }

  /**
   * Process pending dispatches
   */
  async processDispatches(): Promise<readonly DispatchResult[]> {
    if (!this.config.enabled) return [];

    const results: DispatchResult[] = [];

    // Get jobs ready for dispatch
    const readyJobs = await this.registry.getQueueJobs('main', {
      status: 'ready',
      limit: this.config.maxConcurrentDispatches - this.activeDispatches.size,
    });

    for (const job of readyJobs) {
      if (this.activeDispatches.size >= this.config.maxConcurrentDispatches) {
        break;
      }

      const result = await this.dispatchJob(job);
      results.push(result);
    }

    return results;
  }

  /**
   * Cancel dispatch
   */
  cancelDispatch(jobId: string): boolean {
    return this.activeDispatches.delete(jobId);
  }

  /**
   * Get active dispatches
   */
  getActiveDispatches(): readonly DispatchRequest[] {
    return Array.from(this.activeDispatches.values());
  }

  /**
   * Get active dispatch count
   */
  getActiveDispatchCount(): number {
    return this.activeDispatches.size;
  }

  /**
   * Get dispatch history
   */
  getDispatchHistory(limit: number = 100): readonly { jobId: string; timestamp: Date; success: boolean }[] {
    return this.dispatchHistory.slice(-limit);
  }

  /**
   * Get dispatch statistics
   */
  getDispatchStatistics(): {
    activeDispatches: number;
    totalDispatched: number;
    successfulDispatches: number;
    failedDispatches: number;
    averageDispatchTime: number;
  } {
    const totalDispatched = this.dispatchHistory.length;
    const successfulDispatches = this.dispatchHistory.filter(d => d.success).length;
    const failedDispatches = this.dispatchHistory.filter(d => !d.success).length;

    return {
      activeDispatches: this.activeDispatches.size,
      totalDispatched,
      successfulDispatches,
      failedDispatches,
      averageDispatchTime: 0, // Would need to track timing
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<DispatcherConfiguration>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get configuration
   */
  getConfiguration(): DispatcherConfiguration {
    return { ...this.config };
  }

  /**
   * Clear history
   */
  clearHistory(): void {
    this.dispatchHistory = [];
  }
}

// ── Dispatcher Utilities ────────────────────────────────────────

/**
 * Create dispatcher
 */
export function createDispatcher(
  registry: QueueRegistry,
  config?: Partial<DispatcherConfiguration>,
): QueueDispatcher {
  return new QueueDispatcher(registry, config);
}

/**
 * Check if dispatch is allowed
 */
export function isDispatchAllowed(
  job: QueueJob,
  activeDispatches: number,
  maxConcurrent: number,
): { allowed: boolean; reason: string } {
  if (!canDispatchJob(job)) {
    return { allowed: false, reason: 'Job cannot be dispatched' };
  }

  if (activeDispatches >= maxConcurrent) {
    return { allowed: false, reason: 'Maximum concurrent dispatches reached' };
  }

  return { allowed: true, reason: 'Dispatch allowed' };
}

/**
 * Sort jobs for dispatch
 */
export function sortJobsForDispatch(jobs: readonly QueueJob[]): readonly QueueJob[] {
  return [...jobs].sort(compareJobPriority);
}
