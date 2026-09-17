/**
 * Worker Registry
 *
 * Manages worker registration, discovery, and storage.
 */

import type {
  WorkerInfo,
  WorkerRegistration,
  WorkerState,
  WorkerType,
  WorkerMetadata,
} from './WorkerTypes';
import type { SupportedOperation } from '../engineCapabilityRegistry/RegistryTypes';

// ── Worker Storage ──────────────────────────────────────────────

export interface WorkerStorage {
  save(worker: WorkerInfo): Promise<void>;
  load(workerId: string): Promise<WorkerInfo | null>;
  delete(workerId: string): Promise<void>;
  list(filters?: WorkerFilters): Promise<readonly WorkerInfo[]>;
}

export interface WorkerFilters {
  readonly workerType?: WorkerType;
  readonly status?: WorkerState;
  readonly engine?: string;
  readonly capabilities?: readonly string[];
  readonly operation?: SupportedOperation;
  readonly healthScoreMin?: number;
  readonly healthScoreMax?: number;
  readonly limit?: number;
  readonly offset?: number;
}

// ── In-Memory Worker Storage ────────────────────────────────────

export class InMemoryWorkerStorage implements WorkerStorage {
  private workers: Map<string, WorkerInfo> = new Map();

  async save(worker: WorkerInfo): Promise<void> {
    this.workers.set(worker.workerId, worker);
  }

  async load(workerId: string): Promise<WorkerInfo | null> {
    return this.workers.get(workerId) ?? null;
  }

  async delete(workerId: string): Promise<void> {
    this.workers.delete(workerId);
  }

  async list(filters?: WorkerFilters): Promise<readonly WorkerInfo[]> {
    let workers = Array.from(this.workers.values());

    if (filters) {
      if (filters.workerType) {
        workers = workers.filter(w => w.workerType === filters.workerType);
      }
      if (filters.status) {
        workers = workers.filter(w => w.status === filters.status);
      }
      if (filters.engine) {
        workers = workers.filter(w => w.engine === filters.engine);
      }
      if (filters.capabilities && filters.capabilities.length > 0) {
        workers = workers.filter(w =>
          filters.capabilities!.every(cap => w.capabilities.includes(cap)),
        );
      }
      if (filters.operation) {
        workers = workers.filter(w =>
          w.supportedOperations.includes(filters.operation!),
        );
      }
      if (filters.healthScoreMin !== undefined) {
        workers = workers.filter(w => w.healthScore >= filters.healthScoreMin!);
      }
      if (filters.healthScoreMax !== undefined) {
        workers = workers.filter(w => w.healthScore <= filters.healthScoreMax!);
      }
    }

    if (filters?.offset) {
      workers = workers.slice(filters.offset);
    }
    if (filters?.limit) {
      workers = workers.slice(0, filters.limit);
    }

    return workers;
  }
}

// ── Worker Registry ─────────────────────────────────────────────

export class WorkerRegistry {
  private storage: WorkerStorage;
  private workerIndex: Map<string, WorkerInfo> = new Map();
  private typeIndex: Map<WorkerType, Set<string>> = new Map();
  private stateIndex: Map<WorkerState, Set<string>> = new Map();
  private engineIndex: Map<string, Set<string>> = new Map();
  private operationIndex: Map<SupportedOperation, Set<string>> = new Map();

  constructor(storage?: WorkerStorage) {
    this.storage = storage ?? new InMemoryWorkerStorage();
  }

  /**
   * Register a new worker
   */
  async register(registration: WorkerRegistration): Promise<WorkerInfo> {
    const existing = await this.storage.load(registration.workerId);
    if (existing) {
      throw new Error(`Worker already registered: ${registration.workerId}`);
    }

    const now = new Date();
    const worker: WorkerInfo = {
      workerId: registration.workerId,
      workerName: registration.workerName,
      workerType: registration.workerType,
      engine: registration.engine,
      status: 'registering',
      currentJobId: null,
      maxConcurrentJobs: registration.maxConcurrentJobs,
      currentLoad: 0,
      cpuUsage: 0,
      memoryUsage: 0,
      startedAt: now,
      lastHeartbeat: now,
      version: '1.0.0',
      capabilities: registration.capabilities,
      supportedOperations: registration.supportedOperations,
      healthScore: 100,
      metadata: registration.metadata,
    };

    await this.storage.save(worker);
    this.updateIndexes(worker);

    return worker;
  }

