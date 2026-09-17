/**
 * Worker Lifecycle Manager
 *
 * Manages worker lifecycle from registration to shutdown.
 */

import type {
  WorkerInfo,
  WorkerState,
  WorkerRegistration,
  WorkerPoolConfiguration,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';
import { canAcceptJobs, getWorkerStateName } from './WorkerTypes';

// ── Lifecycle Manager ───────────────────────────────────────────

export class WorkerLifecycleManager {
  private registry: WorkerRegistry;
  private lifecycleHistory: Map<string, { state: WorkerState; timestamp: Date }[]> = new Map();

  constructor(registry: WorkerRegistry, _config: WorkerPoolConfiguration) {
    this.registry = registry;
  }

  /**
   * Register new worker
   */
  async registerWorker(registration: WorkerRegistration): Promise<WorkerInfo> {
    // Check if worker already exists
    const existing = await this.registry.getWorker(registration.workerId);
    if (existing) {
      throw new Error(`Worker already registered: ${registration.workerId}`);
    }

    // Register worker
    const worker = await this.registry.register(registration);

    // Update state to idle
    await this.registry.updateState(worker.workerId, 'idle');

    // Track lifecycle
    this.recordLifecycleEvent(worker.workerId, 'registering');
    this.recordLifecycleEvent(worker.workerId, 'idle');

    return worker;
  }

  /**
   * Unregister worker
   */
  async unregisterWorker(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    // Update state to stopped
    await this.registry.updateState(workerId, 'stopped');

    // Unregister
    const success = await this.registry.unregister(workerId);

    if (success) {
      this.recordLifecycleEvent(workerId, 'stopped');
    }

    return success;
  }

  /**
   * Pause worker
   */
  async pauseWorker(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    if (worker.status !== 'idle' && worker.status !== 'busy') {
      return false;
    }

    await this.registry.updateState(workerId, 'paused');
    this.recordLifecycleEvent(workerId, 'paused');

    return true;
  }

  /**
   * Resume worker
   */
  async resumeWorker(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    if (worker.status !== 'paused') {
      return false;
    }

    const newState: WorkerState = worker.currentJobId ? 'busy' : 'idle';
    await this.registry.updateState(workerId, newState);
    this.recordLifecycleEvent(workerId, newState);

    return true;
  }

  /**
   * Restart worker
   */
  async restartWorker(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    await this.registry.updateState(workerId, 'restarting');
    this.recordLifecycleEvent(workerId, 'restarting');

    // Simulate restart - in real implementation, this would restart the worker process
    await this.registry.updateState(workerId, 'idle');
    this.recordLifecycleEvent(workerId, 'idle');

    return true;
  }

  /**
   * Drain worker
   */
  async drainWorker(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    await this.registry.updateState(workerId, 'draining');
    this.recordLifecycleEvent(workerId, 'draining');

    return true;
  }

  /**
   * Shutdown worker
   */
  async shutdownWorker(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    await this.registry.updateState(workerId, 'shutdown');
    this.recordLifecycleEvent(workerId, 'shutdown');

    // Remove worker after shutdown
    await this.registry.unregister(workerId);

    return true;
  }

  /**
   * Get worker state
   */
  async getWorkerState(workerId: string): Promise<WorkerState | null> {
    const worker = await this.registry.getWorker(workerId);
    return worker?.status ?? null;
  }

  /**
   * Get lifecycle history
   */
  getLifecycleHistory(workerId: string): readonly { state: WorkerState; timestamp: Date }[] {
    return this.lifecycleHistory.get(workerId) ?? [];
  }

  /**
   * Check if worker can accept jobs
   */
  async canAcceptJobs(workerId: string): Promise<boolean> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return false;

    return canAcceptJobs(worker);
  }

  /**
   * Get workers by state
   */
  async getWorkersByState(state: WorkerState): Promise<readonly WorkerInfo[]> {
    return this.registry.getWorkersByState(state);
  }

  /**
   * Get idle workers
   */
  async getIdleWorkers(): Promise<readonly WorkerInfo[]> {
    return this.registry.getWorkersByState('idle');
  }

  /**
   * Get busy workers
   */
  async getBusyWorkers(): Promise<readonly WorkerInfo[]> {
    return this.registry.getWorkersByState('busy');
  }

  /**
   * Get workers ready for shutdown
   */
  async getWorkersForShutdown(): Promise<readonly WorkerInfo[]> {
    const workers = await this.registry.getWorkers();
    return workers.filter(w =>
      w.status === 'idle' &&
      w.currentLoad === 0 &&
      w.currentJobId === null,
    );
  }

  private recordLifecycleEvent(workerId: string, state: WorkerState): void {
    const history = this.lifecycleHistory.get(workerId) ?? [];
    history.push({
      state,
      timestamp: new Date(),
    });

    // Keep only last 100 events
    if (history.length > 100) {
      history.shift();
    }

    this.lifecycleHistory.set(workerId, history);
  }
}

// ── Lifecycle Utilities ─────────────────────────────────────────

/**
 * Get lifecycle state name
 */
export { getWorkerStateName as getLifecycleStateName };

/**
 * Check if state is terminal
 */
export function isTerminalState(state: WorkerState): boolean {
  const terminalStates: WorkerState[] = ['stopped', 'shutdown', 'failed'];
  return terminalStates.includes(state);
}

/**
 * Check if state is active
 */
export function isActiveState(state: WorkerState): boolean {
  const activeStates: WorkerState[] = ['idle', 'busy', 'registering', 'restarting'];
  return activeStates.includes(state);
}

/**
 * Check if state can transition to another state
 */
export function canTransition(from: WorkerState, to: WorkerState): boolean {
  const transitions: Record<WorkerState, WorkerState[]> = {
    registering: ['idle', 'failed'],
    idle: ['busy', 'paused', 'draining', 'failed', 'shutdown'],
    busy: ['idle', 'paused', 'draining', 'failed', 'shutdown'],
    paused: ['idle', 'shutdown'],
    draining: ['idle', 'stopped', 'shutdown'],
    unhealthy: ['idle', 'restarting', 'failed', 'shutdown'],
    failed: ['restarting', 'shutdown'],
    restarting: ['idle', 'failed'],
    stopped: ['registering'],
    shutdown: [],
  };

  return transitions[from]?.includes(to) ?? false;
}
