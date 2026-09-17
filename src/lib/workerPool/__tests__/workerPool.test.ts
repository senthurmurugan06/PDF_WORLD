/**
 * Worker Pool Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { WorkerRegistry } from '../WorkerRegistry';
import { WorkerAllocator } from '../WorkerAllocator';
import { LoadBalancer, createLoadBalancer } from '../LoadBalancer';
import { WorkerHealthManager } from '../WorkerHealthManager';
import { WorkerLifecycleManager } from '../WorkerLifecycleManager';
import { WorkerEventEmitter } from '../WorkerEvents';
import { WorkerLogger, formatAuditEntry } from '../WorkerLogger';
import { HeartbeatService, formatHeartbeatAge, isHeartbeatStale } from '../HeartbeatService';
import { WorkerPoolManager, createWorkerPoolManager } from '../WorkerPoolManager';
import {
  DEFAULT_WORKER_POOL_CONFIG,
  getWorkerStateName,
  getWorkerTypeName,
  canAcceptJobs,
  isWorkerAvailable,
  calculateWorkerPriority,
} from '../WorkerTypes';
import type { WorkerInfo } from '../WorkerTypes';

// ── Mock Data ───────────────────────────────────────────────────

const createMockWorker = (overrides?: Partial<WorkerInfo>): WorkerInfo => ({
  workerId: 'worker-123',
  workerName: 'Test Worker',
  workerType: 'word',
  engine: 'libreoffice',
  status: 'idle',
  currentJobId: null,
  maxConcurrentJobs: 5,
  currentLoad: 0,
  cpuUsage: 10,
  memoryUsage: 20,
  startedAt: new Date(),
  lastHeartbeat: new Date(),
  version: '1.0.0',
  capabilities: ['conversion', 'word'],
  supportedOperations: ['word_to_pdf'],
  healthScore: 100,
  metadata: {
    location: 'local',
    platform: 'node',
  },
  ...overrides,
});

const createMockRegistration = () => ({
  workerId: 'worker-123',
  workerName: 'Test Worker',
  workerType: 'word' as const,
  engine: 'libreoffice',
  maxConcurrentJobs: 5,
  capabilities: ['conversion', 'word'],
  supportedOperations: ['word_to_pdf'] as const,
  metadata: {},
});

// ── WorkerRegistry Tests ────────────────────────────────────────

describe('WorkerRegistry', () => {
  let registry: WorkerRegistry;

  beforeEach(() => {
    registry = new WorkerRegistry();
  });

  it('should register a worker', async () => {
    const registration = createMockRegistration();
    const worker = await registry.register(registration);

    expect(worker.workerId).toBe('worker-123');
    expect(worker.status).toBe('registering');
  });

  it('should get worker by ID', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);

    const worker = await registry.getWorker('worker-123');
    expect(worker).not.toBeNull();
    expect(worker?.workerId).toBe('worker-123');
  });

  it('should unregister worker', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);

    const success = await registry.unregister('worker-123');
    expect(success).toBe(true);

    const worker = await registry.getWorker('worker-123');
    expect(worker).toBeNull();
  });

  it('should update worker state', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);

    await registry.updateState('worker-123', 'idle');
    const worker = await registry.getWorker('worker-123');
    expect(worker?.status).toBe('idle');
  });

  it('should get workers by state', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);
    await registry.updateState('worker-123', 'idle');

    const idleWorkers = await registry.getWorkersByState('idle');
    expect(idleWorkers.length).toBe(1);
  });

  it('should get available workers', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);
    await registry.updateState('worker-123', 'idle');

    const available = await registry.getAvailableWorkers();
    expect(available.length).toBe(1);
  });

  it('should get workers with capacity', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);
    await registry.updateState('worker-123', 'idle');

    const withCapacity = await registry.getWorkersWithCapacity();
    expect(withCapacity.length).toBe(1);
  });
});

// ── LoadBalancer Tests ──────────────────────────────────────────

describe('LoadBalancer', () => {
  let loadBalancer: LoadBalancer;

  beforeEach(() => {
    loadBalancer = createLoadBalancer('least_loaded');
  });

  it('should select least loaded worker', () => {
    const workers = [
      createMockWorker({ workerId: 'w1', currentLoad: 80 }),
      createMockWorker({ workerId: 'w2', currentLoad: 20 }),
      createMockWorker({ workerId: 'w3', currentLoad: 50 }),
    ];

    const selected = loadBalancer.selectWorker(workers, {
      operation: 'word_to_pdf',
      jobId: 'job-1',
    });

    expect(selected?.workerId).toBe('w2');
  });

  it('should return null if no candidates', () => {
    const selected = loadBalancer.selectWorker([], {
      operation: 'word_to_pdf',
      jobId: 'job-1',
    });

    expect(selected).toBeNull();
  });

  it('should filter by operation support', () => {
    const workers = [
      createMockWorker({ workerId: 'w1', supportedOperations: ['excel_to_pdf'] }),
      createMockWorker({ workerId: 'w2', supportedOperations: ['word_to_pdf'] }),
    ];

    const selected = loadBalancer.selectWorker(workers, {
      operation: 'word_to_pdf',
      jobId: 'job-1',
    });

    expect(selected?.workerId).toBe('w2');
  });

  it('should set strategy', () => {
    loadBalancer.setStrategy('round_robin');
    expect(loadBalancer.getStrategy()).toBe('round_robin');
  });
});

// ── WorkerAllocator Tests ───────────────────────────────────────

describe('WorkerAllocator', () => {
  let registry: WorkerRegistry;
  let allocator: WorkerAllocator;

  beforeEach(() => {
    registry = new WorkerRegistry();
    allocator = new WorkerAllocator(registry, DEFAULT_WORKER_POOL_CONFIG);
  });

  it('should allocate worker', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);
    await registry.updateState('worker-123', 'idle');

    const result = await allocator.allocate({
      operation: 'word_to_pdf',
      jobId: 'job-1',
    });

    expect(result.success).toBe(true);
    expect(result.workerId).toBe('worker-123');
  });

  it('should fail if no available workers', async () => {
    const result = await allocator.allocate({
      operation: 'word_to_pdf',
      jobId: 'job-1',
    });

    expect(result.success).toBe(false);
  });

  it('should release worker', async () => {
    const registration = createMockRegistration();
    await registry.register(registration);
    await registry.updateState('worker-123', 'idle');

    await allocator.allocate({
      operation: 'word_to_pdf',
      jobId: 'job-1',
    });

    const released = await allocator.release('worker-123', 'job-1', true);
    expect(released).toBe(true);
  });
});

// ── WorkerHealthManager Tests ───────────────────────────────────

describe('WorkerHealthManager', () => {
  let registry: WorkerRegistry;
  let healthManager: WorkerHealthManager;

  beforeEach(() => {
    registry = new WorkerRegistry();
    healthManager = new WorkerHealthManager(registry, DEFAULT_WORKER_POOL_CONFIG);
  });

  it('should check worker health', async () => {
    const worker = createMockWorker();
    const health = await healthManager.checkWorkerHealth(worker);

    expect(health.score).toBe(100);
    expect(health.status).toBe('healthy');
  });

  it('should detect missing heartbeat', async () => {
    const worker = createMockWorker({
      lastHeartbeat: new Date(Date.now() - 60000),
    });

    const health = await healthManager.checkWorkerHealth(worker);
    expect(health.score).toBeLessThan(100);
    expect(health.issues.length).toBeGreaterThan(0);
  });

  it('should get health summary', async () => {
    const summary = await healthManager.getHealthSummary();
    expect(summary.totalWorkers).toBe(0);
  });
});

// ── WorkerLifecycleManager Tests ────────────────────────────────

describe('WorkerLifecycleManager', () => {
  let registry: WorkerRegistry;
  let lifecycleManager: WorkerLifecycleManager;

  beforeEach(() => {
    registry = new WorkerRegistry();
    lifecycleManager = new WorkerLifecycleManager(registry, DEFAULT_WORKER_POOL_CONFIG);
  });

  it('should register worker', async () => {
    const registration = createMockRegistration();
    const worker = await lifecycleManager.registerWorker(registration);

    expect(worker.workerId).toBe('worker-123');
    // Worker status is set to 'idle' by the lifecycle manager after registration
    const updatedWorker = await registry.getWorker('worker-123');
    expect(updatedWorker?.status).toBe('idle');
  });

  it('should unregister worker', async () => {
    const registration = createMockRegistration();
    await lifecycleManager.registerWorker(registration);

    const success = await lifecycleManager.unregisterWorker('worker-123');
    expect(success).toBe(true);
  });

  it('should pause worker', async () => {
    const registration = createMockRegistration();
    await lifecycleManager.registerWorker(registration);

    const success = await lifecycleManager.pauseWorker('worker-123');
    expect(success).toBe(true);

    const worker = await registry.getWorker('worker-123');
    expect(worker?.status).toBe('paused');
  });

  it('should resume worker', async () => {
    const registration = createMockRegistration();
    await lifecycleManager.registerWorker(registration);

    await lifecycleManager.pauseWorker('worker-123');
    const success = await lifecycleManager.resumeWorker('worker-123');
    expect(success).toBe(true);

    const worker = await registry.getWorker('worker-123');
    expect(worker?.status).toBe('idle');
  });

  it('should get lifecycle history', async () => {
    const registration = createMockRegistration();
    await lifecycleManager.registerWorker(registration);

    const history = lifecycleManager.getLifecycleHistory('worker-123');
    expect(history.length).toBeGreaterThan(0);
  });
});

// ── WorkerEventEmitter Tests ────────────────────────────────────

describe('WorkerEventEmitter', () => {
  let emitter: WorkerEventEmitter;

  beforeEach(() => {
    emitter = new WorkerEventEmitter();
  });

  it('should emit events', () => {
    const listener = vi.fn();
    emitter.on('worker_registered', listener);

    emitter.emit({
      type: 'worker_registered',
      workerId: 'worker-123',
    });

    expect(listener).toHaveBeenCalled();
  });

  it('should unsubscribe from events', () => {
    const listener = vi.fn();
    const unsub = emitter.on('worker_registered', listener);

    emitter.emit({
      type: 'worker_registered',
      workerId: 'worker-123',
    });
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    emitter.emit({
      type: 'worker_registered',
      workerId: 'worker-456',
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should track event history', () => {
    emitter.emit({ type: 'worker_registered', workerId: 'w1' });
    emitter.emit({ type: 'worker_removed', workerId: 'w1' });

    const history = emitter.getHistory('w1');
    expect(history.length).toBe(2);
  });

  it('should subscribe to all events', () => {
    const listener = vi.fn();
    emitter.onAny(listener);

    emitter.emit({ type: 'worker_registered', workerId: 'w1' });
    emitter.emit({ type: 'worker_removed', workerId: 'w1' });

    expect(listener).toHaveBeenCalledTimes(2);
  });
});

// ── WorkerLogger Tests ──────────────────────────────────────────

describe('WorkerLogger', () => {
  let logger: WorkerLogger;

  beforeEach(() => {
    logger = new WorkerLogger({ minLevel: 'debug' });
  });

  it('should log registration', () => {
    const worker = createMockWorker();
    logger.logRegistration(worker);

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('REGISTER');
  });

  it('should log assignment', () => {
    logger.logAssignment('worker-123', 'job-1');

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('ASSIGN');
  });

  it('should log failure', () => {
    logger.logFailure('worker-123', 'Test failure');

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('FAIL');
  });

  it('should format audit entry', () => {
    const entry = {
      workerId: 'worker-123',
      action: 'REGISTER',
      timestamp: new Date(),
      durationMs: 0,
      jobId: null,
      outcome: 'success' as const,
    };

    const formatted = formatAuditEntry(entry);
    expect(formatted).toContain('worker-123');
    expect(formatted).toContain('REGISTER');
  });
});

// ── HeartbeatService Tests ──────────────────────────────────────

describe('HeartbeatService', () => {
  beforeEach(() => {
    void new HeartbeatService(
      new WorkerRegistry(),
      DEFAULT_WORKER_POOL_CONFIG,
    );
  });

  it('should format heartbeat age', () => {
    expect(formatHeartbeatAge(500)).toBe('500ms');
    expect(formatHeartbeatAge(1500)).toBe('1s');
    expect(formatHeartbeatAge(65000)).toBe('1m');
  });

  it('should check if heartbeat is stale', () => {
    const freshHeartbeat = {
      workerId: 'w1',
      timestamp: new Date(),
      status: 'idle' as const,
      cpuUsage: 10,
      memoryUsage: 20,
      currentJobId: null,
      queueLength: 0,
      errors: [],
      averageProcessingTimeMs: 0,
      successRate: 100,
    };

    const staleHeartbeat = {
      ...freshHeartbeat,
      timestamp: new Date(Date.now() - 60000),
    };

    expect(isHeartbeatStale(freshHeartbeat, 30000)).toBe(false);
    expect(isHeartbeatStale(staleHeartbeat, 30000)).toBe(true);
  });
});

// ── WorkerPoolManager Tests ─────────────────────────────────────

describe('WorkerPoolManager', () => {
  let manager: WorkerPoolManager;

  beforeEach(() => {
    manager = createWorkerPoolManager();
  });

  it('should create worker pool manager', () => {
    expect(manager).toBeDefined();
  });

  it('should register worker', async () => {
    const worker = await manager.registerWorker(createMockRegistration());
    expect(worker.workerId).toBe('worker-123');
  });

  it('should get worker', async () => {
    await manager.registerWorker(createMockRegistration());
    const worker = await manager.getWorker('worker-123');
    expect(worker).not.toBeNull();
  });

  it('should get available workers', async () => {
    await manager.registerWorker(createMockRegistration());
    const available = await manager.getAvailableWorkers();
    expect(available.length).toBe(1);
  });

  it('should get statistics', async () => {
    const stats = await manager.getStatistics();
    expect(stats.totalWorkers).toBe(0);
  });

  it('should get health summary', async () => {
    const summary = await manager.getHealthSummary();
    expect(summary.totalWorkers).toBe(0);
  });

  it('should get configuration', () => {
    const config = manager.getConfiguration();
    expect(config.maxWorkers).toBe(DEFAULT_WORKER_POOL_CONFIG.maxWorkers);
  });

  it('should set load balancing strategy', () => {
    manager.setLoadBalancingStrategy('round_robin');
    // No error means success
  });

  it('should subscribe to events', () => {
    const listener = vi.fn();
    manager.onEvent(listener);
    // No error means success
  });
});

// ── Type Utilities Tests ────────────────────────────────────────

describe('Type Utilities', () => {
  it('should get worker state name', () => {
    expect(getWorkerStateName('idle')).toBe('Idle');
    expect(getWorkerStateName('busy')).toBe('Busy');
    expect(getWorkerStateName('failed')).toBe('Failed');
  });

  it('should get worker type name', () => {
    expect(getWorkerTypeName('word')).toBe('Word Worker');
    expect(getWorkerTypeName('excel')).toBe('Excel Worker');
    expect(getWorkerTypeName('pdf')).toBe('PDF Worker');
  });

  it('should check if worker can accept jobs', () => {
    const idleWorker = createMockWorker({ status: 'idle', currentLoad: 50 });
    const busyWorker = createMockWorker({ status: 'busy' });
    const unhealthyWorker = createMockWorker({ status: 'idle', healthScore: 30 });

    expect(canAcceptJobs(idleWorker)).toBe(true);
    expect(canAcceptJobs(busyWorker)).toBe(false);
    expect(canAcceptJobs(unhealthyWorker)).toBe(false);
  });

  it('should check if worker is available', () => {
    const availableWorker = createMockWorker({ status: 'idle', currentJobId: null });
    const busyWorker = createMockWorker({ status: 'idle', currentJobId: 'job-1' });

    expect(isWorkerAvailable(availableWorker)).toBe(true);
    expect(isWorkerAvailable(busyWorker)).toBe(false);
  });

  it('should calculate worker priority', () => {
    const worker = createMockWorker({
      healthScore: 100,
      currentLoad: 0,
      metadata: { priority: 100 },
    });

    const priority = calculateWorkerPriority(worker);
    expect(priority).toBeGreaterThan(0);
  });
});