  /**
   * Update worker information
   */
  async update(workerId: string, updates: Partial<WorkerInfo>): Promise<WorkerInfo | null> {
    const worker = await this.storage.load(workerId);
    if (!worker) return null;

    const updatedWorker: WorkerInfo = {
      ...worker,
      ...updates,
      workerId: worker.workerId, // Prevent ID change
    };

    await this.storage.save(updatedWorker);
    this.updateIndexes(updatedWorker);

    return updatedWorker;
  }

  /**
   * Unregister worker
   */
  async unregister(workerId: string): Promise<boolean> {
    const worker = await this.storage.load(workerId);
    if (!worker) return false;

    await this.storage.delete(workerId);
    this.removeFromIndexes(worker);

    return true;
  }

  /**
   * Get worker by ID
   */
  async getWorker(workerId: string): Promise<WorkerInfo | null> {
    return this.storage.load(workerId);
  }

  /**
   * Get all workers
   */
  async getWorkers(filters?: WorkerFilters): Promise<readonly WorkerInfo[]> {
    return this.storage.list(filters);
  }

  /**
   * Get workers by type
   */
  async getWorkersByType(type: WorkerType): Promise<readonly WorkerInfo[]> {
    const workerIds = this.typeIndex.get(type) ?? new Set();
    const workers: WorkerInfo[] = [];
    for (const id of workerIds) {
      const worker = await this.storage.load(id);
      if (worker) workers.push(worker);
    }
    return workers;
  }

  /**
   * Get workers by state
   */
  async getWorkersByState(state: WorkerState): Promise<readonly WorkerInfo[]> {
    const workerIds = this.stateIndex.get(state) ?? new Set();
    const workers: WorkerInfo[] = [];
    for (const id of workerIds) {
      const worker = await this.storage.load(id);
      if (worker) workers.push(worker);
    }
    return workers;
  }

  /**
   * Get workers by engine
   */
  async getWorkersByEngine(engine: string): Promise<readonly WorkerInfo[]> {
    const workerIds = this.engineIndex.get(engine) ?? new Set();
    const workers: WorkerInfo[] = [];
    for (const id of workerIds) {
      const worker = await this.storage.load(id);
      if (worker) workers.push(worker);
    }
    return workers;
  }

  /**
   * Get workers by operation
   */
  async getWorkersByOperation(operation: SupportedOperation): Promise<readonly WorkerInfo[]> {
    const workerIds = this.operationIndex.get(operation) ?? new Set();
    const workers: WorkerInfo[] = [];
    for (const id of workerIds) {
      const worker = await this.storage.load(id);
      if (worker) workers.push(worker);
    }
    return workers;
  }

  /**
   * Get available workers
   */
  async getAvailableWorkers(): Promise<readonly WorkerInfo[]> {
    return this.storage.list({ status: 'idle' });
  }

  /**
   * Get healthy workers
   */
  async getHealthyWorkers(minHealthScore: number = 50): Promise<readonly WorkerInfo[]> {
    return this.storage.list({ healthScoreMin: minHealthScore });
  }

  /**
   * Search workers
   */
  async searchWorkers(query: {
    workerType?: WorkerType;
    engine?: string;
    capabilities?: readonly string[];
    operation?: SupportedOperation;
    minHealthScore?: number;
    maxLoad?: number;
  }): Promise<readonly WorkerInfo[]> {
    let workers = await this.storage.list();

    if (query.workerType) {
      workers = workers.filter(w => w.workerType === query.workerType);
    }
    if (query.engine) {
      workers = workers.filter(w => w.engine === query.engine);
    }
    if (query.capabilities && query.capabilities.length > 0) {
      workers = workers.filter(w =>
        query.capabilities!.every(cap => w.capabilities.includes(cap)),
      );
    }
    if (query.operation) {
      workers = workers.filter(w =>
        w.supportedOperations.includes(query.operation!),
      );
    }
    if (query.minHealthScore !== undefined) {
      workers = workers.filter(w => w.healthScore >= query.minHealthScore!);
    }
    if (query.maxLoad !== undefined) {
      workers = workers.filter(w => w.currentLoad <= query.maxLoad!);
    }

    return workers;
  }

  /**
   * Get worker count
   */
  async getWorkerCount(): Promise<number> {
    const workers = await this.storage.list();
    return workers.length;
  }

