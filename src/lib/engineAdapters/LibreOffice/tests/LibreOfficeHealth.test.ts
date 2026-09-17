import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LibreOfficeHealth } from '../LibreOfficeHealth';
import { LibreOfficeEventEmitter } from '../LibreOfficeEvents';
import { LibreOfficeClient } from '../LibreOfficeClient';

describe('LibreOfficeHealth', () => {
  let healthMonitor: LibreOfficeHealth;
  let mockClient: LibreOfficeClient;
  let events: LibreOfficeEventEmitter;

  beforeEach(() => {
    vi.useFakeTimers();
    mockClient = {
      healthCheck: vi.fn(),
      getConfig: vi.fn().mockReturnValue({
        circuitBreakerThreshold: 5,
        circuitBreakerResetMs: 60000,
      }),
    } as unknown as LibreOfficeClient;
    events = new LibreOfficeEventEmitter();
    healthMonitor = new LibreOfficeHealth(mockClient, events, 'adapter-1');
  });

  afterEach(() => {
    healthMonitor.stop();
    vi.useRealTimers();
  });

  it('starts with unknown status', () => {
    expect(healthMonitor.getStatus()).toBe('unknown');
  });

  it('is not available initially', () => {
    expect(healthMonitor.isAvailable()).toBe(false);
  });

  it('checks health and updates status', async () => {
    vi.mocked(mockClient.healthCheck).mockResolvedValue({
      status: 'healthy',
      healthy: true,
      uptime: 1000,
      libreoffice_version: '24.2.3',
      system_info: { cpu_usage_percent: 10, memory_usage_mb: 100 },
      active_jobs: 0,
      max_concurrent_jobs: 5,
      total_conversions: 10,
      failed_jobs: 0,
      storage_available: true,
    } as any);

    await healthMonitor.check();

    expect(healthMonitor.getStatus()).toBe('healthy');
    expect(healthMonitor.isAvailable()).toBe(true);
    expect(healthMonitor.getLastHealth()).toBeDefined();
  });

  it('handles health check failure', async () => {
    vi.mocked(mockClient.healthCheck).mockRejectedValue(new Error('Network error'));

    await healthMonitor.check();

    expect(healthMonitor.getStatus()).toBe('unknown');
    expect(healthMonitor.isAvailable()).toBe(false);
  });

  it('tracks circuit breaker failures', async () => {
    vi.mocked(mockClient.healthCheck).mockRejectedValue(new Error('fail'));

    for (let i = 0; i < 5; i++) {
      await healthMonitor.check();
    }

    const state = healthMonitor.getCircuitBreakerState();
    expect(state.failures).toBe(5);
    expect(state.state).toBe('open');
  });

  it('opens circuit breaker after threshold', async () => {
    vi.mocked(mockClient.healthCheck).mockRejectedValue(new Error('fail'));

    for (let i = 0; i < 4; i++) {
      await healthMonitor.check();
    }

    expect(healthMonitor.getCircuitBreakerState().state).toBe('closed');

    await healthMonitor.check();

    expect(healthMonitor.getCircuitBreakerState().state).toBe('open');
    expect(healthMonitor.isAvailable()).toBe(false);
  });

  it('resets circuit breaker on success', async () => {
    vi.mocked(mockClient.healthCheck).mockRejectedValue(new Error('fail'));

    for (let i = 0; i < 5; i++) {
      await healthMonitor.check();
    }

    vi.mocked(mockClient.healthCheck).mockResolvedValue({
      status: 'healthy',
      healthy: true,
      uptime: 1000,
      libreoffice_version: '24.2.3',
      system_info: {},
      active_jobs: 0,
      max_concurrent_jobs: 5,
      total_conversions: 0,
      failed_jobs: 0,
      storage_available: true,
    } as any);

    healthMonitor.resetCircuitBreaker();

    expect(healthMonitor.getCircuitBreakerState().state).toBe('closed');
    expect(healthMonitor.getCircuitBreakerState().failures).toBe(0);
  });

  it('records failure and updates circuit breaker', () => {
    healthMonitor.recordFailure();
    healthMonitor.recordFailure();
    healthMonitor.recordFailure();

    const state = healthMonitor.getCircuitBreakerState();
    expect(state.failures).toBe(3);
  });

  it('records success and decrements failures', () => {
    healthMonitor.recordFailure();
    healthMonitor.recordFailure();
    healthMonitor.recordSuccess();

    const state = healthMonitor.getCircuitBreakerState();
    expect(state.failures).toBe(1);
  });

  it('emits health changed event', async () => {
    const handler = vi.fn();
    events.on('HealthChanged', handler);

    vi.mocked(mockClient.healthCheck).mockResolvedValue({
      status: 'healthy',
      healthy: true,
      uptime: 1000,
      libreoffice_version: '24.2.3',
      system_info: {},
      active_jobs: 0,
      max_concurrent_jobs: 5,
      total_conversions: 0,
      failed_jobs: 0,
      storage_available: true,
    } as any);

    await healthMonitor.check();

    expect(handler).toHaveBeenCalled();
    const event = handler.mock.calls[0][0];
    expect(event.data?.oldStatus).toBe('unknown');
    expect(event.data?.newStatus).toBe('healthy');
  });

  it('emits circuit breaker opened event', async () => {
    const handler = vi.fn();
    events.on('CircuitBreakerOpened', handler);

    vi.mocked(mockClient.healthCheck).mockRejectedValue(new Error('fail'));

    for (let i = 0; i < 5; i++) {
      await healthMonitor.check();
    }

    expect(handler).toHaveBeenCalled();
  });

  it('starts and stops periodic checks', () => {
    healthMonitor.start(1000);
    healthMonitor.stop();
    healthMonitor.stop();
  });

  it('returns last health', () => {
    expect(healthMonitor.getLastHealth()).toBeNull();
  });
});
