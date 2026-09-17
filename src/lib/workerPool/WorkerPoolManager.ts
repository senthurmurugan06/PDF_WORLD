/**
 * Worker Pool Manager
 *
 * Main orchestrator for worker pool operations.
 * Coordinates all worker pool components and manages worker resources.
 */

import type {
  WorkerInfo,
  WorkerRegistration,
  WorkerHeartbeat,
  WorkerAllocationRequest,
  WorkerAllocationResult,
  WorkerPoolConfiguration,
  WorkerPoolStatistics,
  WorkerHealth,
  WorkerMetrics,
  LoadBalancingStrategy,
  ScalingAction,
} from './WorkerTypes';
import { DEFAULT_WORKER_POOL_CONFIG } from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';
import { WorkerAllocator } from './WorkerAllocator';
import { WorkerHealthManager } from './WorkerHealthManager';
import { WorkerLifecycleManager } from './WorkerLifecycleManager';
import { WorkerMonitor } from './WorkerMonitor';
import { WorkerScaler } from './WorkerScaler';
import { WorkerRecoveryManager } from './WorkerRecoveryManager';
import { HeartbeatService } from './HeartbeatService';
import { WorkerMetricsManager } from './WorkerMetrics';
import { WorkerEventEmitter } from './WorkerEvents';
import { WorkerLogger } from './WorkerLogger';

// ── Worker Pool Manager ─────────────────────────────────────────

export class WorkerPoolManager {
  private registry: WorkerRegistry;
  private allocator: WorkerAllocator;
  private healthManager: WorkerHealthManager;
  private lifecycleManager: WorkerLifecycleManager;
  private monitor: WorkerMonitor;
  private scaler: WorkerScaler;
  private recoveryManager: WorkerRecoveryManager;
  private heartbeatService: HeartbeatService;
  private metricsManager: WorkerMetricsManager;
  private eventEmitter: WorkerEventEmitter;
  private logger: WorkerLogger;
  private config: WorkerPoolConfiguration;

  constructor(config?: Partial<WorkerPoolConfiguration>) {
    this.config = { ...DEFAULT_WORKER_POOL_CONFIG, ...config };

    // Initialize components
    this.registry = new WorkerRegistry();
    this.allocator = new WorkerAllocator(this.registry, this.config);
    this.healthManager = new WorkerHealthManager(this.registry, this.config);
    this.lifecycleManager = new WorkerLifecycleManager(this.registry, this.config);
    this.monitor = new WorkerMonitor(this.registry, this.config);
    this.scaler = new WorkerScaler(this.registry, this.config);
    this.recoveryManager = new WorkerRecoveryManager(this.registry, this.lifecycleManager, this.config);
    this.heartbeatService = new HeartbeatService(this.registry, this.config);
    this.metricsManager = new WorkerMetricsManager(this.registry);
    this.eventEmitter = new WorkerEventEmitter();
    this.logger = new WorkerLogger();

    // Setup heartbeat callback
    this.heartbeatService.onMissingHeartbeat((workerId) => {
      this.handleMissingHeartbeat(workerId);
    });
  }

  /**
   * Start worker pool
   */
  start(): void {
    this.healthManager.startHealthMonitoring();
    this.heartbeatService.startMonitoring();
    this.monitor.startMonitoring();
    this.logger.info('Worker pool started');
  }

  /**
   * Stop worker pool
   */
  stop(): void {
    this.healthManager.stopHealthMonitoring();
    this.heartbeatService.stopMonitoring();
    this.monitor.stopMonitoring();
    this.logger.info('Worker pool stopped');
  }

  /**
   * Register worker
   */
  async registerWorker(registration: WorkerRegistration): Promise<WorkerInfo> {
    const worker = await this.lifecycleManager.registerWorker(registration);
    this.eventEmitter.emit({
      type: 'worker_registered',
      workerId: worker.workerId,
      data: { workerType: worker.workerType, engine: worker.engine },
    });
    this.logger.logRegistration(worker);
    return worker;
  }

