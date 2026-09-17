/**
 * Job Queue Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { QueueRegistry } from '../QueueRegistry';
import { QueueScheduler } from '../QueueScheduler';
import { QueueDispatcher } from '../QueueDispatcher';
import { RetryManager } from '../RetryManager';
import { DeadLetterManager } from '../DeadLetterManager';

import { QueueEventEmitter, formatQueueEvent } from '../QueueEvents';
import { QueueLogger, formatAuditEntry } from '../QueueLogger';
import { QueueMetricsManager, formatMetrics, formatStatistics } from '../QueueMetrics';
import { JobQueueManager, createJobQueueManager } from '../JobQueueManager';
import {
  DEFAULT_RETRY_CONFIGURATION,
  getPriorityWeight,
  compareJobPriority,
  canDispatchJob,
  isTerminalState,
  isActiveState,
  getJobDuration,
  getJobWaitTime,
} from '../QueueTypes';
import type { QueueJob, QueueMetrics, QueueStatistics } from '../QueueTypes';

// ── Mock Data ───────────────────────────────────────────────────

const createMockJob = (overrides?: Partial<QueueJob>): QueueJob => ({
  jobId: 'job-123',
  userId: 'user-123',
  sessionId: 'session-123',
  operation: 'word_to_pdf',
  inputFile: {
    fileName: 'test.docx',
    fileSize: 1024,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileExtension: '.docx',
    storageKey: 'uploads/test.docx',
  },
  outputFormat: 'pdf',
  priority: 'normal',
  queueName: 'main',
  status: 'queued',
  retryCount: 0,
  maxRetries: 3,
  scheduledTime: null,
  createdAt: new Date(),
  queuedAt: new Date(),
  startedAt: null,
  completedAt: null,
  failureReason: null,
  selectedEngine: null,
  estimatedDuration: 0,
  reservationToken: null,
  metadata: {},
  retryHistory: [],
  stateHistory: [{ state: 'created', timestamp: new Date() }],
  ...overrides,
});

const createMockInputFile = () => ({
  fileName: 'test.docx',
  fileSize: 1024,
  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  fileExtension: '.docx',
  storageKey: 'uploads/test.docx',
});

// ── QueueRegistry Tests ─────────────────────────────────────────

describe('QueueRegistry', () => {
  let registry: QueueRegistry;

  beforeEach(() => {
    registry = new QueueRegistry();
  });

  it('should enqueue job', async () => {
    const job = createMockJob();
    const success = await registry.enqueue('main', job);
    expect(success).toBe(true);
  });

  it('should dequeue job', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const dequeued = await registry.dequeue('main');
    expect(dequeued).not.toBeNull();
    expect(dequeued?.jobId).toBe('job-123');
  });

  it('should peek at job', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const peeked = await registry.peek('main');
    expect(peeked).not.toBeNull();
    expect(peeked?.jobId).toBe('job-123');
  });

  it('should get job by ID', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const retrieved = await registry.getJob('job-123');
    expect(retrieved).not.toBeNull();
    expect(retrieved?.jobId).toBe('job-123');
  });

  it('should update job', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const updated = await registry.updateJob('job-123', { status: 'processing' });
    expect(updated?.status).toBe('processing');
  });

  it('should move job to different queue', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const moved = await registry.moveJob('job-123', 'completed');
    expect(moved).toBe(true);

    const retrieved = await registry.getJob('job-123');
    expect(retrieved?.queueName).toBe('completed');
  });

  it('should delete job', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const deleted = await registry.deleteJob('job-123');
    expect(deleted).toBe(true);

    const retrieved = await registry.getJob('job-123');
    expect(retrieved).toBeNull();
  });

  it('should get queue length', async () => {
    const job1 = createMockJob({ jobId: 'job-1' });
    const job2 = createMockJob({ jobId: 'job-2' });
    await registry.enqueue('main', job1);
    await registry.enqueue('main', job2);

    const length = await registry.getQueueLength('main');
    expect(length).toBe(2);
  });

  it('should get queue state', () => {
    const state = registry.getQueueState('main');
    expect(state).toBe('active');
  });

  it('should set queue state', () => {
    registry.setQueueState('main', 'paused');
    const state = registry.getQueueState('main');
    expect(state).toBe('paused');
  });

  it('should get queue info', async () => {
    const info = await registry.getQueueInfo('main');
    expect(info).not.toBeNull();
    expect(info?.name).toBe('main');
  });

  it('should get all queues info', async () => {
    const infos = await registry.getAllQueuesInfo();
    expect(infos.length).toBeGreaterThan(0);
  });

  it('should check if job exists', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const exists = await registry.jobExists('job-123');
    expect(exists).toBe(true);
  });

  it('should clear queue', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    await registry.clearQueue('main');
    const length = await registry.getQueueLength('main');
    expect(length).toBe(0);
  });
});

// ── QueueScheduler Tests ────────────────────────────────────────

describe('QueueScheduler', () => {
  let registry: QueueRegistry;
  let scheduler: QueueScheduler;

  beforeEach(() => {
    registry = new QueueRegistry();
    scheduler = new QueueScheduler(registry);
  });

  it('should schedule job', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const scheduled = await scheduler.scheduleJob('job-123', new Date(Date.now() + 60000));
    expect(scheduled).toBe(true);
  });

  it('should delay job', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const delayed = await scheduler.delayJob('job-123', 30000);
    expect(delayed).toBe(true);
  });

  it('should get scheduled jobs', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);
    await scheduler.scheduleJob('job-123', new Date(Date.now() + 60000));

    const scheduled = scheduler.getScheduledJobs();
    expect(scheduled.length).toBe(1);
  });

  it('should cancel schedule', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);
    await scheduler.scheduleJob('job-123', new Date(Date.now() + 60000));

    const cancelled = await scheduler.cancelSchedule('job-123');
    expect(cancelled).toBe(true);
  });

  it('should get schedule statistics', () => {
    const stats = scheduler.getScheduleStatistics();
    expect(stats.scheduledCount).toBe(0);
    expect(stats.delayedCount).toBe(0);
  });
});

// ── QueueDispatcher Tests ───────────────────────────────────────

describe('QueueDispatcher', () => {
  let registry: QueueRegistry;
  let dispatcher: QueueDispatcher;

  beforeEach(() => {
    registry = new QueueRegistry();
    dispatcher = new QueueDispatcher(registry);
  });

  it('should create dispatcher', () => {
    expect(dispatcher).toBeDefined();
  });

  it('should get active dispatches', () => {
    const dispatches = dispatcher.getActiveDispatches();
    expect(dispatches.length).toBe(0);
  });

  it('should get dispatch statistics', () => {
    const stats = dispatcher.getDispatchStatistics();
    expect(stats.activeDispatches).toBe(0);
    expect(stats.totalDispatched).toBe(0);
  });

  it('should update configuration', () => {
    dispatcher.updateConfig({ maxConcurrentDispatches: 20 });
    const config = dispatcher.getConfiguration();
    expect(config.maxConcurrentDispatches).toBe(20);
  });
});

// ── RetryManager Tests ──────────────────────────────────────────

describe('RetryManager', () => {
  let registry: QueueRegistry;
  let retryManager: RetryManager;

  beforeEach(() => {
    registry = new QueueRegistry();
    retryManager = new RetryManager(registry);
  });

  it('should check if job can be retried', async () => {
    const job = createMockJob({ status: 'failed', retryCount: 0, maxRetries: 3 });
    await registry.enqueue('main', job);

    const canRetry = await retryManager.canRetry('job-123');
    expect(canRetry).toBe(true);
  });

  it('should not retry if max retries exceeded', async () => {
    const job = createMockJob({ status: 'failed', retryCount: 3, maxRetries: 3 });
    await registry.enqueue('main', job);

    const canRetry = await retryManager.canRetry('job-123');
    expect(canRetry).toBe(false);
  });

  it('should calculate delay with backoff', () => {
    const delay1 = retryManager.calculateDelay(0);
    const delay2 = retryManager.calculateDelay(1);
    const delay3 = retryManager.calculateDelay(2);

    expect(delay2).toBeGreaterThan(delay1);
    expect(delay3).toBeGreaterThan(delay2);
  });

  it('should get retry configuration', () => {
    const config = retryManager.getConfiguration();
    expect(config.maxRetries).toBe(DEFAULT_RETRY_CONFIGURATION.maxRetries);
  });

  it('should check if error is retryable', () => {
    expect(retryManager.isRetryableError('WORKER_FAILURE')).toBe(true);
    expect(retryManager.isRetryableError('VALIDATION_ERROR')).toBe(false);
  });
});

// ── DeadLetterManager Tests ─────────────────────────────────────

describe('DeadLetterManager', () => {
  let registry: QueueRegistry;
  let dlqManager: DeadLetterManager;

  beforeEach(() => {
    registry = new QueueRegistry();
    dlqManager = new DeadLetterManager(registry);
  });

  it('should move job to DLQ', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);

    const moved = await dlqManager.moveToDeadLetter('job-123', 'Test reason');
    expect(moved).toBe(true);
  });

  it('should retry from DLQ', async () => {
    const job = createMockJob({ retryCount: 0, maxRetries: 3 });
    await registry.enqueue('main', job);
    await dlqManager.moveToDeadLetter('job-123', 'Test reason');

    const retried = await dlqManager.retryFromDeadLetter('job-123');
    expect(retried).toBe(true);
  });

  it('should restore from DLQ', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);
    await dlqManager.moveToDeadLetter('job-123', 'Test reason');

    const restored = await dlqManager.restoreFromDeadLetter('job-123');
    expect(restored).toBe(true);
  });

  it('should delete from DLQ', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);
    await dlqManager.moveToDeadLetter('job-123', 'Test reason');

    const deleted = await dlqManager.deleteFromDeadLetter('job-123');
    expect(deleted).toBe(true);
  });

  it('should get DLQ entries', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);
    await dlqManager.moveToDeadLetter('job-123', 'Test reason');

    const entries = await dlqManager.getDeadLetterEntries();
    expect(entries.length).toBe(1);
  });

  it('should get DLQ size', async () => {
    const job = createMockJob();
    await registry.enqueue('main', job);
    await dlqManager.moveToDeadLetter('job-123', 'Test reason');

    const size = await dlqManager.getDeadLetterSize();
    expect(size).toBe(1);
  });

  it('should get DLQ statistics', async () => {
    const stats = await dlqManager.getDeadLetterStatistics();
    expect(stats.totalJobs).toBe(0);
  });
});

// ── QueueEventEmitter Tests ─────────────────────────────────────

describe('QueueEventEmitter', () => {
  let emitter: QueueEventEmitter;

  beforeEach(() => {
    emitter = new QueueEventEmitter();
  });

  it('should emit events', () => {
    const listener = vi.fn();
    emitter.on('job_queued', listener);

    emitter.emit({
      type: 'job_queued',
      jobId: 'job-123',
      queueName: 'main',
    });

    expect(listener).toHaveBeenCalled();
  });

  it('should unsubscribe from events', () => {
    const listener = vi.fn();
    const unsub = emitter.on('job_queued', listener);

    emitter.emit({
      type: 'job_queued',
      jobId: 'job-123',
      queueName: 'main',
    });
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    emitter.emit({
      type: 'job_queued',
      jobId: 'job-456',
      queueName: 'main',
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should track event history', () => {
    emitter.emit({ type: 'job_queued', jobId: 'j1', queueName: 'main' });
    emitter.emit({ type: 'job_dequeued', jobId: 'j1', queueName: 'main' });

    const history = emitter.getHistory('main');
    expect(history.length).toBe(2);
  });

  it('should subscribe to all events', () => {
    const listener = vi.fn();
    emitter.onAny(listener);

    emitter.emit({ type: 'job_queued', jobId: 'j1', queueName: 'main' });
    emitter.emit({ type: 'job_dequeued', jobId: 'j1', queueName: 'main' });

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('should format event', () => {
    const event = {
      type: 'job_queued' as const,
      jobId: 'job-123',
      queueName: 'main' as const,
      timestamp: new Date(),
    };

    const formatted = formatQueueEvent(event);
    expect(formatted).toContain('job_queued');
    expect(formatted).toContain('job-123');
  });
});

// ── QueueLogger Tests ───────────────────────────────────────────

describe('QueueLogger', () => {
  let logger: QueueLogger;

  beforeEach(() => {
    logger = new QueueLogger({ minLevel: 'debug' });
  });

  it('should log job queued', () => {
    const job = createMockJob();
    logger.logJobQueued(job);

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('ENQUEUE');
  });

  it('should log job completed', () => {
    const job = createMockJob();
    logger.logJobCompleted(job, 5000);

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('COMPLETE');
  });

  it('should log job failed', () => {
    const job = createMockJob();
    logger.logJobFailed(job, 'Test failure');

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('FAIL');
  });

  it('should format audit entry', () => {
    const entry = {
      jobId: 'job-123',
      action: 'ENQUEUE',
      queueName: 'main' as const,
      timestamp: new Date(),
      fromState: null,
      toState: 'queued' as const,
      durationMs: 0,
      outcome: 'success' as const,
    };

    const formatted = formatAuditEntry(entry);
    expect(formatted).toContain('job-123');
    expect(formatted).toContain('ENQUEUE');
  });
});

// ── QueueMetricsManager Tests ───────────────────────────────────

describe('QueueMetricsManager', () => {
  let registry: QueueRegistry;
  let metricsManager: QueueMetricsManager;

  beforeEach(() => {
    registry = new QueueRegistry();
    metricsManager = new QueueMetricsManager(registry);
  });

  it('should get queue metrics', async () => {
    const metrics = await metricsManager.getQueueMetrics('main');
    expect(metrics.queueName).toBe('main');
    expect(metrics.length).toBe(0);
  });

  it('should get statistics', async () => {
    const stats = await metricsManager.getStatistics();
    expect(stats.totalJobs).toBe(0);
  });

  it('should format metrics', () => {
    const metrics: QueueMetrics = {
      queueName: 'main',
      timestamp: new Date(),
      length: 10,
      processingRate: 5,
      averageWaitTimeMs: 1000,
      averageProcessingTimeMs: 5000,
      retryCount: 2,
      failureRate: 5,
      dispatchRate: 5,
      throughput: 5,
    };

    const formatted = formatMetrics(metrics);
    expect(formatted).toContain('main');
    expect(formatted).toContain('10');
  });

  it('should format statistics', () => {
    const stats: QueueStatistics = {
      totalJobs: 100,
      queuedJobs: 10,
      processingJobs: 5,
      completedJobs: 80,
      failedJobs: 5,
      retryingJobs: 3,
      cancelledJobs: 2,
      deadLetterJobs: 5,
      averageWaitTimeMs: 2000,
      averageProcessingTimeMs: 10000,
      throughput: 10,
      utilization: 50,
    };

    const formatted = formatStatistics(stats);
    expect(formatted).toContain('100');
    expect(formatted).toContain('10');
  });
});

// ── JobQueueManager Tests ───────────────────────────────────────

describe('JobQueueManager', () => {
  let manager: JobQueueManager;

  beforeEach(() => {
    manager = createJobQueueManager();
  });

  it('should create job queue manager', () => {
    expect(manager).toBeDefined();
  });

  it('should enqueue job', async () => {
    const job = await manager.enqueue({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    expect(job.jobId).toBe('job-123');
    expect(job.status).toBe('queued');
  });

  it('should dequeue job', async () => {
    await manager.enqueue({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const job = await manager.dequeue('main');
    expect(job).not.toBeNull();
    expect(job?.jobId).toBe('job-123');
  });

  it('should get job', async () => {
    await manager.enqueue({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const job = await manager.getJob('job-123');
    expect(job).not.toBeNull();
    expect(job?.jobId).toBe('job-123');
  });

  it('should complete job', async () => {
    await manager.enqueue({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    await manager.dequeue('main');
    const completed = await manager.completeJob('job-123');
    expect(completed).toBe(true);
  });

  it('should fail job', async () => {
    await manager.enqueue({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    await manager.dequeue('main');
    const failed = await manager.failJob('job-123', 'Test failure');
    expect(failed).toBe(true);
  });

  it('should cancel job', async () => {
    await manager.enqueue({
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: createMockInputFile(),
      outputFormat: 'pdf',
    });

    const cancelled = await manager.cancelJob('job-123', 'User cancelled');
    expect(cancelled).toBe(true);
  });

  it('should get queue metrics', async () => {
    const metrics = await manager.getQueueMetrics('main');
    expect(metrics.queueName).toBe('main');
  });

  it('should get statistics', async () => {
    const stats = await manager.getStatistics();
    expect(stats.totalJobs).toBe(0);
  });

  it('should get queue info', async () => {
    const info = await manager.getQueueInfo('main');
    expect(info).not.toBeNull();
    expect(info?.name).toBe('main');
  });

  it('should subscribe to events', () => {
    const listener = vi.fn();
    manager.onEvent(listener);
    // No error means success
  });

  it('should get health status', async () => {
    const health = await manager.getHealthStatus();
    expect(health.status).toBe('healthy');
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

  it('should compare job priorities', () => {
    const job1 = createMockJob({ priority: 'high', createdAt: new Date('2024-01-01') });
    const job2 = createMockJob({ priority: 'normal', createdAt: new Date('2024-01-02') });

    const comparison = compareJobPriority(job1, job2);
    expect(comparison).toBeLessThan(0); // job1 should come first
  });

  it('should check if job can be dispatched', () => {
    const readyJob = createMockJob({ status: 'ready', retryCount: 0, maxRetries: 3 });
    const failedJob = createMockJob({ status: 'failed', retryCount: 3, maxRetries: 3 });

    expect(canDispatchJob(readyJob)).toBe(true);
    expect(canDispatchJob(failedJob)).toBe(false);
  });

  it('should check if state is terminal', () => {
    expect(isTerminalState('completed')).toBe(true);
    expect(isTerminalState('failed')).toBe(true);
    expect(isTerminalState('cancelled')).toBe(true);
    expect(isTerminalState('dead_letter')).toBe(true);
    expect(isTerminalState('queued')).toBe(false);
  });

  it('should check if state is active', () => {
    expect(isActiveState('queued')).toBe(true);
    expect(isActiveState('processing')).toBe(true);
    expect(isActiveState('completed')).toBe(false);
    expect(isActiveState('failed')).toBe(false);
  });

  it('should get job duration', () => {
    const job = createMockJob({
      startedAt: new Date('2024-01-01T00:00:00'),
      completedAt: new Date('2024-01-01T00:01:00'),
    });

    const duration = getJobDuration(job);
    expect(duration).toBe(60000); // 1 minute
  });

  it('should get job wait time', () => {
    const job = createMockJob({
      queuedAt: new Date('2024-01-01T00:00:00'),
      startedAt: new Date('2024-01-01T00:00:30'),
    });

    const waitTime = getJobWaitTime(job);
    expect(waitTime).toBe(30000); // 30 seconds
  });
});
