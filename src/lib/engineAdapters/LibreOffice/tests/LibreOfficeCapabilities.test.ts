import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LibreOfficeCapabilities } from '../LibreOfficeCapabilities';
import { LibreOfficeClient } from '../LibreOfficeClient';
import { DEFAULT_LIBREOFFICE_CONFIG } from '../LibreOfficeConfig';

describe('LibreOfficeCapabilities', () => {
  let capabilities: LibreOfficeCapabilities;
  let mockClient: LibreOfficeClient;

  beforeEach(() => {
    mockClient = {
      getVersion: vi.fn(),
      getMetrics: vi.fn(),
      getConfig: vi.fn().mockReturnValue(DEFAULT_LIBREOFFICE_CONFIG),
    } as unknown as LibreOfficeClient;
    capabilities = new LibreOfficeCapabilities(mockClient);
  });

  it('starts with no cached capabilities', () => {
    expect(capabilities.getCached()).toBeNull();
  });

  it('starts with no version info', () => {
    expect(capabilities.getVersion()).toBeNull();
  });

  describe('discover', () => {
    it('discovers capabilities from server', async () => {
      const versionResponse = {
        service_name: 'libreoffice-server',
        version: '1.0.0',
        libreoffice_version: '24.2.3',
        python_version: '3.11.5',
        api_version: '1.0',
      };

      const metricsResponse = {
        total_conversions: 100,
        successful_conversions: 95,
        failed_conversions: 5,
        success_rate: 0.95,
        average_conversion_time_ms: 150.5,
        p95_conversion_time_ms: 300,
        p99_conversion_time_ms: 500,
        memory_usage_mb: 256,
        cpu_usage_percent: 45,
        queue_size: 0,
        active_workers: 2,
        uptime_seconds: 3600,
      };

      vi.mocked(mockClient.getVersion).mockResolvedValue(versionResponse);
      vi.mocked(mockClient.getMetrics).mockResolvedValue(metricsResponse);

      const caps = await capabilities.discover();

      expect(caps).toBeDefined();
      expect(caps.formats).toContain('docx');
      expect(caps.formats).toContain('xlsx');
      expect(caps.formats).toContain('pptx');
      expect(caps.pdfaSupport).toBe(true);
      expect(caps.fontEmbedding).toBe(true);
      expect(caps.unicodeSupport).toBe(true);
      expect(capabilities.getVersion()).toEqual(versionResponse);
      expect(capabilities.getServerMetrics()).toEqual(metricsResponse);
    });

    it('returns cached capabilities', async () => {
      vi.mocked(mockClient.getVersion).mockResolvedValue({} as any);
      vi.mocked(mockClient.getMetrics).mockResolvedValue({} as any);

      await capabilities.discover();
      const cached = capabilities.getCached();

      expect(cached).toBeDefined();
      expect(cached).toBe(capabilities.getCached());
    });

    it('handles server errors gracefully', async () => {
      vi.mocked(mockClient.getVersion).mockRejectedValue(new Error('fail'));
      vi.mocked(mockClient.getMetrics).mockRejectedValue(new Error('fail'));

      const caps = await capabilities.discover();

      expect(caps).toBeDefined();
      expect(caps.formats).toContain('docx');
    });
  });

  describe('buildOperations', () => {
    it('includes word-to-pdf for docx', async () => {
      vi.mocked(mockClient.getVersion).mockResolvedValue({} as any);
      vi.mocked(mockClient.getMetrics).mockResolvedValue({} as any);

      const caps = await capabilities.discover();

      expect(caps.operations).toContain('word-to-pdf');
    });

    it('includes excel-to-pdf for xlsx', async () => {
      vi.mocked(mockClient.getVersion).mockResolvedValue({} as any);
      vi.mocked(mockClient.getMetrics).mockResolvedValue({} as any);

      const caps = await capabilities.discover();

      expect(caps.operations).toContain('excel-to-pdf');
    });

    it('includes powerpoint-to-pdf for pptx', async () => {
      vi.mocked(mockClient.getVersion).mockResolvedValue({} as any);
      vi.mocked(mockClient.getMetrics).mockResolvedValue({} as any);

      const caps = await capabilities.discover();

      expect(caps.operations).toContain('powerpoint-to-pdf');
    });
  });

  describe('maxFileSize', () => {
    it('returns configured max file size', async () => {
      vi.mocked(mockClient.getVersion).mockResolvedValue({} as any);
      vi.mocked(mockClient.getMetrics).mockResolvedValue({} as any);

      const caps = await capabilities.discover();

      expect(caps.maxFileSize).toBe(DEFAULT_LIBREOFFICE_CONFIG.maxFileSize);
    });
  });
});