  /**
   * Unregister worker
   */
  async unregisterWorker(workerId: string): Promise<boolean> {
    const success = await this.lifecycleManager.unregisterWorker(workerId);
    if (success) {
      this.eventEmitter.emit({
        type: 'worker_removed',
        workerId,
      });
      this.logger.logRemoval(workerId);
    }
    return success;
  }

  /**
   * Allocate worker for job
   */
  async allocateWorker(request: WorkerAllocationRequest): Promise<WorkerAllocationResult> {
    const result = await this.allocator.allocate(request);

    if (result.success && result.workerId) {
      this.eventEmitter.emit({
        type: 'worker_assigned',
        workerId: result.workerId,
        data: { jobId: request.jobId },
      });
      this.logger.logAssignment(result.workerId, request.jobId);
    } else {
      this.eventEmitter.emit({
        type: 'allocation_failed',
        workerId: '',
        data: { jobId: request.jobId, reason: result.reason },
      });
    }

    return result;
  }

  /**
   * Release worker from job
   */
  async releaseWorker(workerId: string, jobId: string, success: boolean): Promise<boolean> {
    const released = await this.allocator.release(workerId, jobId, success);

    if (released) {
      this.eventEmitter.emit({
        type: 'worker_released',
        workerId,
        data: { jobId, success },
      });
      this.logger.logRelease(workerId, jobId, success);
    }

    return released;
  }

  /**
   * Process heartbeat
   */
  async processHeartbeat(heartbeat: WorkerHeartbeat): Promise<void> {
    await this.heartbeatService.processHeartbeat(heartbeat);
    this.eventEmitter.emit({
      type: 'worker_heartbeat',
      workerId: heartbeat.workerId,
    });
  }

  /**
   * Pause worker
   */
  async pauseWorker(workerId: string): Promise<boolean> {
    const success = await this.lifecycleManager.pauseWorker(workerId);
    if (success) {
      this.eventEmitter.emit({
        type: 'worker_paused',
        workerId,
      });
    }
    return success;
  }

  /**
   * Resume worker
   */
  async resumeWorker(workerId: string): Promise<boolean> {
    const success = await this.lifecycleManager.resumeWorker(workerId);
    if (success) {
      this.eventEmitter.emit({
        type: 'worker_resumed',
        workerId,
      });
    }
    return success;
  }

  /**
   * Restart worker
   */
  async restartWorker(workerId: string): Promise<boolean> {
    const success = await this.lifecycleManager.restartWorker(workerId);
    if (success) {
      this.eventEmitter.emit({
        type: 'worker_restarted',
        workerId,
      });
    }
    return success;
  }

  /**
   * Drain worker
   */
  async drainWorker(workerId: string): Promise<boolean> {
    const success = await this.lifecycleManager.drainWorker(workerId);
    if (success) {
      this.eventEmitter.emit({
        type: 'worker_drained',
        workerId,
      });
    }
    return success;
  }

  /**
   * Get worker
   */
  async getWorker(workerId: string): Promise<WorkerInfo | null> {
    return this.registry.getWorker(workerId);
  }

  /**
   * Get all workers
   */
  async getWorkers(): Promise<readonly WorkerInfo[]> {
    return this.registry.getWorkers();
  }

  /**
   * Get available workers
   */
  async getAvailableWorkers(): Promise<readonly WorkerInfo[]> {
    return this.registry.getAvailableWorkers();
  }

  /**
   * Get worker health
   */
  async getWorkerHealth(workerId: string): Promise<WorkerHealth | null> {
    return this.healthManager.getWorkerHealth(workerId);
  }

  /**
   * Get worker metrics
   */
  async getWorkerMetrics(workerId: string): Promise<WorkerMetrics | null> {
    return this.metricsManager.getMetrics(workerId);
  }

