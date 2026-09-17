/**
 * Execution Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createExecutionContext } from '../ExecutionContext';
import { ExecutionLifecycle } from '../ExecutionLifecycle';
import { WorkerCoordinator } from '../WorkerCoordinator';
import { ProgressTracker } from '../ProgressTracker';
import { RetryCoordinator } from '../RetryCoordinator';
import { ResourceManager } from '../ResourceManager';
import { CancellationManager } from '../CancellationManager';
import { TimeoutManager } from '../TimeoutManager';
import { ExecutionEventEmitter, createExecutionCreatedEvent, createExecutionCompletedEvent, formatExecutionEvent } from '../ExecutionEvents';
import { ExecutionLogger } from '../ExecutionLogger';

import { ExecutionManager, createExecutionManager } from '../ExecutionManager';
import {
  getPriorityWeight,
  compareExecutionPriority,
  isTerminalState,
  isActiveState,
  canPauseFromState,
  canResumeFromState,
  canCancelFromState,
  canRetryFromState,
  getStateLabel,
  getFailureTypeLabel,
} from '../ExecutionTypes';
import type { ExecutionRecord, ExecutionFileInfo } from '../ExecutionTypes';

// ── Mock Data ───────────────────────────────────────────────────

const createMockInputFile = (): ExecutionFileInfo => ({
  fileId: 'file-123',
  filename: 'test.pdf',
  mimeType: 'application/pdf',
  size: 1024,
  storagePath: 'uploads/test.pdf',
  hash: null,
});

const createMockExecutionRecord = (overrides?: Partial<ExecutionRecord>): ExecutionRecord => ({
  executionId: 'exec-123',
  jobId: 'job-123',
  pipelineId: null,
  userId: 'user-123',
  sessionId: 'session-123',
  state: 'created',
  previousState: null,
  stateChangedAt: new Date(),
  workerId: null,
  engineId: null,
  operation: 'word_to_pdf',
  priority: 'normal',
  retryCount: 0,
  maxRetries: 3,
  timeoutMs: 300000,
  createdAt: new Date(),
  startedAt: null,
  completedAt: null,
  failedAt: null,
  pausedAt: null,
  resumedAt: null,
  cancelledAt: null,
  error: null,
  progress: {
    overall: 0,
    stage: 0,
    stageName: 'created',
    currentWorker: null,
    currentEngine: null,
    elapsedTime: 0,
    estimatedRemainingTime: null,
    bytesProcessed: 0,
    totalBytes: 1024,
  },
  resources: {
    workerId: null,
    cpuReserved: false,
    memoryReserved: false,
    memoryReservedBytes: 0,
    timeoutMs: 300000,
    temporaryResources: [],
  },
  timing: {
    createdAt: new Date(),
    queuedAt: null,
    startedAt: null,
    allocatedAt: null,
    preparedAt: null,
    executingAt: null,
    uploadingAt: null,
    validatingAt: null,
    completedAt: null,
    failedAt: null,
    totalDurationMs: 0,
    queueDurationMs: 0,
    allocationDurationMs: 0,
    preparationDurationMs: 0,
    executionDurationMs: 0,
    uploadDurationMs: 0,
    validationDurationMs: 0,
  },
  retryHistory: [],
  stateHistory: [{ state: 'created', timestamp: new Date(), reason: 'Created', changedBy: 'user-123' }],
  ...overrides,
});

// ── ExecutionContext Tests ───────────────────────────────────────

describe('ExecutionContext', () => {
  it('should create execution context', () => {
    const context = createExecutionContext({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    expect(context.executionId).toContain('exec-');
    expect(context.jobId).toBe('job-123');
    expect(context.userId).toBe('user-123');
    expect(context.operation).toBe('word_to_pdf');
    expect(context.retryCount).toBe(0);
    expect(context.maxRetries).toBe(3);
  });

  it('should create immutable copy with updates', () => {
    const context = createExecutionContext({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const updated = context.withWorker('worker-123', 'engine-123');
    expect(updated.workerId).toBe('worker-123');
    expect(updated.engineId).toBe('engine-123');
    expect(context.workerId).toBeNull(); // Original unchanged
  });

  it('should check if cancelled', () => {
    const context = createExecutionContext({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    expect(context.isCancelled()).toBe(false);
    const cancelled = context.withCancellation('Test', 'user-123');
    expect(cancelled.isCancelled()).toBe(true);
  });

  it('should check if has retries left', () => {
    const context = createExecutionContext({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
      maxRetries: 2,
    });

    expect(context.hasRetriesLeft()).toBe(true);
    const retried = context.withRetry().withRetry();
    expect(retried.hasRetriesLeft()).toBe(false);
  });

  it('should convert to plain object', () => {
    const context = createExecutionContext({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const obj = context.toObject();
    expect(obj.executionId).toBe(context.executionId);
    expect(obj.jobId).toBe('job-123');
  });
});

// ── ExecutionLifecycle Tests ────────────────────────────────────

describe('ExecutionLifecycle', () => {
  let lifecycle: ExecutionLifecycle;

  beforeEach(() => {
    lifecycle = new ExecutionLifecycle();
  });

  it('should validate transitions', () => {
    expect(lifecycle.isValidTransition('created', 'waiting')).toBe(true);
    expect(lifecycle.isValidTransition('created', 'completed')).toBe(false);
    expect(lifecycle.isValidTransition('executing', 'completed')).toBe(false);
    expect(lifecycle.isValidTransition('executing', 'uploading_output')).toBe(true);
  });

  it('should get valid next states', () => {
    const states = lifecycle.getValidNextStates('created');
    expect(states).toContain('waiting');
    expect(states).toContain('cancelled');
  });

  it('should record transitions', () => {
    const entry = lifecycle.recordTransition('exec-123', 'created', 'waiting', 'Starting', 'user-123');
    expect(entry.state).toBe('waiting');
    expect(entry.reason).toBe('Starting');
  });

  it('should get state history', () => {
    lifecycle.recordTransition('exec-123', 'created', 'waiting', 'Starting', 'user-123');
    lifecycle.recordTransition('exec-123', 'waiting', 'allocating_worker', 'Allocating', 'user-123');

    const history = lifecycle.getStateHistory('exec-123');
    expect(history.length).toBe(2);
  });

  it('should check if terminal', () => {
    lifecycle.recordTransition('exec-123', 'created', 'completed', 'Done', 'user-123');
    expect(lifecycle.isTerminal('exec-123')).toBe(true);
  });

  it('should clear history', () => {
    lifecycle.recordTransition('exec-123', 'created', 'waiting', 'Starting', 'user-123');
    lifecycle.clearHistory('exec-123');
    expect(lifecycle.getStateHistory('exec-123').length).toBe(0);
  });
});

// ── WorkerCoordinator Tests ─────────────────────────────────────

describe('WorkerCoordinator', () => {
  let coordinator: WorkerCoordinator;

  beforeEach(() => {
    coordinator = new WorkerCoordinator();
  });

  it('should reserve worker', async () => {
    const result = await coordinator.reserveWorker({
      executionId: 'exec-123',
      jobId: 'job-123',
      operation: 'word_to_pdf',
      requiredCapabilities: ['word_to_pdf'],
      timeoutMs: 60000,
      priority: 'normal',
    });

    expect(result.success).toBe(true);
    expect(result.workerId).toBeDefined();
  });

  it('should release worker', async () => {
    await coordinator.reserveWorker({
      executionId: 'exec-123',
      jobId: 'job-123',
      operation: 'word_to_pdf',
      requiredCapabilities: ['word_to_pdf'],
      timeoutMs: 60000,
      priority: 'normal',
    });

    const released = await coordinator.releaseWorker('exec-123');
    expect(released).toBe(true);
  });

  it('should get reserved worker', async () => {
    await coordinator.reserveWorker({
      executionId: 'exec-123',
      jobId: 'job-123',
      operation: 'word_to_pdf',
      requiredCapabilities: ['word_to_pdf'],
      timeoutMs: 60000,
      priority: 'normal',
    });

    const worker = coordinator.getReservedWorker('exec-123');
    expect(worker).not.toBeNull();
  });

  it('should clear all reservations', async () => {
    await coordinator.reserveWorker({
      executionId: 'exec-123',
      jobId: 'job-123',
      operation: 'word_to_pdf',
      requiredCapabilities: ['word_to_pdf'],
      timeoutMs: 60000,
      priority: 'normal',
    });

    coordinator.clearAllReservations();
    expect(coordinator.getReservedWorkerCount()).toBe(0);
  });
});

// ── ProgressTracker Tests ───────────────────────────────────────

describe('ProgressTracker', () => {
  let tracker: ProgressTracker;

  beforeEach(() => {
    tracker = new ProgressTracker();
  });

  it('should initialize progress', () => {
    tracker.initialize('exec-123', 1024);
    const progress = tracker.getProgress('exec-123');
    expect(progress).not.toBeNull();
    expect(progress?.overall).toBe(0);
  });

  it('should update progress', () => {
    tracker.initialize('exec-123', 1024);
    tracker.update('exec-123', { overall: 50, stage: 50, stageName: 'executing' });

    const progress = tracker.getProgress('exec-123');
    expect(progress?.overall).toBe(50);
    expect(progress?.stageName).toBe('executing');
  });

  it('should update stage', () => {
    tracker.initialize('exec-123', 1024);
    tracker.updateStage('exec-123', 50, 'executing');

    const progress = tracker.getProgress('exec-123');
    expect(progress?.stage).toBe(50);
    expect(progress?.stageName).toBe('executing');
  });

  it('should mark completed', () => {
    tracker.initialize('exec-123', 1024);
    tracker.markCompleted('exec-123');

    const progress = tracker.getProgress('exec-123');
    expect(progress?.overall).toBe(100);
    expect(progress?.stageName).toBe('completed');
  });

  it('should get progress history', () => {
    tracker.initialize('exec-123', 1024);
    tracker.update('exec-123', { overall: 50 });
    tracker.update('exec-123', { overall: 100 });

    const history = tracker.getProgressHistory('exec-123');
    expect(history.length).toBe(3); // initial + 2 updates
  });

  it('should format progress', () => {
    tracker.initialize('exec-123', 1024);
    const formatted = tracker.formatProgress('exec-123');
    expect(formatted).toContain('Overall');
    expect(formatted).toContain('Stage');
  });
});

// ── RetryCoordinator Tests ──────────────────────────────────────

describe('RetryCoordinator', () => {
  let coordinator: RetryCoordinator;

  beforeEach(() => {
    coordinator = new RetryCoordinator({ maxRetries: 3 });
  });

  it('should check if can retry', () => {
    expect(coordinator.canRetry('exec-123', 0)).toBe(true);
    expect(coordinator.canRetry('exec-123', 2)).toBe(true);
    expect(coordinator.canRetry('exec-123', 3)).toBe(false);
  });

  it('should calculate retry delay', () => {
    const delay0 = coordinator.calculateRetryDelay(0);
    const delay1 = coordinator.calculateRetryDelay(1);
    const delay2 = coordinator.calculateRetryDelay(2);

    expect(delay1).toBeGreaterThan(delay0);
    expect(delay2).toBeGreaterThan(delay1);
  });

  it('should determine retry strategy', () => {
    const strategy1 = coordinator.determineRetryStrategy('worker_crash', 0, 'worker-1');
    expect(strategy1).toBe('retry_different_worker');

    const strategy2 = coordinator.determineRetryStrategy('engine_failure', 0, null);
    expect(strategy2).toBe('retry_same_engine');
  });

  it('should record retry', () => {
    const entry = coordinator.recordRetry('exec-123', 1, 'retry_same_worker', 'Test', 'worker-1', null);
    expect(entry.retryCount).toBe(1);
    expect(entry.strategy).toBe('retry_same_worker');
  });

  it('should get retry history', () => {
    coordinator.recordRetry('exec-123', 1, 'retry_same_worker', 'Test', 'worker-1', null);
    coordinator.recordRetry('exec-123', 2, 'retry_different_worker', 'Test 2', 'worker-2', null);

    const history = coordinator.getRetryHistory('exec-123');
    expect(history.length).toBe(2);
  });

  it('should get retry statistics', () => {
    coordinator.recordRetry('exec-123', 1, 'retry_same_worker', 'Test', 'worker-1', null);
    coordinator.recordRetry('exec-456', 1, 'retry_different_worker', 'Test', 'worker-2', null);

    const stats = coordinator.getRetryStatistics();
    expect(stats.totalRetries).toBe(2);
    expect(stats.retriesByStrategy.retry_same_worker).toBe(1);
  });
});

// ── ResourceManager Tests ───────────────────────────────────────

describe('ResourceManager', () => {
  let manager: ResourceManager;

  beforeEach(() => {
    manager = new ResourceManager({ maxMemoryBytes: 1024 * 1024 }); // 1MB
  });

  it('should allocate resources', () => {
    const allocation = manager.allocate('exec-123', 'worker-1', 512 * 1024);
    expect(allocation).not.toBeNull();
    expect(allocation?.memoryReservedBytes).toBe(512 * 1024);
  });

  it('should release resources', () => {
    manager.allocate('exec-123', 'worker-1', 512 * 1024);
    const released = manager.release('exec-123');
    expect(released).toBe(true);
  });

  it('should check if resources available', () => {
    expect(manager.hasResourcesAvailable(512 * 1024)).toBe(true);
    manager.allocate('exec-123', 'worker-1', 768 * 1024);
    expect(manager.hasResourcesAvailable(512 * 1024)).toBe(false);
  });

  it('should get available memory', () => {
    expect(manager.getAvailableMemory()).toBe(1024 * 1024);
    manager.allocate('exec-123', 'worker-1', 512 * 1024);
    expect(manager.getAvailableMemory()).toBe(512 * 1024);
  });

  it('should get utilization', () => {
    manager.allocate('exec-123', 'worker-1', 512 * 1024);
    expect(manager.getUtilization()).toBe(50);
  });

  it('should clear all allocations', () => {
    manager.allocate('exec-123', 'worker-1', 512 * 1024);
    manager.clearAllAllocations();
    expect(manager.getAllocationCount()).toBe(0);
  });
});

// ── CancellationManager Tests ───────────────────────────────────

describe('CancellationManager', () => {
  let manager: CancellationManager;

  beforeEach(() => {
    manager = new CancellationManager();
  });

  it('should create token', () => {
    const token = manager.createToken('exec-123');
    expect(token.isCancelled).toBe(false);
  });

  it('should cancel execution', () => {
    manager.createToken('exec-123');
    const token = manager.cancel('exec-123', 'Test', 'user-123');
    expect(token?.isCancelled).toBe(true);
    expect(token?.reason).toBe('Test');
  });

  it('should check if cancelled', () => {
    manager.createToken('exec-123');
    expect(manager.isCancelled('exec-123')).toBe(false);
    manager.cancel('exec-123', 'Test', 'user-123');
    expect(manager.isCancelled('exec-123')).toBe(true);
  });

  it('should register cancellation callback', () => {
    manager.createToken('exec-123');
    const callback = vi.fn();
    manager.onCancellation('exec-123', callback);

    manager.cancel('exec-123', 'Test', 'user-123');
    expect(callback).toHaveBeenCalled();
  });

  it('should clear token', () => {
    manager.createToken('exec-123');
    manager.clearToken('exec-123');
    expect(manager.getToken('exec-123')).toBeNull();
  });

  it('should get cancellation count', () => {
    manager.createToken('exec-123');
    manager.createToken('exec-456');
    manager.cancel('exec-123', 'Test', 'user-123');

    expect(manager.getCancellationCount()).toBe(1);
  });
});

// ── TimeoutManager Tests ────────────────────────────────────────

describe('TimeoutManager', () => {
  let manager: TimeoutManager;

  beforeEach(() => {
    manager = new TimeoutManager({ executionTimeoutMs: 60000 });
  });

  it('should start timeout', () => {
    const entry = manager.startTimeout('exec-123', 'execution', 60000, () => {});
    expect(entry.timeoutType).toBe('execution');
    expect(entry.timeoutMs).toBe(60000);
  });

  it('should cancel timeout', () => {
    manager.startTimeout('exec-123', 'execution', 60000, () => {});
    const cancelled = manager.cancelTimeout('exec-123', 'execution');
    expect(cancelled).toBe(true);
  });

  it('should get timeout entry', () => {
    manager.startTimeout('exec-123', 'execution', 60000, () => {});
    const entry = manager.getTimeoutEntry('exec-123', 'execution');
    expect(entry).not.toBeNull();
  });

  it('should get remaining time', () => {
    manager.startTimeout('exec-123', 'execution', 60000, () => {});
    const remaining = manager.getRemainingTime('exec-123', 'execution');
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(60000);
  });

  it('should get timeout statistics', () => {
    manager.startTimeout('exec-123', 'execution', 60000, () => {});
    manager.startTimeout('exec-123', 'worker', 30000, () => {});

    const stats = manager.getTimeoutStatistics();
    expect(stats.totalTimeouts).toBe(2);
    expect(stats.timeoutsByType.execution).toBe(1);
  });
});

// ── ExecutionEventEmitter Tests ─────────────────────────────────

describe('ExecutionEventEmitter', () => {
  let emitter: ExecutionEventEmitter;

  beforeEach(() => {
    emitter = new ExecutionEventEmitter();
  });

  it('should emit events', () => {
    const listener = vi.fn();
    emitter.on('execution_created', listener);

    emitter.emit(createExecutionCreatedEvent('exec-123', 'job-123'));

    expect(listener).toHaveBeenCalled();
  });

  it('should unsubscribe from events', () => {
    const listener = vi.fn();
    const unsub = emitter.on('execution_created', listener);

    emitter.emit(createExecutionCreatedEvent('exec-123', 'job-123'));
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    emitter.emit(createExecutionCreatedEvent('exec-456', 'job-456'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should track event history', () => {
    emitter.emit(createExecutionCreatedEvent('exec-1', 'job-1'));
    emitter.emit(createExecutionCompletedEvent('exec-2', 'job-2'));

    const history = emitter.getHistory();
    expect(history.length).toBe(2);
  });

  it('should subscribe to all events', () => {
    const listener = vi.fn();
    emitter.onAny(listener);

    emitter.emit(createExecutionCreatedEvent('exec-1', 'job-1'));
    emitter.emit(createExecutionCompletedEvent('exec-2', 'job-2'));

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('should format event', () => {
    const event = createExecutionCreatedEvent('exec-123', 'job-123');
    const formatted = formatExecutionEvent(event);
    expect(formatted).toContain('execution_created');
    expect(formatted).toContain('exec-123');
  });
});

// ── ExecutionLogger Tests ───────────────────────────────────────

describe('ExecutionLogger', () => {
  let logger: ExecutionLogger;

  beforeEach(() => {
    logger = new ExecutionLogger({ minLevel: 'debug' });
  });

  it('should log execution start', () => {
    logger.logExecutionStart('exec-123', 'job-123', 'word_to_pdf');
    // No error means success
  });

  it('should log execution end', () => {
    logger.logExecutionEnd('exec-123', 'job-123', true, 5000);
    // No error means success
  });

  it('should record audit entry', () => {
    logger.recordAudit({
      executionId: 'exec-123',
      jobId: 'job-123',
      action: 'EXECUTION_STARTED',
      userId: 'user-123',
    });

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('EXECUTION_STARTED');
  });

  it('should format audit entry', () => {
    const entry = {
      entryId: 'audit-123',
      executionId: 'exec-123',
      jobId: 'job-123',
      action: 'EXECUTION_STARTED' as const,
      userId: 'user-123',
      timestamp: new Date(),
      details: {},
    };

    const formatted = logger.formatAuditEntry(entry);
    expect(formatted).toContain('EXECUTION_STARTED');
    expect(formatted).toContain('exec-123');
  });

  it('should generate audit report', () => {
    logger.recordAudit({
      executionId: 'exec-123',
      jobId: 'job-123',
      action: 'EXECUTION_STARTED',
      userId: 'user-123',
    });

    const report = logger.generateAuditReport();
    expect(report).toContain('Audit Report');
    expect(report).toContain('EXECUTION_STARTED');
  });
});

// ── ExecutionManager Tests ──────────────────────────────────────

describe('ExecutionManager', () => {
  let manager: ExecutionManager;

  beforeEach(() => {
    manager = createExecutionManager();
  });

  it('should create execution manager', () => {
    expect(manager).toBeDefined();
  });

  it('should start execution', async () => {
    const record = await manager.startExecution({
      jobId: 'job-123',
      pipelineId: null,
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    expect(record.executionId).toContain('exec-');
    expect(record.jobId).toBe('job-123');
    expect(record.state).toBe('created');
  });

  it('should get execution', async () => {
    const record = await manager.startExecution({
      jobId: 'job-123',
      pipelineId: null,
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const retrieved = manager.getExecution(record.executionId);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.executionId).toBe(record.executionId);
  });

  it('should get execution status', async () => {
    const record = await manager.startExecution({
      jobId: 'job-123',
      pipelineId: null,
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const status = manager.getExecutionStatus(record.executionId);
    expect(status).toBe('created');
  });

  it('should cancel execution', async () => {
    const record = await manager.startExecution({
      jobId: 'job-123',
      pipelineId: null,
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const cancelled = await manager.cancelExecution(record.executionId, 'Test', 'user-123');
    expect(cancelled).toBe(true);
  });

  it('should get execution metrics', async () => {
    const metrics = manager.getExecutionMetrics();
    expect(metrics.totalExecutions).toBe(0);
  });

  it('should subscribe to events', () => {
    const listener = vi.fn();
    manager.onEvent(listener);
    // No error means success
  });

  it('should get health status', async () => {
    const health = await manager.getHealthStatus();
    expect(health.status).toBe('healthy');
    expect(health.activeExecutions).toBe(0);
  });
});

// ── Type Utilities Tests ────────────────────────────────────────

describe('Type Utilities', () => {
  it('should get priority weight', () => {
    expect(getPriorityWeight('system')).toBe(5);
    expect(getPriorityWeight('urgent')).toBe(4);
    expect(getPriorityWeight('high')).toBe(3);
    expect(getPriorityWeight('normal')).toBe(2);
    expect(getPriorityWeight('low')).toBe(1);
  });

  it('should compare execution priorities', () => {
    const record1 = createMockExecutionRecord({ priority: 'high', createdAt: new Date('2024-01-01') });
    const record2 = createMockExecutionRecord({ priority: 'normal', createdAt: new Date('2024-01-02') });

    const comparison = compareExecutionPriority(record1, record2);
    expect(comparison).toBeLessThan(0); // record1 should come first
  });

  it('should check if state is terminal', () => {
    expect(isTerminalState('completed')).toBe(true);
    expect(isTerminalState('failed')).toBe(true);
    expect(isTerminalState('cancelled')).toBe(true);
    expect(isTerminalState('timeout')).toBe(true);
    expect(isTerminalState('executing')).toBe(false);
  });

  it('should check if state is active', () => {
    expect(isActiveState('created')).toBe(true);
    expect(isActiveState('executing')).toBe(true);
    expect(isActiveState('completed')).toBe(false);
    expect(isActiveState('failed')).toBe(false);
  });

  it('should check if can pause from state', () => {
    expect(canPauseFromState('executing')).toBe(true);
    expect(canPauseFromState('uploading_output')).toBe(true);
    expect(canPauseFromState('completed')).toBe(false);
  });

  it('should check if can resume from state', () => {
    expect(canResumeFromState('paused')).toBe(true);
    expect(canResumeFromState('executing')).toBe(false);
  });

  it('should check if can cancel from state', () => {
    expect(canCancelFromState('executing')).toBe(true);
    expect(canCancelFromState('completed')).toBe(false);
    expect(canCancelFromState('cancelled')).toBe(false);
  });

  it('should check if can retry from state', () => {
    expect(canRetryFromState('failed')).toBe(true);
    expect(canRetryFromState('timeout')).toBe(true);
    expect(canRetryFromState('completed')).toBe(false);
  });

  it('should get state label', () => {
    expect(getStateLabel('created')).toBe('Created');
    expect(getStateLabel('executing')).toBe('Executing');
    expect(getStateLabel('completed')).toBe('Completed');
  });

  it('should get failure type label', () => {
    expect(getFailureTypeLabel('worker_crash')).toBe('Worker Crash');
    expect(getFailureTypeLabel('engine_failure')).toBe('Engine Failure');
    expect(getFailureTypeLabel('timeout')).toBe('Timeout');
  });
});
