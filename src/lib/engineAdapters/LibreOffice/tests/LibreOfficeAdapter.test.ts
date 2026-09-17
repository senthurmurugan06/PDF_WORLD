import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LibreOfficeAdapter } from '../LibreOfficeAdapter';


describe('LibreOfficeAdapter', () => {
  let adapter: LibreOfficeAdapter;
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    vi.useFakeTimers();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        status: 'healthy',
        healthy: true,
        uptime: 1000,
        libreoffice_version: '24.2.3',
        system_info: { cpu_usage_percent: 10 },
        active_jobs: 0,
        max_concurrent_jobs: 5,
        total_conversions: 0,
        failed_jobs: 0,
        storage_available: true,
      }),
      blob: () => Promise.resolve(new Blob()),
    });

    adapter = new LibreOfficeAdapter('test-adapter', 'Test LibreOffice');
    await adapter.initialize({
      enabled: true,
      priority: 1,
      weight: 1,
      fallbackOrder: 1,
      timeout: 30000,
      retryPolicy: { maxRetries: 3, backoffMs: 1000 },
      concurrencyLimit: 5,
    });
  });

  afterEach(() => {
    adapter?.shutdown?.();
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  describe('initialization', () => {
    it('initializes successfully', () => {
      expect(adapter.isAvailable()).toBe(true);
    });

    it('has correct properties', () => {
      expect(adapter.id).toBe('test-adapter');
      expect(adapter.name).toBe('Test LibreOffice');
      expect(adapter.type).toBe('libreoffice');
    });
  });

  describe('healthCheck', () => {
    it('returns health status', async () => {
      const health = await adapter.healthCheck();

      expect(health).toBeDefined();
      expect(health.status).toBeDefined();
      expect(health.lastHealthCheck).toBeDefined();
      expect(health.uptime).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getCapabilities', () => {
    it('returns capabilities', () => {
      const caps = adapter.getCapabilities();

      expect(caps).toBeDefined();
      expect(caps.formats).toContain('docx');
      expect(caps.formats).toContain('xlsx');
      expect(caps.formats).toContain('pptx');
      expect(caps.operations).toContain('word-to-pdf');
      expect(caps.operations).toContain('excel-to-pdf');
      expect(caps.operations).toContain('powerpoint-to-pdf');
      expect(caps.maxFileSize).toBeGreaterThan(0);
      expect(caps.fontEmbedding).toBe(true);
      expect(caps.unicodeSupport).toBe(true);
    });
  });

  describe('getMetrics', () => {
    it('returns metrics', () => {
      const metrics = adapter.getMetrics();

      expect(metrics).toBeDefined();
      expect(metrics.totalConversions).toBeGreaterThanOrEqual(0);
      expect(metrics.successRate).toBeGreaterThanOrEqual(0);
      expect(metrics.failureRate).toBeGreaterThanOrEqual(0);
      expect(metrics.lastUpdated).toBeDefined();
    });
  });

  describe('supportsOperation', () => {
    it('supports word-to-pdf', () => {
      expect(adapter.supportsOperation('word-to-pdf')).toBe(true);
    });

    it('supports excel-to-pdf', () => {
      expect(adapter.supportsOperation('excel-to-pdf')).toBe(true);
    });

    it('supports powerpoint-to-pdf', () => {
      expect(adapter.supportsOperation('powerpoint-to-pdf')).toBe(true);
    });

    it('does not support unknown operations', () => {
      expect(adapter.supportsOperation('unknown-operation' as any)).toBe(false);
    });
  });

  describe('adapter-specific components', () => {
    it('has event emitter', () => {
      expect(adapter.getEvents()).toBeDefined();
    });

    it('has client', () => {
      expect(adapter.getClient()).toBeDefined();
    });

    it('has health monitor', () => {
      expect(adapter.getHealthMonitor()).toBeDefined();
    });

    it('has capabilities manager', () => {
      expect(adapter.getCapabilitiesManager()).toBeDefined();
    });

    it('has metrics collector', () => {
      expect(adapter.getMetricsCollector()).toBeDefined();
    });

    it('has validator', () => {
      expect(adapter.getValidator()).toBeDefined();
    });

    it('returns adapter config', () => {
      expect(adapter.getLoConfig()).toBeDefined();
      expect(adapter.getLoConfig().endpoint).toBe('http://localhost:8000');
    });
  });

  describe('error handling', () => {
    it('rejects conversion when not initialized', async () => {
      const uninitAdapter = new LibreOfficeAdapter('uninit', 'Uninit');

      await expect(uninitAdapter.execute({
        operation: 'word-to-pdf',
        inputFormat: 'docx',
        outputFormat: 'pdf',
        data: new ArrayBuffer(100),
      })).rejects.toThrow(/not initialized/);
    });
  });
});
