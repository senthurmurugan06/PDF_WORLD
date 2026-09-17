/**
 * Worker Allocator
 *
 * Manages worker allocation, reservation, and release.
 */

import type {
  WorkerInfo,
  WorkerAllocationRequest,
  WorkerAllocationResult,
  WorkerReservation,
  WorkerPoolConfiguration,
  LoadBalancingStrategy,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';
import { LoadBalancer } from './LoadBalancer';

// ── Worker Allocator ────────────────────────────────────────────

export class WorkerAllocator {
  private registry: WorkerRegistry;
  private loadBalancer: LoadBalancer;
  private reservations: Map<string, WorkerReservation> = new Map();
  private jobAssignments: Map<string, string> = new Map(); // jobId -> workerId
  private config: WorkerPoolConfiguration;

  constructor(
    registry: WorkerRegistry,
    config: WorkerPoolConfiguration,
    loadBalancingStrategy?: LoadBalancingStrategy,
  ) {
    this.registry = registry;
    this.config = config;
    this.loadBalancer = new LoadBalancer({
      strategy: loadBalancingStrategy ?? config.loadBalancingStrategy,
    });
  }

  /**
   * Allocate worker for a job
   */
  async allocate(request: WorkerAllocationRequest): Promise<WorkerAllocationResult> {
    // Check if job already has a worker
    const existingWorkerId = this.jobAssignments.get(request.jobId);
    if (existingWorkerId) {
      const worker = await this.registry.getWorker(existingWorkerId);
      if (worker) {
        return {
          success: true,
          workerId: worker.workerId,
          workerType: worker.workerType,
          engine: worker.engine,
          estimatedStartTime: new Date(),
          estimatedFinishTime: new Date(Date.now() + (request.estimatedDurationMs ?? 60000)),
          reservationToken: null,
          queuePosition: null,
          reason: 'Job already assigned to worker',
        };
      }
    }

    // Get available workers
    const availableWorkers = await this.registry.getWorkersWithCapacity();

    // Filter by operation support
    const eligibleWorkers = availableWorkers.filter(w =>
      w.supportedOperations.includes(request.operation),
    );

    if (eligibleWorkers.length === 0) {
      return {
        success: false,
        workerId: null,
        workerType: null,
        engine: null,
        estimatedStartTime: new Date(),
        estimatedFinishTime: new Date(),
        reservationToken: null,
        queuePosition: null,
        reason: 'No available workers for this operation',
      };
    }

    // Select best worker
    const selectedWorker = this.loadBalancer.selectWorker(eligibleWorkers, request);
    if (!selectedWorker) {
      return {
        success: false,
        workerId: null,
        workerType: null,
        engine: null,
        estimatedStartTime: new Date(),
        estimatedFinishTime: new Date(),
        reservationToken: null,
        queuePosition: null,
        reason: 'No suitable worker found',
      };
    }

    // Create reservation
    const reservation = this.createReservation(selectedWorker.workerId, request.jobId);

    // Update worker state
    await this.registry.update(selectedWorker.workerId, {
      status: 'busy',
      currentJobId: request.jobId,
      currentLoad: Math.min(100, selectedWorker.currentLoad + (100 / selectedWorker.maxConcurrentJobs)),
    });

    // Track assignment
    this.jobAssignments.set(request.jobId, selectedWorker.workerId);

    const estimatedDuration = request.estimatedDurationMs ?? 60000;
    const estimatedFinishTime = new Date(Date.now() + estimatedDuration);

    return {
      success: true,
      workerId: selectedWorker.workerId,
      workerType: selectedWorker.workerType,
      engine: selectedWorker.engine,
      estimatedStartTime: new Date(),
      estimatedFinishTime,
      reservationToken: reservation.token,
      queuePosition: null,
      reason: 'Worker allocated successfully',
    };
  }

  /**
   * Release worker from job
   */
  async release(workerId: string, jobId: string, _success: boolean): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    // Remove assignment
    this.jobAssignments.delete(jobId);

    // Remove reservation
    this.removeReservationByJob(jobId);

    // Update worker state
    const newLoad = Math.max(0, worker.currentLoad - (100 / worker.maxConcurrentJobs));
    await this.registry.update(workerId, {
      status: newLoad > 0 ? 'busy' : 'idle',
      currentJobId: null,
      currentLoad: newLoad,
    });

    return true;
  }

  /**
   * Get worker for job
   */
  async getWorkerForJob(jobId: string): Promise<WorkerInfo | null> {
    const workerId = this.jobAssignments.get(jobId);
    if (!workerId) return null;

    return this.registry.getWorker(workerId);
  }

  /**
   * Get job for worker
   */
  async getJobForWorker(workerId: string): Promise<string | null> {
    for (const [jobId, assignedWorkerId] of this.jobAssignments) {
      if (assignedWorkerId === workerId) {
        return jobId;
      }
    }
    return null;
  }

  /**
   * Check if job has worker
   */
  async hasWorker(jobId: string): Promise<boolean> {
    return this.jobAssignments.has(jobId);
  }

  /**
   * Get allocation count
   */
  async getAllocationCount(): Promise<number> {
    return this.jobAssignments.size;
  }

  /**
   * Get allocation for worker
   */
  async getAllocationForWorker(workerId: string): Promise<string | null> {
    for (const [jobId, assignedWorkerId] of this.jobAssignments) {
      if (assignedWorkerId === workerId) {
        return jobId;
      }
    }
    return null;
  }

  /**
   * Get all allocations
   */
  async getAllAllocations(): Promise<readonly { jobId: string; workerId: string }[]> {
    const allocations: { jobId: string; workerId: string }[] = [];
    for (const [jobId, workerId] of this.jobAssignments) {
      allocations.push({ jobId, workerId });
    }
    return allocations;
  }

  /**
   * Clear all allocations
   */
  async clearAllocations(): Promise<void> {
    this.jobAssignments.clear();
    this.reservations.clear();
  }

  /**
   * Update load balancer strategy
   */
  setLoadBalancingStrategy(strategy: LoadBalancingStrategy): void {
    this.loadBalancer.setStrategy(strategy);
  }

  /**
   * Get load balancer
   */
  getLoadBalancer(): LoadBalancer {
    return this.loadBalancer;
  }

  private createReservation(workerId: string, jobId: string): WorkerReservation {
    const token = this.generateToken();
    const now = new Date();

    const reservation: WorkerReservation = {
      reservationId: `res-${workerId}-${jobId}`,
      workerId,
      jobId,
      reservedAt: now,
      expiresAt: new Date(now.getTime() + this.config.reservationTimeoutMs),
      token,
    };

    this.reservations.set(reservation.reservationId, reservation);
    return reservation;
  }

  private removeReservationByJob(jobId: string): void {
    for (const [id, reservation] of this.reservations) {
      if (reservation.jobId === jobId) {
        this.reservations.delete(id);
        break;
      }
    }
  }

  private generateToken(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}

// ── Allocator Utilities ─────────────────────────────────────────

/**
 * Create allocator with default config
 */
export function createAllocator(
  registry: WorkerRegistry,
  config?: Partial<WorkerPoolConfiguration>,
): WorkerAllocator {
  const fullConfig: WorkerPoolConfiguration = {
    maxWorkers: config?.maxWorkers ?? 100,
    maxConcurrentJobsPerWorker: config?.maxConcurrentJobsPerWorker ?? 5,
    maxConcurrentJobsPerUser: config?.maxConcurrentJobsPerUser ?? 10,
    maxConcurrentJobsPerEngine: config?.maxConcurrentJobsPerEngine ?? 50,
    heartbeatIntervalMs: config?.heartbeatIntervalMs ?? 10000,
    heartbeatTimeoutMs: config?.heartbeatTimeoutMs ?? 30000,
    healthCheckIntervalMs: config?.healthCheckIntervalMs ?? 60000,
    unhealthyThreshold: config?.unhealthyThreshold ?? 3,
    failedThreshold: config?.failedThreshold ?? 5,
    autoRestart: config?.autoRestart ?? true,
    autoRecover: config?.autoRecover ?? true,
    loadBalancingStrategy: config?.loadBalancingStrategy ?? 'least_loaded',
    scalingPolicy: config?.scalingPolicy ?? {
      minWorkers: 2,
      maxWorkers: 50,
      scaleUpThreshold: 80,
      scaleDownThreshold: 20,
      cooldownMs: 300000,
      scaleUpStep: 2,
      scaleDownStep: 1,
      enabled: true,
    },
    reservationTimeoutMs: config?.reservationTimeoutMs ?? 30000,
    idleWorkerTimeoutMs: config?.idleWorkerTimeoutMs ?? 300000,
  };

  return new WorkerAllocator(registry, fullConfig);
}