  /**
   * Get pool statistics
   */
  async getStatistics(): Promise<WorkerPoolStatistics> {
    return this.monitor.getPoolStatistics();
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
    return this.healthManager.getHealthSummary();
  }

  /**
   * Scale up
   */
  async scaleUp(count: number): Promise<readonly WorkerInfo[]> {
    this.eventEmitter.emit({
      type: 'scaling_started',
      workerId: '',
      data: { action: 'scale_up', count },
    });

    const workers = await this.scaler.scaleUp(count);

    this.eventEmitter.emit({
      type: 'scaling_completed',
      workerId: '',
      data: { action: 'scale_up', count: workers.length },
    });

    this.logger.logScaling('scale_up', workers.length - count, workers.length);
    return workers;
  }

  /**
   * Scale down
   */
  async scaleDown(count: number): Promise<readonly string[]> {
    this.eventEmitter.emit({
      type: 'scaling_started',
      workerId: '',
      data: { action: 'scale_down', count },
    });

    const workerIds = await this.scaler.scaleDown(count);

    this.eventEmitter.emit({
      type: 'scaling_completed',
      workerId: '',
      data: { action: 'scale_down', count: workerIds.length },
    });

    this.logger.logScaling('scale_down', workerIds.length + count, workerIds.length);
    return workerIds;
  }

  /**
   * Evaluate scaling
   */
  async evaluateScaling(): Promise<ScalingAction> {
    return this.scaler.evaluateScaling();
  }

  /**
   * Recover worker
   */
  async recoverWorker(workerId: string): Promise<boolean> {
    const success = await this.recoveryManager.recoverWorker(workerId, 'Manual recovery');
    if (success) {
      this.eventEmitter.emit({
        type: 'worker_recovered',
        workerId,
      });
      this.logger.logRecovery(workerId, true);
    }
    return success;
  }

  /**
   * Auto restart workers
   */
  async autoRestartWorkers(): Promise<readonly string[]> {
    return this.recoveryManager.autoRestartWorkers();
  }

  /**
   * Subscribe to events
   */
  onEvent(listener: (event: import('./WorkerTypes').WorkerEvent) => void): () => void {
    return this.eventEmitter.onAny(listener);
  }

  /**
   * Get event history
   */
  getEventHistory(workerId?: string): readonly import('./WorkerTypes').WorkerEvent[] {
    return this.eventEmitter.getHistory(workerId);
  }

  /**
   * Get configuration
   */
  getConfiguration(): WorkerPoolConfiguration {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfiguration(config: Partial<WorkerPoolConfiguration>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Set load balancing strategy
   */
  setLoadBalancingStrategy(strategy: LoadBalancingStrategy): void {
    this.allocator.setLoadBalancingStrategy(strategy);
  }

  /**
   * Shutdown
   */
  async shutdown(): Promise<void> {
    this.stop();

    // Drain all workers
    const workers = await this.registry.getWorkers();
    for (const worker of workers) {
      await this.lifecycleManager.shutdownWorker(worker.workerId);
    }

    this.logger.info('Worker pool shut down');
  }

  private async handleMissingHeartbeat(workerId: string): Promise<void> {
    const worker = await this.registry.getWorker(workerId);
    if (!worker) return;

    // Mark as unhealthy
    await this.registry.updateState(workerId, 'unhealthy');

    // Attempt recovery if enabled
    if (this.config.autoRecover) {
      await this.recoveryManager.recoverWorker(workerId, 'Missing heartbeat');
    }

    this.logger.warn(`Missing heartbeat for worker: ${workerId}`);
  }
}

// ── Factory Function ────────────────────────────────────────────

/**
 * Create worker pool manager
 */
export function createWorkerPoolManager(
  config?: Partial<WorkerPoolConfiguration>,
): WorkerPoolManager {
  return new WorkerPoolManager(config);
}

/**
 * Get default configuration
 */
export function getDefaultConfiguration(): WorkerPoolConfiguration {
  return { ...DEFAULT_WORKER_POOL_CONFIG };
}
