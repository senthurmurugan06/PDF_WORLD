/**
 * Conversion Pipeline Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PipelineStateMachine } from '../PipelineStateMachine';
import { PipelineBuilder, createStandardPipeline } from '../PipelineBuilder';
import { JobManager, createInputFile } from '../JobManager';
import { EventPublisher } from '../EventPublisher';
import { AuditLogger } from '../AuditLogger';
import { ProgressTracker, formatDuration, formatProgress } from '../ProgressTracker';
import { RetryManager, formatRetryDelay } from '../RetryManager';
import { TimeoutManager, formatTimeout, createTimeoutError } from '../TimeoutManager';
import { createStandardConfig, validateConfig } from '../PipelineConfiguration';
import { PipelineContextBuilder } from '../PipelineContext';
import { PipelineManager, createPipelineManager, formatJobStatus } from '../PipelineManager';
import type { ConversionJob, PipelineStageHandler, PipelineStageResult, PipelineContext } from '../PipelineTypes';

// ── Mock Data ───────────────────────────────────────────────────

const createMockJob = (overrides?: Partial<ConversionJob>): ConversionJob => ({
  jobId: 'test-job-123',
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
  status: 'created',
  priority: 'normal',
  createdAt: new Date(),
  startedAt: null,
  completedAt: null,
  currentStage: 'upload',
  selectedEngine: null,
  assignedWorker: null,
  retryCount: 0,
  timeout: {
    stageTimeoutMs: 60000,
    jobTimeoutMs: 300000,
    workerTimeoutMs: 30000,
    cancellationTimeoutMs: 5000,
  },
  estimatedDuration: 0,
  progress: {
    currentStage: 'upload',
    overallProgress: 0,
    stageProgress: 0,
    estimatedRemainingMs: 0,
    workerStatus: 'idle',
    currentEngine: null,
  },
  warnings: [],
  errors: [],
  result: null,
  metadata: {},
  ...overrides,
});

const createMockHandler = (
  stageId: string,
  success: boolean = true,
): PipelineStageHandler => ({
  stageId: stageId as any,
  name: `${stageId} Handler`,
  execute: async (_context: PipelineContext): Promise<PipelineStageResult> => ({
    success,
    output: { stageId, completed: success },
    durationMs: 100,
  }),
});

// ── PipelineStateMachine Tests ──────────────────────────────────

describe('PipelineStateMachine', () => {
  it('should initialize with created state', () => {
    const sm = new PipelineStateMachine();
    expect(sm.getState()).toBe('created');
  });

  it('should transition from created to queued', () => {
    const sm = new PipelineStateMachine();
    const result = sm.transition('queued', 'Test transition');
    expect(result).toBe(true);
    expect(sm.getState()).toBe('queued');
  });

  it('should reject invalid transitions', () => {
    const sm = new PipelineStateMachine();
    expect(() => sm.transition('completed', 'Invalid')).toThrow('Invalid state transition');
  });

  it('should track transitions', () => {
    const sm = new PipelineStateMachine();
    sm.transition('queued');
    sm.transition('validating');
    sm.transition('analyzing');

    const transitions = sm.getTransitions();
    expect(transitions).toHaveLength(3);
    expect(transitions[0].to).toBe('queued');
    expect(transitions[1].to).toBe('validating');
    expect(transitions[2].to).toBe('analyzing');
  });

  it('should detect terminal states', () => {
    const sm = new PipelineStateMachine('completed');
    expect(sm.isTerminal()).toBe(true);

    const sm2 = new PipelineStateMachine('processing');
    expect(sm2.isTerminal()).toBe(false);
  });

  it('should detect active states', () => {
    const sm = new PipelineStateMachine('processing');
    expect(sm.isActive()).toBe(true);

    const sm2 = new PipelineStateMachine('completed');
    expect(sm2.isActive()).toBe(false);
  });

  it('should support pause/resume', () => {
    const sm = new PipelineStateMachine('queued');
    expect(sm.canPause()).toBe(true);

    sm.transition('paused');
    expect(sm.getState()).toBe('paused');
    expect(sm.canPause()).toBe(false);
  });

  it('should support cancel', () => {
    const sm = new PipelineStateMachine('processing');
    expect(sm.canCancel()).toBe(true);

    sm.transition('cancelled');
    expect(sm.getState()).toBe('cancelled');
  });

  it('should support retry from failed', () => {
    const sm = new PipelineStateMachine('failed');
    expect(sm.canRetry()).toBe(true);
  });

  it('should notify listeners on state change', () => {
    const sm = new PipelineStateMachine();
    const listener = vi.fn();
    sm.onStateChange(listener);

    sm.transition('queued');
    expect(listener).toHaveBeenCalledWith('queued');
  });

  it('should get pipeline duration', () => {
    const sm = new PipelineStateMachine();
    sm.transition('queued');
    const duration = sm.getPipelineDuration();
    expect(duration).toBeGreaterThanOrEqual(0);
  });

  it('should reset state machine', () => {
    const sm = new PipelineStateMachine();
    sm.transition('queued');
    sm.transition('validating');

    sm.reset();
    expect(sm.getState()).toBe('created');
    expect(sm.getTransitions()).toHaveLength(0);
  });

  it('should force transition', () => {
    const sm = new PipelineStateMachine('created');
    sm.forceTransition('completed', 'Force complete');
    expect(sm.getState()).toBe('completed');
  });

  it('should get summary', () => {
    const sm = new PipelineStateMachine('processing');
    const summary = sm.getSummary();
    expect(summary.currentState).toBe('processing');
    expect(summary.isActive).toBe(true);
    expect(summary.isTerminal).toBe(false);
  });
});

// ── PipelineBuilder Tests ───────────────────────────────────────

describe('PipelineBuilder', () => {
  it('should build standard pipeline', () => {
    const { config, handlers } = createStandardPipeline();
    expect(config.stages.length).toBeGreaterThan(0);
    expect(handlers.size).toBeGreaterThan(0);
  });

  it('should build minimal pipeline', () => {
    const builder = new PipelineBuilder();
    const { config } = builder.buildMinimal();
    expect(config.stages.length).toBe(3);
  });

  it('should add custom handler', () => {
    const builder = new PipelineBuilder();
    const customHandler = createMockHandler('conversion');
    builder.setHandler('conversion', customHandler);

    const { handlers } = builder.buildStandard();
    expect(handlers.get('conversion')).toBe(customHandler);
  });

  it('should enable/disable stages', () => {
    const builder = new PipelineBuilder();
    // First build standard to add all stages, then create new builder to test disable
    const { config } = builder.buildStandard();
    const cleanupStage = config.stages.find(s => s.stageId === 'cleanup');
    expect(cleanupStage).toBeDefined();
    
    // Create a new builder and disable the stage
    const builder2 = new PipelineBuilder(config);
    builder2.disableStage('cleanup');
    const { config: config2 } = builder2.buildStandard();
    const cleanupStage2 = config2.stages.find(s => s.stageId === 'cleanup');
    expect(cleanupStage2?.enabled).toBe(false);
  });

  it('should validate configuration', () => {
    const validConfig = createStandardConfig();
    const result = validateConfig(validConfig);
    expect(result.valid).toBe(true);
  });

  it('should reject invalid configuration', () => {
    const invalidConfig = {
      stages: [],
      timeouts: { stageTimeoutMs: 0, jobTimeoutMs: 0, workerTimeoutMs: 0, cancellationTimeoutMs: 0 },
      retryPolicy: { maxRetries: -1, retryDelayMs: 0, backoffMultiplier: 0, retryConditions: [] },
      validationRules: [],
      parallelStages: [],
    };
    const result = validateConfig(invalidConfig);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

// ── JobManager Tests ────────────────────────────────────────────

describe('JobManager', () => {
  let manager: JobManager;

  beforeEach(() => {
    manager = new JobManager();
  });

  it('should generate unique job IDs', () => {
    const id1 = manager.generateJobId();
    const id2 = manager.generateJobId();
    expect(id1).not.toBe(id2);
  });

  it('should create a job', async () => {
    const job = await manager.createJob({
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
    });

    expect(job.jobId).toBeDefined();
    expect(job.status).toBe('created');
    expect(job.userId).toBe('user-123');
  });

  it('should get job by ID', async () => {
    const job = await manager.createJob({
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
    });

    const retrieved = await manager.getJob(job.jobId);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.jobId).toBe(job.jobId);
  });

  it('should update job status', async () => {
    const job = await manager.createJob({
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
    });

    const updated = await manager.updateStatus(job.jobId, 'queued');
    expect(updated?.status).toBe('queued');
  });

  it('should cancel job', async () => {
    const job = await manager.createJob({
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
    });

    await manager.updateStatus(job.jobId, 'queued');
    const cancelled = await manager.cancelJob(job.jobId);
    expect(cancelled?.status).toBe('cancelled');
  });

  it('should delete job', async () => {
    const job = await manager.createJob({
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
    });

    const deleted = await manager.deleteJob(job.jobId);
    expect(deleted).toBe(true);

    const retrieved = await manager.getJob(job.jobId);
    expect(retrieved).toBeNull();
  });

  it('should list jobs with filters', async () => {
    await manager.createJob({
      userId: 'user-123',
      sessionId: 'session-123',
      operation: 'word_to_pdf',
      inputFile: {
        fileName: 'test1.docx',
        fileSize: 1024,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileExtension: '.docx',
        storageKey: 'uploads/test1.docx',
      },
      outputFormat: 'pdf',
    });

    await manager.createJob({
      userId: 'user-456',
      sessionId: 'session-456',
      operation: 'excel_to_pdf',
      inputFile: {
        fileName: 'test2.xlsx',
        fileSize: 2048,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileExtension: '.xlsx',
        storageKey: 'uploads/test2.xlsx',
      },
      outputFormat: 'pdf',
    });

    const userJobs = await manager.getUserJobs('user-123');
    expect(userJobs.length).toBe(1);
    expect(userJobs[0].userId).toBe('user-123');
  });
});

// ── EventPublisher Tests ────────────────────────────────────────

describe('EventPublisher', () => {
  let publisher: EventPublisher;

  beforeEach(() => {
    publisher = new EventPublisher();
  });

  it('should publish events', () => {
    const listener = vi.fn();
    publisher.on('job_created', listener);

    publisher.publish({
      type: 'job_created',
      jobId: 'job-123',
    });

    expect(listener).toHaveBeenCalled();
  });

  it('should unsubscribe from events', () => {
    const listener = vi.fn();
    const unsub = publisher.on('job_created', listener);

    publisher.publish({
      type: 'job_created',
      jobId: 'job-123',
    });
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    publisher.publish({
      type: 'job_created',
      jobId: 'job-456',
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should track event history', () => {
    publisher.publish({ type: 'job_created', jobId: 'job-1' });
    publisher.publish({ type: 'job_queued', jobId: 'job-1' });

    const history = publisher.getHistory('job-1');
    expect(history.length).toBe(2);
  });

  it('should subscribe to all events', () => {
    const listener = vi.fn();
    publisher.onAny(listener);

    publisher.publish({ type: 'job_created', jobId: 'job-1' });
    publisher.publish({ type: 'job_queued', jobId: 'job-1' });

    expect(listener).toHaveBeenCalledTimes(2);
  });
});

// ── AuditLogger Tests ───────────────────────────────────────────

describe('AuditLogger', () => {
  let logger: AuditLogger;

  beforeEach(() => {
    logger = new AuditLogger();
  });

  it('should log stage start and completion', async () => {
    const job = createMockJob();
    logger.logStageStart(job, 'upload');

    await logger.logStageComplete(job, 'upload', 'success');

    const trail = await logger.getAuditTrail(job.jobId);
    expect(trail.length).toBe(1);
    expect(trail[0].outcome).toBe('success');
  });

  it('should log errors', async () => {
    const job = createMockJob();
    await logger.logError(job, 'conversion', 'Test error');

    const trail = await logger.getAuditTrail(job.jobId);
    expect(trail.length).toBe(1);
    expect(trail[0].outcome).toBe('failure');
  });

  it('should generate audit summary', async () => {
    const job = createMockJob();
    logger.logStageStart(job, 'upload');
    await logger.logStageComplete(job, 'upload', 'success');
    await logger.logStageComplete(job, 'conversion', 'failure');

    const summary = await logger.getAuditSummary(job.jobId);
    expect(summary.totalStages).toBe(2);
    expect(summary.successfulStages).toBe(1);
    expect(summary.failedStages).toBe(1);
  });

  it('should clear audit trail', async () => {
    const job = createMockJob();
    await logger.logStageComplete(job, 'upload', 'success');

    await logger.clearAuditTrail(job.jobId);

    const trail = await logger.getAuditTrail(job.jobId);
    expect(trail.length).toBe(0);
  });
});

// ── ProgressTracker Tests ───────────────────────────────────────

describe('ProgressTracker', () => {
  let tracker: ProgressTracker;

  beforeEach(() => {
    tracker = new ProgressTracker();
  });

  it('should track stage progress', () => {
    const job = createMockJob();
    tracker.startStage(job.jobId, 'upload');
    tracker.updateStageProgress(job.jobId, 'upload', 50);

    const progress = tracker.getOverallProgress(job.jobId, 'upload');
    expect(progress).toBeGreaterThan(0);
  });

  it('should complete stage', () => {
    const job = createMockJob();
    tracker.startStage(job.jobId, 'upload');
    tracker.completeStage(job.jobId, 'upload', true);

    const history = tracker.getStageHistory(job.jobId);
    expect(history.length).toBe(1);
    expect(history[0].status).toBe('completed');
  });

  it('should get stage duration', () => {
    const job = createMockJob();
    tracker.startStage(job.jobId, 'upload');
    tracker.completeStage(job.jobId, 'upload', true);

    const duration = tracker.getStageDuration(job.jobId, 'upload');
    expect(duration).not.toBeNull();
  });

  it('should format progress', () => {
    expect(formatProgress(75.6)).toBe('76%');
    expect(formatProgress(0)).toBe('0%');
    expect(formatProgress(100)).toBe('100%');
  });

  it('should format duration', () => {
    expect(formatDuration(500)).toBe('500ms');
    expect(formatDuration(1500)).toBe('1.5s');
    expect(formatDuration(65000)).toBe('1m 5s');
  });
});

// ── RetryManager Tests ──────────────────────────────────────────

describe('RetryManager', () => {
  let manager: RetryManager;

  beforeEach(() => {
    manager = new RetryManager({
      maxRetries: 3,
      retryDelayMs: 100,
      backoffMultiplier: 2,
      retryConditions: [
        { errorCode: 'WORKER_FAILURE', retryable: true },
        { errorCode: 'VALIDATION_ERROR', retryable: false },
      ],
    });
  });

  it('should check if error is retryable', () => {
    const retryableError = { code: 'WORKER_FAILURE', message: 'Failed', stage: 'conversion' as any, timestamp: new Date(), retryable: true };
    const nonRetryableError = { code: 'VALIDATION_ERROR', message: 'Failed', stage: 'conversion' as any, timestamp: new Date(), retryable: false };

    expect(manager.isRetryable(retryableError)).toBe(true);
    expect(manager.isRetryable(nonRetryableError)).toBe(false);
  });

  it('should calculate delay with backoff', () => {
    // Test multiple times to account for random jitter
    for (let i = 0; i < 10; i++) {
      const delay1 = manager.calculateDelay(1);
      const delay2 = manager.calculateDelay(2);
      const delay3 = manager.calculateDelay(3);

      // Base delays should increase with backoff (100, 200, 400)
      // With jitter, we check the general trend
      expect(delay1).toBeGreaterThanOrEqual(100);
      expect(delay1).toBeLessThanOrEqual(1100); // 100 + 1000 max jitter
      expect(delay2).toBeGreaterThanOrEqual(200);
      expect(delay2).toBeLessThanOrEqual(1200); // 200 + 1000 max jitter
      expect(delay3).toBeGreaterThanOrEqual(400);
      expect(delay3).toBeLessThanOrEqual(1400); // 400 + 1000 max jitter
    }
  });

  it('should record attempts', () => {
    manager.recordAttempt('job-1', 'conversion');
    const state = manager.getState('job-1', 'conversion');

    expect(state).not.toBeNull();
    expect(state?.attempt).toBe(1);
  });

  it('should get remaining retries', () => {
    manager.recordAttempt('job-1', 'conversion');
    manager.recordAttempt('job-1', 'conversion');

    const remaining = manager.getRemainingRetries('job-1', 'conversion');
    expect(remaining).toBe(1);
  });

  it('should reset retries', () => {
    manager.recordAttempt('job-1', 'conversion');
    manager.recordAttempt('job-1', 'conversion');

    manager.reset('job-1', 'conversion');
    const state = manager.getState('job-1', 'conversion');
    expect(state).toBeNull();
  });

  it('should format retry delay', () => {
    expect(formatRetryDelay(500)).toBe('500ms');
    expect(formatRetryDelay(1500)).toBe('1.5s');
    expect(formatRetryDelay(65000)).toBe('1m 5s');
  });
});

// ── TimeoutManager Tests ────────────────────────────────────────

describe('TimeoutManager', () => {
  let manager: TimeoutManager;

  beforeEach(() => {
    manager = new TimeoutManager();
  });

  it('should start and clear stage timeout', () => {
    manager.startStageTimeout('job-1', 'conversion', 1000);
    const state = manager.getStageTimeoutState('job-1', 'conversion');
    expect(state).not.toBeNull();

    manager.clearStageTimeout('job-1', 'conversion');
    const stateAfter = manager.getStageTimeoutState('job-1', 'conversion');
    expect(stateAfter).toBeNull();
  });

  it('should get remaining time', () => {
    manager.startStageTimeout('job-1', 'conversion', 1000);
    const remaining = manager.getRemainingTime('job-1', 'conversion');
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(1000);
  });

  it('should get default stage timeouts', () => {
    expect(manager.getStageTimeout('conversion')).toBe(120000);
    expect(manager.getStageTimeout('upload')).toBe(30000);
    expect(manager.getStageTimeout('validate_input')).toBe(10000);
  });

  it('should clear all timeouts', () => {
    manager.startStageTimeout('job-1', 'conversion', 1000);
    manager.startStageTimeout('job-1', 'upload', 1000);
    manager.startJobTimeout('job-1', 5000);

    manager.clearAll();

    expect(manager.getActiveTimeoutsCount()).toBe(0);
  });

  it('should format timeout', () => {
    expect(formatTimeout(500)).toBe('500ms');
    expect(formatTimeout(1500)).toBe('1.5s');
    expect(formatTimeout(65000)).toBe('1m 5s');
    expect(formatTimeout(3665000)).toBe('1h 1m');
  });

  it('should create timeout error', () => {
    const error = createTimeoutError('conversion', 120000);
    expect(error.code).toBe('TIMEOUT');
    expect(error.retryable).toBe(true);
  });
});

// ── PipelineContext Tests ───────────────────────────────────────

describe('PipelineContext', () => {
  it('should build context', () => {
    const job = createMockJob();
    const context = new PipelineContextBuilder()
      .setJob(job)
      .build();

    expect(context.jobId).toBe(job.jobId);
    expect(context.job).toBe(job);
  });

  it('should require job ID', () => {
    expect(() => new PipelineContextBuilder().build()).toThrow('Job ID is required');
  });

  it('should require job', () => {
    expect(() =>
      new PipelineContextBuilder()
        .setJobId('job-1')
        .build(),
    ).toThrow('Conversion job is required');
  });

  it('should add stage outputs', () => {
    const job = createMockJob();
    const context = new PipelineContextBuilder()
      .setJob(job)
      .addStageOutput('upload', {
        success: true,
        output: { fileName: 'test.docx' },
        durationMs: 100,
      })
      .build();

    expect(context.stageOutputs.size).toBe(1);
    expect(context.stageOutputs.get('upload')?.success).toBe(true);
  });
});

// ── PipelineManager Integration Tests ───────────────────────────

describe('PipelineManager', () => {
  let manager: PipelineManager;

  beforeEach(() => {
    manager = createPipelineManager();
  });

  it('should create pipeline manager', () => {
    expect(manager).toBeDefined();
  });

  it('should submit a job', async () => {
    const job = await manager.submitJob({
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
    });

    expect(job.jobId).toBeDefined();
    expect(job.status).toBe('created');
  });

  it('should get job status', async () => {
    const job = await manager.submitJob({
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
    });

    const status = await manager.getJobStatus(job.jobId);
    expect(status).not.toBeNull();
    expect(status?.jobId).toBe(job.jobId);
  });

  it('should get active jobs', async () => {
    await manager.submitJob({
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
    });

    const active = await manager.getActiveJobs();
    expect(active.length).toBe(1);
  });

  it('should subscribe to events', () => {
    const listener = vi.fn();
    manager.onEvent(listener);

    // Event should be registered
    expect(manager['eventPublisher'].getTotalListenerCount()).toBeGreaterThan(0);
  });

  it('should get pipeline configuration', () => {
    const config = manager.getConfiguration();
    expect(config.stages.length).toBeGreaterThan(0);
  });

  it('should get statistics', async () => {
    const stats = await manager.getStatistics();
    expect(stats.totalJobs).toBe(0);
    expect(stats.activeJobs).toBe(0);
  });

  it('should format job status', async () => {
    const job = await manager.submitJob({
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
    });
    const status = formatJobStatus(job);
    expect(status).toContain('CREATED');
  });
});

// ── createInputFile Tests ───────────────────────────────────────

describe('createInputFile', () => {
  it('should create input file from File object', () => {
    const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const inputFile = createInputFile(file, 'uploads/test.pdf');

    expect(inputFile.fileName).toBe('test.pdf');
    expect(inputFile.fileSize).toBe(7);
    expect(inputFile.mimeType).toBe('application/pdf');
    expect(inputFile.fileExtension).toBe('pdf');
    expect(inputFile.storageKey).toBe('uploads/test.pdf');
  });
});
