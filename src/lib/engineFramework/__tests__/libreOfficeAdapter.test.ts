import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LibreOfficeAdapter, createLibreOfficeAdapter } from '../LibreOfficeAdapter';

describe('LibreOfficeAdapter', () => {
  let adapter: LibreOfficeAdapter;
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    adapter = new LibreOfficeAdapter('lo-1', 'LibreOffice Test', {
      endpoint: 'http://localhost:8000',
      timeout: 5000,
      retryAttempts: 1,
      retryDelay: 100,
    });
    fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should create adapter with default config', () => {
      const defaultAdapter = new LibreOfficeAdapter('lo-2', 'Default');
      expect(defaultAdapter).toBeDefined();
    });

    it('should create adapter with custom config', () => {
      expect(adapter).toBeDefined();
    });
  });

  describe('onGetCapabilities', () => {
    it('should return supported formats', () => {
      const caps = (adapter as any).onGetCapabilities();
      expect(caps.formats).toContain('docx');
      expect(caps.formats).toContain('xlsx');
      expect(caps.formats).toContain('pptx');
      expect(caps.formats).toContain('odt');
    });

    it('should return supported operations', () => {
      const caps = (adapter as any).onGetCapabilities();
      expect(caps.operations).toContain('word-to-pdf');
      expect(caps.operations).toContain('excel-to-pdf');
      expect(caps.operations).toContain('powerpoint-to-pdf');
    });

    it('should return max file size', () => {
      const caps = (adapter as any).onGetCapabilities();
      expect(caps.maxFileSize).toBe(200 * 1024 * 1024);
    });

    it('should support PDF/A', () => {
      const caps = (adapter as any).onGetCapabilities();
      expect(caps.pdfaSupport).toBe(true);
    });

    it('should support font embedding', () => {
      const caps = (adapter as any).onGetCapabilities();
      expect(caps.fontEmbedding).toBe(true);
    });
  });

  describe('supportsOperation', () => {
    it('should support word-to-pdf', () => {
      expect(adapter.supportsOperation('word-to-pdf')).toBe(true);
    });

    it('should support excel-to-pdf', () => {
      expect(adapter.supportsOperation('excel-to-pdf')).toBe(true);
    });

    it('should support powerpoint-to-pdf', () => {
      expect(adapter.supportsOperation('powerpoint-to-pdf')).toBe(true);
    });

    it('should not support unknown operations', () => {
      expect(adapter.supportsOperation('unknown-op' as any)).toBe(false);
    });
  });

  describe('onInitialize', () => {
    it('should throw when fetch fails', async () => {
      const badAdapter = new LibreOfficeAdapter('lo-bad', 'Bad', {
        endpoint: 'http://localhost:9999',
        timeout: 100,
        retryAttempts: 0,
        retryDelay: 0,
      });
      vi.spyOn(badAdapter as any, 'fetchWithRetry').mockRejectedValue(new Error('Network error'));

      await expect((badAdapter as any).onInitialize()).rejects.toThrow();
    });

    it('should succeed when service is healthy', async () => {
      const goodAdapter = new LibreOfficeAdapter('lo-good', 'Good', {
        endpoint: 'http://localhost:8000',
        timeout: 1000,
        retryAttempts: 0,
        retryDelay: 0,
      });
      vi.spyOn(goodAdapter as any, 'fetchWithRetry').mockResolvedValue({ status: 'healthy' });

      await expect((goodAdapter as any).onInitialize()).resolves.toBeUndefined();
    });

    it('should throw when service is unhealthy', async () => {
      const unhealthyAdapter = new LibreOfficeAdapter('lo-unhealthy', 'Unhealthy', {
        endpoint: 'http://localhost:8000',
        timeout: 1000,
        retryAttempts: 0,
        retryDelay: 0,
      });
      vi.spyOn(unhealthyAdapter as any, 'fetchWithRetry').mockResolvedValue({ status: 'unhealthy' });

      await expect((unhealthyAdapter as any).onInitialize()).rejects.toThrow();
    });
  });

  describe('fetchServiceMetrics', () => {
    it('should throw when service is unreachable', async () => {
      fetchSpy.mockRejectedValue(new Error('Network error'));
      await expect(adapter.fetchServiceMetrics()).rejects.toThrow();
    });
  });

  describe('getJobStatus', () => {
    it('should throw when service is unreachable', async () => {
      fetchSpy.mockRejectedValue(new Error('Network error'));
      await expect(adapter.getJobStatus('nonexistent')).rejects.toThrow();
    });
  });

  describe('cancelJob', () => {
    it('should throw when service is unreachable', async () => {
      fetchSpy.mockRejectedValue(new Error('Network error'));
      await expect(adapter.cancelJob('nonexistent')).rejects.toThrow();
    });
  });
});

describe('createLibreOfficeAdapter', () => {
  it('should create adapter from config', () => {
    const adapter = createLibreOfficeAdapter('lo-factory', 'Factory Test', {
      enabled: true,
      priority: 1,
      weight: 1,
      fallbackOrder: 1,
      timeout: 30000,
      retryPolicy: { maxRetries: 3, backoffMs: 1000 },
      concurrencyLimit: 5,
      endpoint: 'http://localhost:8000',
    });
    expect(adapter).toBeInstanceOf(LibreOfficeAdapter);
  });
});
