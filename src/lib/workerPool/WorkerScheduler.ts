/**
 * Worker Scheduler
 *
 * Manages worker scheduling, queuing, and execution planning.
 */

import type {
  WorkerAllocationRequest,
  WorkerPoolConfiguration,
} from './WorkerTypes';
import type { SupportedOperation } from '../engineCapabilityRegistry/RegistryTypes';
import { WorkerRegistry } from './WorkerRegistry';
import { WorkerAllocator } from './WorkerAllocator';

// ── Job Queue Item ──────────────────────────────────────────────

export interface JobQueueItem {
  readonly jobId: string;
  readonly request: WorkerAllocationRequest;
  readonly queuedAt: Date;
  readonly priority: number;
  readonly estimatedDurationMs: number;
}

// ── Execution Plan ──────────────────────────────────────────────

export interface ExecutionPlan {
  readonly jobId: string;
  readonly workerId: string;
  readonly estimatedStartTime: Date;
  readonly estimatedFinishTime: number;
  readonly queuePosition: number;
}

// ── Worker Scheduler ────────────────────────────────────────────

export class WorkerScheduler {
  private _allocator: WorkerAllocator;
  private jobQueue: JobQueueItem[] = [];
  private executionPlans: Map<string, ExecutionPlan> = new Map();

  constructor(
    _registry: WorkerRegistry,
    allocator: WorkerAllocator,
    _config: WorkerPoolConfiguration,
  ) {
    this._allocator = allocator;
  }

  /**
   * Submit job to queue
   */
  async submitJob(request: WorkerAllocationRequest): Promise<{
    queued: boolean;
    position: number;
    estimatedWaitTimeMs: number;
  }> {
    // Try immediate allocation
    const allocation = await this._allocator.allocate(request);
    if (allocation.success) {
      return {
        queued: false,
        position: 0,
        estimatedWaitTimeMs: 0,
      };
    }

    // Add to queue
    const queueItem: JobQueueItem = {
      jobId: request.jobId,
      request,
      queuedAt: new Date(),
      priority: request.priority ?? 50,
      estimatedDurationMs: request.estimatedDurationMs ?? 60000,
    };

    this.jobQueue.push(queueItem);
    this.sortQueue();

    const position = this.jobQueue.findIndex(item => item.jobId === request.jobId) + 1;
    const estimatedWaitTime = this.estimateWaitTime(position);

    return {
      queued: true,
      position,
      estimatedWaitTimeMs: estimatedWaitTime,
    };
  }

  /**
   * Process queue
   */
  async processQueue(): Promise<readonly ExecutionPlan[]> {
    const plans: ExecutionPlan[] = [];
    const processedJobIds: string[] = [];

    for (const queueItem of this.jobQueue) {
      const allocation = await this._allocator.allocate(queueItem.request);
      if (allocation.success) {
        const plan: ExecutionPlan = {
          jobId: queueItem.jobId,
          workerId: allocation.workerId!,
          estimatedStartTime: allocation.estimatedStartTime,
          estimatedFinishTime: allocation.estimatedFinishTime.getTime(),
          queuePosition: 0,
        };

        this.executionPlans.set(queueItem.jobId, plan);
        plans.push(plan);
        processedJobIds.push(queueItem.jobId);
      }
    }

    // Remove processed jobs from queue
    this.jobQueue = this.jobQueue.filter(item => !processedJobIds.includes(item.jobId));

    return plans;
  }

  /**
   * Cancel job in queue
   */
  cancelJob(jobId: string): boolean {
    const initialLength = this.jobQueue.length;
    this.jobQueue = this.jobQueue.filter(item => item.jobId !== jobId);
    this.executionPlans.delete(jobId);
    return this.jobQueue.length < initialLength;
  }

  /**
   * Get queue position
   */
  getQueuePosition(jobId: string): number {
    const index = this.jobQueue.findIndex(item => item.jobId === jobId);
    return index === -1 ? -1 : index + 1;
  }

  /**
   * Get queue length
   */
  getQueueLength(): number {
    return this.jobQueue.length;
  }

  /**
   * Get queue items
   */
  getQueue(): readonly JobQueueItem[] {
    return this.jobQueue;
  }

  /**
   * Get execution plan
   */
  getExecutionPlan(jobId: string): ExecutionPlan | null {
    return this.executionPlans.get(jobId) ?? null;
  }

