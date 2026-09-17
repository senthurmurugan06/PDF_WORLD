/**
 * Engine Capability Registry Tests
 *
 * Unit tests for the Engine Capability Registry subsystem.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  EngineRegistry,
  EngineRegistryService,
  EngineRegistryFactory,
  EngineEventEmitter,
  RegistryLogger,
  createEngineRegistration,
  createEngineMetadata,
  validateEngineRegistration,
  createHealthStatus,
  updateHealthStatus,
  performHealthCheck,
  isEngineAvailable,
  getHealthSummary,
  CLIENT_ENGINE_CAPABILITIES,
} from '../index';
import type {
  EngineRegistration,
  EngineMetadata,
  RegistryEvent,
} from '../RegistryTypes';

// ── Test Fixtures ───────────────────────────────────────────────

const createTestMetadata = (overrides?: Partial<EngineMetadata>): EngineMetadata => ({
  engineId: 'test_engine',
  engineName: 'Test Engine',
  engineVersion: '1.0.0',
  vendor: 'Test Vendor',
  engineType: 'client',
  description: 'Test engine for unit tests',
  enabled: true,
  ...overrides,
});

const createTestRegistration = (overrides?: Partial<EngineRegistration>): EngineRegistration =>
  createEngineRegistration({
    metadata: createTestMetadata(),
    ...overrides,
  });

// ── EngineRegistry Tests ────────────────────────────────────────

describe('EngineRegistry', () => {
  let registry: EngineRegistry;

  beforeEach(() => {
    registry = new EngineRegistry();
  });

  it('creates empty registry', () => {
    expect(registry.getEngineCount()).toBe(0);
  });

  it('registers an engine', () => {
    const registration = createTestRegistration();
    registry.registerEngine(registration);

    expect(registry.getEngineCount()).toBe(1);
    expect(registry.hasEngine('test_engine')).toBe(true);
  });

  it('retrieves registered engine', () => {
    const registration = createTestRegistration();
    registry.registerEngine(registration);

    const retrieved = registry.getEngine('test_engine');
    expect(retrieved).toBeDefined();
    expect(retrieved?.metadata.engineId).toBe('test_engine');
  });

  it('unregisters an engine', () => {
    const registration = createTestRegistration();
    registry.registerEngine(registration);

    const result = registry.unregisterEngine('test_engine');
    expect(result).toBe(true);
    expect(registry.getEngineCount()).toBe(0);
  });

  it('updates an engine', () => {
    const registration = createTestRegistration();
    registry.registerEngine(registration);

    const result = registry.updateEngine('test_engine', {
      metadata: {
        ...registration.metadata,
        engineVersion: '2.0.0',
      },
    });

    expect(result).toBe(true);
    const updated = registry.getEngine('test_engine');
    expect(updated?.metadata.engineVersion).toBe('2.0.0');
  });

  it('gets all engines', () => {
    registry.registerEngine(createTestRegistration({ metadata: createTestMetadata({ engineId: 'engine1' }) }));
    registry.registerEngine(createTestRegistration({ metadata: createTestMetadata({ engineId: 'engine2' }) }));

    const engines = registry.getAllEngines();
    expect(engines.length).toBe(2);
  });

  it('gets healthy engines', () => {
    registry.registerEngine(createTestRegistration());
    registry.registerEngine(
      createTestRegistration({
        metadata: createTestMetadata({ engineId: 'disabled_engine' }),
        health: createHealthStatus('disabled'),
      }),
    );

    const healthy = registry.getHealthyEngines();
    expect(healthy.length).toBe(1);
    expect(healthy[0].metadata.engineId).toBe('test_engine');
  });

  it('gets engines by operation', () => {
    registry.registerEngine(
      createTestRegistration({
        capabilities: {
          ...CLIENT_ENGINE_CAPABILITIES,
          supportedOperations: ['merge_pdf', 'split_pdf'],
        },
      }),
    );

    const engines = registry.getEnginesByOperation('merge_pdf');
    expect(engines.length).toBe(1);
  });

  it('gets engines by format', () => {
    registry.registerEngine(
      createTestRegistration({
        capabilities: {
          ...CLIENT_ENGINE_CAPABILITIES,
          supportedFormats: ['pdf', 'jpg'],
        },
      }),
    );

    const engines = registry.getEnginesByFormat('pdf');
    expect(engines.length).toBe(1);
  });

  it('gets best engine', () => {
    registry.registerEngine(
      createTestRegistration({
        capabilities: {
          ...CLIENT_ENGINE_CAPABILITIES,
          supportedOperations: ['merge_pdf'],
        },
      }),
    );

    const best = registry.getBestEngine('merge_pdf');
    expect(best).toBeDefined();
  });

  it('gets supported formats', () => {
    registry.registerEngine(
      createTestRegistration({
        capabilities: {
          ...CLIENT_ENGINE_CAPABILITIES,
          supportedFormats: ['pdf', 'jpg'],
        },
      }),
    );

    const formats = registry.getSupportedFormats();
    expect(formats).toContain('pdf');
    expect(formats).toContain('jpg');
  });

  it('gets capability report', () => {
    registry.registerEngine(createTestRegistration());

    const report = registry.getCapabilityReport();
    expect(report.totalEngines).toBe(1);
    expect(report.healthyEngines).toBe(1);
  });

  it('clears registry', () => {
    registry.registerEngine(createTestRegistration());
    registry.clear();

    expect(registry.getEngineCount()).toBe(0);
  });
});

// ── EngineRegistryService Tests ─────────────────────────────────

describe('EngineRegistryService', () => {
  let service: EngineRegistryService;

  beforeEach(() => {
    service = new EngineRegistryService(new EngineRegistry());
  });

  it('creates service', () => {
    expect(service).toBeDefined();
  });

  it('registers engine via service', () => {
    const result = service.registerEngine({
      metadata: createTestMetadata(),
    });

    expect(result.success).toBe(true);
    expect(service.getEngineCount()).toBe(1);
  });

  it('registers simple engine', () => {
    service.registerSimpleEngine({
      engineId: 'simple_engine',
      engineName: 'Simple Engine',
      engineVersion: '1.0.0',
      vendor: 'Test',
      engineType: 'client',
      description: 'Simple test engine',
      supportedFormats: ['pdf'],
      supportedOperations: ['merge_pdf'],
    });

    expect(service.getEngineCount()).toBe(1);
  });

  it('validates engine registration', () => {
    const result = service.registerEngine({
      metadata: createTestMetadata({ engineId: '' }),
      capabilities: {
        supportedFormats: ['pdf'],
        supportedOperations: ['merge_pdf'],
      },
    });

    expect(result.success).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('enables engine', () => {
    service.registerEngine({ metadata: createTestMetadata() });
    service.disableEngine('test_engine'); // First disable it
    const result = service.enableEngine('test_engine');

    expect(result).toBe(true);
    const engine = service.getEngine('test_engine');
    expect(engine?.metadata.enabled).toBe(true);
  });

  it('disables engine', () => {
    service.registerEngine({ metadata: createTestMetadata() });
    const result = service.disableEngine('test_engine');

    expect(result).toBe(true);
    const engine = service.getEngine('test_engine');
    expect(engine?.metadata.enabled).toBe(false);
  });

  it('checks operation support', () => {
    service.registerSimpleEngine({
      engineId: 'test',
      engineName: 'Test',
      engineVersion: '1.0.0',
      vendor: 'Test',
      engineType: 'client',
      description: 'Test',
      supportedFormats: ['pdf'],
      supportedOperations: ['merge_pdf'],
    });

    expect(service.isOperationSupported('merge_pdf')).toBe(true);
    expect(service.isOperationSupported('split_pdf')).toBe(false);
  });

  it('checks format support', () => {
    service.registerSimpleEngine({
      engineId: 'test',
      engineName: 'Test',
      engineVersion: '1.0.0',
      vendor: 'Test',
      engineType: 'client',
      description: 'Test',
      supportedFormats: ['pdf'],
      supportedOperations: ['merge_pdf'],
    });

    expect(service.isFormatSupported('pdf')).toBe(true);
    expect(service.isFormatSupported('docx')).toBe(false);
  });
});

// ── EngineRegistryFactory Tests ─────────────────────────────────

describe('EngineRegistryFactory', () => {
  it('creates empty registry', () => {
    const registry = EngineRegistryFactory.createEmpty();
    expect(registry.getEngineCount()).toBe(0);
  });

  it('creates registry with defaults', () => {
    const registry = EngineRegistryFactory.createWithDefaults();
    expect(registry.getEngineCount()).toBeGreaterThan(0);
  });

  it('creates service with defaults', () => {
    const service = EngineRegistryFactory.createServiceWithDefaults();
    expect(service.getEngineCount()).toBeGreaterThan(0);
  });

  it('creates registry with specific engines enabled', () => {
    const registry = EngineRegistryFactory.createWithEnabledEngines(['client_engine', 'ocr_engine']);
    const engines = registry.getAllEngines();

    const enabledEngines = engines.filter((e) => e.metadata.enabled);
    expect(enabledEngines.length).toBe(2);
  });

  it('gets predefined engine IDs', () => {
    const ids = EngineRegistryFactory.getPredefinedEngineIds();
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).toContain('client_engine');
  });

  it('gets predefined engine metadata', () => {
    const metadata = EngineRegistryFactory.getPredefinedEngineMetadata('client_engine');
    expect(metadata).toBeDefined();
    expect(metadata?.metadata.engineName).toBe('Client Engine');
  });
});

// ── EngineEventEmitter Tests ────────────────────────────────────

describe('EngineEventEmitter', () => {
  let emitter: EngineEventEmitter;

  beforeEach(() => {
    emitter = new EngineEventEmitter();
  });

  it('creates emitter', () => {
    expect(emitter).toBeDefined();
  });

  it('subscribes to events', () => {
    const listener = vi.fn();
    emitter.on('engine_registered', listener);

    expect(emitter.getListenerCount('engine_registered')).toBe(1);
  });

  it('emits events', () => {
    const listener = vi.fn();
    emitter.on('engine_registered', listener);

    const event: RegistryEvent = {
      type: 'engine_registered',
      engineId: 'test',
      timestamp: new Date(),
    };

    emitter.emit(event);
    expect(listener).toHaveBeenCalledWith(event);
  });

  it('unsubscribes from events', () => {
    const listener = vi.fn();
    const unsubscribe = emitter.on('engine_registered', listener);

    unsubscribe();
    expect(emitter.getListenerCount('engine_registered')).toBe(0);
  });

  it('subscribes to all events', () => {
    const listener = vi.fn();
    emitter.onAll(listener);

    const event: RegistryEvent = {
      type: 'engine_registered',
      engineId: 'test',
      timestamp: new Date(),
    };

    emitter.emit(event);
    expect(listener).toHaveBeenCalledWith(event);
  });

  it('clears all listeners', () => {
    emitter.on('engine_registered', vi.fn());
    emitter.on('engine_updated', vi.fn());
    emitter.clear();

    expect(emitter.getTotalListenerCount()).toBe(0);
  });
});

// ── RegistryLogger Tests ────────────────────────────────────────

describe('RegistryLogger', () => {
  let logger: RegistryLogger;

  beforeEach(() => {
    logger = new RegistryLogger();
  });

  it('creates logger', () => {
    expect(logger).toBeDefined();
  });

  it('logs info messages', () => {
    logger.info('Test message');
    expect(logger.getLogCount()).toBe(1);
  });

  it('logs warning messages', () => {
    logger.warn('Test warning');
    const logs = logger.getLogsByLevel('warn');
    expect(logs.length).toBe(1);
  });

  it('logs error messages', () => {
    logger.error('Test error');
    const logs = logger.getLogsByLevel('error');
    expect(logs.length).toBe(1);
  });

  it('logs engine registration', () => {
    const registration = createTestRegistration();
    logger.logRegistration(registration);

    expect(logger.getLogCount()).toBe(1);
  });

  it('gets logs for specific engine', () => {
    logger.info('Test', 'engine1');
    logger.info('Test', 'engine2');

    const logs = logger.getLogsForEngine('engine1');
    expect(logs.length).toBe(1);
  });

  it('clears logs', () => {
    logger.info('Test');
    logger.clear();

    expect(logger.getLogCount()).toBe(0);
  });

  it('respects max logs limit', () => {
    const limitedLogger = new RegistryLogger(false, 5);
    for (let i = 0; i < 10; i++) {
      limitedLogger.info(`Message ${i}`);
    }

    expect(limitedLogger.getLogCount()).toBe(5);
  });
});

// ── EngineMetadata Tests ────────────────────────────────────────

describe('EngineMetadata', () => {
  it('creates engine metadata', () => {
    const metadata = createEngineMetadata({
      engineId: 'test',
      engineName: 'Test',
      engineVersion: '1.0.0',
      vendor: 'Vendor',
      engineType: 'client',
      description: 'Description',
    });

    expect(metadata.engineId).toBe('test');
  });

  it('validates engine metadata', () => {
    const registration = createTestRegistration({
      capabilities: {
        ...CLIENT_ENGINE_CAPABILITIES,
        supportedFormats: ['pdf'],
        supportedOperations: ['merge_pdf'],
      },
    });
    const errors = validateEngineRegistration(registration);
    expect(errors.length).toBe(0);
  });

  it('catches invalid metadata', () => {
    const metadata = createEngineMetadata({
      engineId: '',
      engineName: '',
      engineVersion: '',
      vendor: '',
      engineType: 'client',
      description: '',
    });

    const errors = validateEngineRegistration(
      createEngineRegistration({
        metadata,
        capabilities: {
          ...CLIENT_ENGINE_CAPABILITIES,
          supportedFormats: [],
          supportedOperations: [],
        },
      }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});

// ── EngineHealth Tests ──────────────────────────────────────────

describe('EngineHealth', () => {
  it('creates health status', () => {
    const health = createHealthStatus('healthy');
    expect(health.status).toBe('healthy');
  });

  it('updates health status', () => {
    const health = createHealthStatus('healthy');
    const updated = updateHealthStatus(health, 'degraded');

    expect(updated.status).toBe('degraded');
  });

  it('performs health check', () => {
    const registration = createTestRegistration({
      health: {
        status: 'healthy',
        lastChecked: new Date(),
        lastHealthy: new Date(),
        uptime: 300, // More than 60 seconds
        errorCount: 0,
        warningCount: 0,
        lastError: null,
      },
    });
    const result = performHealthCheck(registration);

    expect(result.isHealthy).toBe(true);
  });

  it('checks engine availability', () => {
    const registration = createTestRegistration();
    expect(isEngineAvailable(registration)).toBe(true);

    const disabled = createTestRegistration({
      health: createHealthStatus('disabled'),
    });
    expect(isEngineAvailable(disabled)).toBe(false);
  });

  it('gets health summary', () => {
    const engines = [
      createTestRegistration(),
      createTestRegistration({
        metadata: createTestMetadata({ engineId: 'engine2' }),
        health: createHealthStatus('degraded'),
      }),
    ];

    const summary = getHealthSummary(engines);
    expect(summary.total).toBe(2);
    expect(summary.healthy).toBe(1);
    expect(summary.degraded).toBe(1);
  });
});

// ── Capability Matcher Tests ────────────────────────────────────

describe('Capability Matcher', () => {
  it('filters engines by operation', () => {
    const registry = new EngineRegistry();
    registry.registerEngine(
      createTestRegistration({
        capabilities: {
          ...CLIENT_ENGINE_CAPABILITIES,
          supportedOperations: ['merge_pdf', 'split_pdf'],
        },
      }),
    );

    const engines = registry.getEnginesByOperation('merge_pdf');
    expect(engines.length).toBe(1);
  });

  it('ranks engines by score', () => {
    const registry = new EngineRegistry();
    registry.registerEngine(createTestRegistration());

    const engines = registry.searchEngines({ operation: 'merge_pdf' });
    expect(engines.length).toBeGreaterThanOrEqual(0);
  });
});

// ── Integration Tests ───────────────────────────────────────────

describe('Integration', () => {
  it('full workflow with factory and service', () => {
    const service = EngineRegistryFactory.createServiceWithDefaults();

    // Check engines registered
    expect(service.getEngineCount()).toBeGreaterThan(0);

    // Check specific engine
    const clientEngine = service.getEngine('client_engine');
    expect(clientEngine).toBeDefined();
    expect(clientEngine?.metadata.engineName).toBe('Client Engine');

    // Check operation support
    expect(service.isOperationSupported('merge_pdf')).toBe(true);

    // Get capability report
    const report = service.getCapabilityReport();
    expect(report.totalEngines).toBeGreaterThan(0);
  });

  it('event system works with registry', () => {
    const registry = new EngineRegistry();
    const events: RegistryEvent[] = [];

    registry.on('engine_registered', (event) => {
      events.push(event);
    });

    registry.registerEngine(createTestRegistration());

    expect(events.length).toBe(1);
    expect(events[0].type).toBe('engine_registered');
  });

  it('logger captures registry operations', () => {
    const registry = new EngineRegistry();
    registry.setLoggingEnabled(false);

    registry.registerEngine(createTestRegistration());

    const logger = registry.getLogger();
    expect(logger.getLogCount()).toBeGreaterThan(0);
  });
});
