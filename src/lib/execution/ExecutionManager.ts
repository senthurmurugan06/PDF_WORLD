/**
 * Execution Manager
 *
 * Main orchestrator for the Enterprise Execution Manager.
 * Coordinates all execution components and manages job lifecycle.
 */

import type {
  ExecutionRecord,
  ExecutionState,
  ExecutionProgress,
  ExecutionMetrics,
  StartExecutionRequest,
  ExecutionResult,
  ExecutionConfiguration,
} from './ExecutionTypes';
import { ExecutionCoordinator } from './ExecutionCoordinator';
import { ExecutionEventEmitter } from './ExecutionEvents';
import { ExecutionLogger } from './ExecutionLogger';
import { ExecutionMetricsManager } from './ExecutionMetrics';

// ── Default Configuration ───────────────────────────────────────

const DEFAULT_CONFIGURATION: ExecutionConfiguration = {
  maxConcurrentExecutions: 10,
  defaultTimeoutMs: 300000, // 5 minutes
  maxRetries: 3,
  retryBackoffMs: 1000,
  retryMaxBackoffMs: 30000,
  heartbeatIntervalMs: 30000,
  progressUpdateIntervalMs: 5000,
  cleanupIntervalMs: 60000,
  timeouts: {
    workerTimeoutMs: 60000,
    executionTimeoutMs: 300000,
    stageTimeoutMs: 120000,
    storageTimeoutMs: 60000,
    validationTimeoutMs: 60000,
  },
  resources: {
    defaultMemoryBytes: 256 * 1024 * 1024, // 256MB
    maxMemoryBytes: 1024 * 1024 * 1024, // 1GB
    cpuReservationEnabled: true,
  },
};

// ── Execution Manager ───────────────────────────────────────────

export class ExecutionManager {
  private coordinator: ExecutionCoordinator;
  private eventEmitter: ExecutionEventEmitter;
  private logger: ExecutionLogger;
  private metricsManager: ExecutionMetricsManager;
  private config: ExecutionConfiguration;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor(config?: Partial<ExecutionConfiguration>) {
    this.config = { ...DEFAULT_CONFIGURATION, ...config };

    this.coordinator = new ExecutionCoordinator(this.config);
    this.eventEmitter = new ExecutionEventEmitter();
    this.logger = new ExecutionLogger();
    this.metricsManager = new ExecutionMetricsManager();
  }

  /**
   * Start execution manager
   */
  start(): void {
    // Start heartbeat
    this.heartbeatTimer = setInterval(() => {
      this.heartbeat();
    }, this.config.heartbeatIntervalMs);

    // Start cleanup
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupIntervalMs);

    this.logger.info('Execution manager started');
  }

  /**
   * Stop execution manager
   */
  stop(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }

    this.logger.info('Execution manager stopped');
  }

  /**
   * Start execution
   */
  async startExecution(request: StartExecutionRequest): Promise<ExecutionRecord> {
    return this.coordinator.startExecution(request);
  }

  /**
   * Execute job
   */
  async executeJob(executionId: string): Promise<ExecutionResult> {
    return this.coordinator.executeJob(executionId);
  }

  /**
   * Pause execution
   */
  async pauseExecution(executionId: string): Promise<boolean> {
    return this.coordinator.pauseExecution(executionId);
  }

  /**
   * Resume execution
   */
  async resumeExecution(executionId: string): Promise<boolean> {
    return this.coordinator.resumeExecution(executionId);
  }

  /**
   * Cancel execution
   */
  async cancelExecution(executionId: string, reason: string, userId: string): Promise<boolean> {
    return this.coordinator.cancelExecution(executionId, reason, userId);
  }

  /**
   * Retry execution
   */
  async retryExecution(executionId: string): Promise<boolean> {
    return this.coordinator.retryExecution(executionId);
  }

  /**
   * Get execution
   */
  getExecution(executionId: string): ExecutionRecord | null {
    return this.coordinator.getExecution(executionId);
  }

  /**
   * Get execution status
   */
  getExecutionStatus(executionId: string): ExecutionState | null {
    return this.coordinator.getExecutionStatus(executionId);
  }

  /**
   * Get execution progress
   */
  getExecutionProgress(executionId: string): ExecutionProgress | null {
    return this.coordinator.getExecutionProgress(executionId);
  }

  /**
   * Get execution metrics
   */
  getExecutionMetrics(): ExecutionMetrics {
    return this.coordinator.getExecutionMetrics();
  }

  /**
   * Get all executions
   */
  getAllExecutions(): readonly ExecutionRecord[] {
    return this.coordinator.getAllExecutions();
  }

  /**
   * Get active executions
   */
  getActiveExecutions(): readonly ExecutionRecord[] {
    return this.coordinator.getActiveExecutions();
  }

  /**
   * Subscribe to events
   */
  onEvent(listener: (event: import('./ExecutionTypes').ExecutionEvent) => void): () => void {
    return this.eventEmitter.onAny(listener);
  }

  /**
   * Get event history
   */
  getEventHistory(type?: import('./ExecutionTypes').ExecutionEventType): readonly import('./ExecutionTypes').ExecutionEvent[] {
    return this.eventEmitter.getHistory(type);
  }

  /**
   * Get audit log
   */
  getAuditLog(options?: {
    executionId?: string;
    userId?: string;
    limit?: number;
  }): readonly import('./ExecutionLogger').AuditEntry[] {
    return this.logger.getAuditLog(options);
  }

  /**
   * Get health status
   */
  async getHealthStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'critical';
    activeExecutions: number;
    maxConcurrent: number;
    metrics: ExecutionMetrics;
  }> {
    const metrics = this.metricsManager.getMetrics();
    const activeExecutions = this.coordinator.getActiveExecutions().length;

    let status: 'healthy' | 'degraded' | 'critical' = 'healthy';
    if (metrics.failureRate > 50) status = 'degraded';
    if (activeExecutions >= this.config.maxConcurrentExecutions) status = 'critical';

    return {
      status,
      activeExecutions,
      maxConcurrent: this.config.maxConcurrentExecutions,
      metrics,
    };
  }

  /**
   * Heartbeat
   */
  private heartbeat(): void {
    // Check for timed out executions
    const activeExecutions = this.coordinator.getActiveExecutions();
    for (const execution of activeExecutions) {
      const elapsed = Date.now() - execution.createdAt.getTime();
      if (elapsed > execution.timeoutMs) {
        this.coordinator.cancelExecution(execution.executionId, 'Heartbeat timeout', 'system');
      }
    }
  }

  /**
   * Cleanup
   */
  private cleanup(): void {
    // Clean up completed executions older than 1 hour
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const allExecutions = this.coordinator.getAllExecutions();

    for (const execution of allExecutions) {
      if (execution.completedAt && execution.completedAt.getTime() < oneHourAgo) {
        // In real implementation, would remove from storage
      }
    }
  }

  /**
   * Shutdown
   */
  async shutdown(): Promise<void> {
    this.stop();
    this.logger.info('Execution manager shut down');
  }
}

// ── Factory Function ────────────────────────────────────────────

/**
 * Create execution manager
 */
export function createExecutionManager(config?: Partial<ExecutionConfiguration>): ExecutionManager {
  return new ExecutionManager(config);
}

/**
 * Get default configuration
 */
export function getDefaultExecutionConfiguration(): ExecutionConfiguration {
  return { ...DEFAULT_CONFIGURATION };
}