  /**
   * Estimate wait time
   */
  estimateWaitTime(position: number): number {
    if (position <= 0) return 0;

    const averageJobDuration = 60000; // 1 minute default
    return position * averageJobDuration;
  }

  /**
   * Get average queue wait time
   */
  getAverageQueueWaitTime(): number {
    if (this.jobQueue.length === 0) return 0;

    const totalWait = this.jobQueue.reduce((sum, item) => {
      return sum + (Date.now() - item.queuedAt.getTime());
    }, 0);

    return totalWait / this.jobQueue.length;
  }

  /**
   * Get queue statistics
   */
  getQueueStatistics(): {
    queueLength: number;
    averageWaitTimeMs: number;
    oldestJobAge: number | null;
    newestJobAge: number | null;
  } {
    const queueLength = this.jobQueue.length;
    const averageWaitTime = this.getAverageQueueWaitTime();

    let oldestJobAge: number | null = null;
    let newestJobAge: number | null = null;

    if (this.jobQueue.length > 0) {
      const now = Date.now();
      oldestJobAge = now - this.jobQueue[0].queuedAt.getTime();
      newestJobAge = now - this.jobQueue[this.jobQueue.length - 1].queuedAt.getTime();
    }

    return {
      queueLength,
      averageWaitTimeMs: averageWaitTime,
      oldestJobAge,
      newestJobAge,
    };
  }

  /**
   * Clear queue
   */
  clearQueue(): void {
    this.jobQueue = [];
    this.executionPlans.clear();
  }

  /**
   * Get pending jobs for worker type
   */
  getPendingJobsForWorkerType(workerType: string): readonly JobQueueItem[] {
    return this.jobQueue.filter(item =>
      item.request.preferredWorkerType === workerType,
    );
  }

  /**
   * Get pending jobs for operation
   */
  getPendingJobsForOperation(operation: SupportedOperation): readonly JobQueueItem[] {
    return this.jobQueue.filter(item =>
      item.request.operation === operation,
    );
  }

  private sortQueue(): void {
    this.jobQueue.sort((a, b) => {
      // Higher priority first
      if (a.priority !== b.priority) {
        return b.priority - a.priority;
      }
      // Earlier queued first
      return a.queuedAt.getTime() - b.queuedAt.getTime();
    });
  }
}

// ── Scheduler Utilities ─────────────────────────────────────────

/**
 * Create scheduler
 */
export function createScheduler(
  registry: WorkerRegistry,
  allocator: WorkerAllocator,
  config: WorkerPoolConfiguration,
): WorkerScheduler {
  return new WorkerScheduler(registry, allocator, config);
}

/**
 * Calculate estimated duration
 */
export function estimateJobDuration(
  operation: SupportedOperation,
  inputSizeBytes: number,
): number {
  // Base duration estimates in milliseconds
  const baseDurations: Record<SupportedOperation, number> = {
    word_to_pdf: 30000,
    excel_to_pdf: 25000,
    powerpoint_to_pdf: 35000,
    pdf_to_word: 40000,
    pdf_to_excel: 35000,
    pdf_to_powerpoint: 45000,
    pdf_to_image: 20000,
    image_to_pdf: 15000,
    merge_pdf: 25000,
    split_pdf: 20000,
    compress_pdf: 15000,
    rotate: 10000,
    watermark: 20000,
    protect_pdf: 15000,
    unlock_pdf: 15000,
    ocr: 60000,
    extract_pages: 25000,
    organize_pdf: 20000,
    html_to_pdf: 30000,
    pdf_to_html: 30000,
    markdown: 20000,
    translate_pdf: 35000,
    compare_pdf: 35000,
    sign_pdf: 25000,
    metadata_edit: 20000,
    batch_process: 30000,
    forms: 20000,
    ai_chat: 15000,
    repair_pdf: 25000,
    future_operation: 30000,
  };

  const baseDuration = baseDurations[operation] ?? 30000;

  // Adjust based on file size (rough estimate)
  const sizeMultiplier = Math.max(1, inputSizeBytes / (1024 * 1024)); // MB
  const adjustedDuration = baseDuration * Math.sqrt(sizeMultiplier);

  return Math.round(adjustedDuration);
}