  /**
   * Get worker count by state
   */
  async getWorkerCountByState(state: WorkerState): Promise<number> {
    const workerIds = this.stateIndex.get(state) ?? new Set();
    return workerIds.size;
  }

  /**
   * Update worker state
   */
  async updateState(workerId: string, newState: WorkerState): Promise<boolean> {
    const worker = await this.storage.load(workerId);
    if (!worker) return false;

    const oldState = worker.status;
    const updated = await this.update(workerId, { status: newState });

    if (updated) {
      this.updateStateIndex(workerId, oldState, newState);
    }

    return updated !== null;
  }

  /**
   * Update worker load
   */
  async updateLoad(workerId: string, load: number): Promise<boolean> {
    const worker = await this.update(workerId, { currentLoad: Math.min(100, Math.max(0, load)) });
    return worker !== null;
  }

  /**
   * Update heartbeat
   */
  async updateHeartbeat(workerId: string): Promise<boolean> {
    const worker = await this.update(workerId, { lastHeartbeat: new Date() });
    return worker !== null;
  }

  /**
   * Check if worker exists
   */
  async exists(workerId: string): Promise<boolean> {
    const worker = await this.storage.load(workerId);
    return worker !== null;
  }

  /**
   * Get workers with capacity
   */
  async getWorkersWithCapacity(): Promise<readonly WorkerInfo[]> {
    const workers = await this.storage.list();
    return workers.filter(w =>
      w.status === 'idle' &&
      w.currentLoad < 100 &&
      w.healthScore > 50,
    );
  }

  private updateIndexes(worker: WorkerInfo): void {
    // Type index
    if (!this.typeIndex.has(worker.workerType)) {
      this.typeIndex.set(worker.workerType, new Set());
    }
    this.typeIndex.get(worker.workerType)!.add(worker.workerId);

    // State index
    if (!this.stateIndex.has(worker.status)) {
      this.stateIndex.set(worker.status, new Set());
    }
    this.stateIndex.get(worker.status)!.add(worker.workerId);

    // Engine index
    if (!this.engineIndex.has(worker.engine)) {
      this.engineIndex.set(worker.engine, new Set());
    }
    this.engineIndex.get(worker.engine)!.add(worker.workerId);

    // Operation index
    for (const op of worker.supportedOperations) {
      if (!this.operationIndex.has(op)) {
        this.operationIndex.set(op, new Set());
      }
      this.operationIndex.get(op)!.add(worker.workerId);
    }
  }

  private removeFromIndexes(worker: WorkerInfo): void {
    this.typeIndex.get(worker.workerType)?.delete(worker.workerId);
    this.stateIndex.get(worker.status)?.delete(worker.workerId);
    this.engineIndex.get(worker.engine)?.delete(worker.workerId);

    for (const op of worker.supportedOperations) {
      this.operationIndex.get(op)?.delete(worker.workerId);
    }
  }

  private updateStateIndex(workerId: string, oldState: WorkerState, newState: WorkerState): void {
    this.stateIndex.get(oldState)?.delete(workerId);
    if (!this.stateIndex.has(newState)) {
      this.stateIndex.set(newState, new Set());
    }
    this.stateIndex.get(newState)!.add(workerId);
  }

  /**
   * Clear all workers
   */
  async clear(): Promise<void> {
    const workers = await this.storage.list();
    for (const worker of workers) {
      await this.storage.delete(worker.workerId);
    }
    this.workerIndex.clear();
    this.typeIndex.clear();
    this.stateIndex.clear();
    this.engineIndex.clear();
    this.operationIndex.clear();
  }
}

// ── Worker Utilities ────────────────────────────────────────────

/**
 * Create worker registration
 */
export function createWorkerRegistration(params: {
  workerId: string;
  workerName: string;
  workerType: Worker['workerType'];
  engine: string;
  maxConcurrentJobs?: number;
  capabilities?: readonly string[];
  supportedOperations?: readonly SupportedOperation[];
  metadata?: Partial<WorkerMetadata>;
}): WorkerRegistration {
  return {
    workerId: params.workerId,
    workerName: params.workerName,
    workerType: params.workerType,
    engine: params.engine,
    maxConcurrentJobs: params.maxConcurrentJobs ?? 5,
    capabilities: params.capabilities ?? [],
    supportedOperations: params.supportedOperations ?? [],
    metadata: params.metadata ?? {},
  };
}

type Worker = {
  workerType: WorkerType;
};
