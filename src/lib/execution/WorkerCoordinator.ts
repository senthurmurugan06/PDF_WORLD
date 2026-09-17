/**
 * Worker Coordinator
 *
 * Coordinates with Worker Pool for worker allocation and management.
 */

import type {
  WorkerReservationRequest,
  WorkerReservationResult,
  WorkerInfo,
} from './ExecutionTypes';

// ── Worker Coordinator ──────────────────────────────────────────

export class WorkerCoordinator {
  private reservedWorkers: Map<string, WorkerInfo> = new Map(); // executionId -> WorkerInfo
  private workerReservations: Map<string, string> = new Map(); // workerId -> executionId

  /**
   * Reserve worker
   */
  async reserveWorker(request: WorkerReservationRequest): Promise<WorkerReservationResult> {
    // Check if already reserved
    if (this.reservedWorkers.has(request.executionId)) {
      return {
        success: false,
        workerId: null,
        workerInfo: null,
        error: 'Worker already reserved for this execution',
      };
    }

    // Simulate worker allocation (in real implementation, this would call WorkerPoolManager)
    const workerId = `worker-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const workerInfo: WorkerInfo = {
      workerId,
      workerType: 'conversion',
      status: 'available',
      capabilities: [request.operation],
      currentLoad: 0,
      maxLoad: 100,
    };

    // Reserve worker
    this.reservedWorkers.set(request.executionId, workerInfo);
    this.workerReservations.set(workerId, request.executionId);

    return {
      success: true,
      workerId,
      workerInfo,
      error: null,
    };
  }

  /**
   * Release worker
   */
  async releaseWorker(executionId: string): Promise<boolean> {
    const workerInfo = this.reservedWorkers.get(executionId);
    if (!workerInfo) return false;

    this.reservedWorkers.delete(executionId);
    this.workerReservations.delete(workerInfo.workerId);

    return true;
  }

  /**
   * Get reserved worker
   */
  getReservedWorker(executionId: string): WorkerInfo | null {
    return this.reservedWorkers.get(executionId) ?? null;
  }

  /**
   * Get execution for worker
   */
  getExecutionForWorker(workerId: string): string | null {
    return this.workerReservations.get(workerId) ?? null;
  }

  /**
   * Check if worker is available
   */
  async isWorkerAvailable(workerId: string): Promise<boolean> {
    return !this.workerReservations.has(workerId);
  }

  /**
   * Get worker count
   */
  getReservedWorkerCount(): number {
    return this.reservedWorkers.size;
  }

  /**
   * Get all reserved workers
   */
  getAllReservedWorkers(): readonly WorkerInfo[] {
    return Array.from(this.reservedWorkers.values());
  }

  /**
   * Clear all reservations
   */
  clearAllReservations(): void {
    this.reservedWorkers.clear();
    this.workerReservations.clear();
  }

  /**
   * Replace worker
   */
  async replaceWorker(executionId: string): Promise<WorkerReservationResult> {
    // Release current worker
    await this.releaseWorker(executionId);

    // Reserve new worker (in real implementation, this would request a different worker)
    const workerId = `worker-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const workerInfo: WorkerInfo = {
      workerId,
      workerType: 'conversion',
      status: 'available',
      capabilities: [],
      currentLoad: 0,
      maxLoad: 100,
    };

    this.reservedWorkers.set(executionId, workerInfo);
    this.workerReservations.set(workerId, executionId);

    return {
      success: true,
      workerId,
      workerInfo,
      error: null,
    };
  }
}
