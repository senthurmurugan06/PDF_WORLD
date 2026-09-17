import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LibreOfficeClient } from '../LibreOfficeClient';
import { DEFAULT_LIBREOFFICE_CONFIG } from '../LibreOfficeConfig';
import { LibreOfficeError } from '../LibreOfficeErrors';

describe('LibreOfficeClient', () => {
  let client: LibreOfficeClient;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
    client = new LibreOfficeClient({ ...DEFAULT_LIBREOFFICE_CONFIG });
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it('creates client with config', () => {
    expect(client.getConfig().endpoint).toBe('http://localhost:8000');
  });

  it('updates config', () => {
    client.updateConfig({ endpoint: 'http://changed:9000' });
    expect(client.getConfig().endpoint).toBe('http://changed:9000');
  });

  describe('healthCheck', () => {
    it('calls health endpoint', async () => {
      const healthResponse = {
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
      };

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(healthResponse),
      } as Response);

      const result = await client.healthCheck();

      expect(result.status).toBe('healthy');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/v1/health',
        expect.objectContaining({ method: 'GET' })
      );
    });
  });

  describe('getVersion', () => {
    it('calls version endpoint', async () => {
      const versionResponse = {
        libreoffice_version: '24.2.3',
        build_id: '24.2.3.2',
        platform: 'x86_64',
        features: ['pdf', 'png'],
      };

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(versionResponse),
      } as Response);

      const result = await client.getVersion();

      expect(result.libreoffice_version).toBe('24.2.3');
    });
  });

  describe('submitConversion', () => {
    it('submits conversion with FormData', async () => {
      const response = { job_id: 'job-123', status: 'pending' };

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(response),
      } as Response);

      const file = new File(['test'], 'test.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      const result = await client.submitConversion({
        file,
        inputFormat: 'docx',
        outputFormat: 'pdf',
      });

      expect(result.job_id).toBe('job-123');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/v1/convert',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('getJobStatus', () => {
    it('gets job status', async () => {
      const jobStatus = {
        job_id: 'job-123',
        status: 'completed',
        progress: 100,
        result_url: '/download/job-123',
      };

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(jobStatus),
      } as Response);

      const result = await client.getJobStatus('job-123');

      expect(result.job_id).toBe('job-123');
      expect(result.status).toBe('completed');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/v1/jobs/job-123',
        expect.objectContaining({ method: 'GET' })
      );
    });
  });

  describe('cancelJob', () => {
    it('cancels job', async () => {
      const response = { job_id: 'job-123', status: 'cancelled', message: 'Cancelled' };

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(response),
      } as Response);

      const result = await client.cancelJob('job-123');

      expect(result.status).toBe('cancelled');
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/v1/jobs/job-123/cancel',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  describe('downloadOutput', () => {
    it('downloads output as blob', async () => {
      const blob = new Blob(['data'], { type: 'application/pdf' });

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(blob),
      } as Response);

      const result = await client.downloadOutput('job-123');

      expect(result).toBe(blob);
    });

    it('throws on download error', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: false,
        status: 404,
        text: () => Promise.resolve('Not found'),
      } as Response);

      await expect(client.downloadOutput('job-123')).rejects.toThrow(LibreOfficeError);
    });
  });

  describe('getMetrics', () => {
    it('gets metrics', async () => {
      const metrics = { total_conversions: 100, success_rate: 0.95 };

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(metrics),
      } as Response);

      const result = await client.getMetrics();

      expect(result.total_conversions).toBe(100);
    });
  });

  describe('error handling', () => {
    it('throws on non-ok response', async () => {
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: false,
        status: 500,
        text: () => Promise.resolve('{"error": "Server error"}'),
      } as Response);

      await expect(client.healthCheck()).rejects.toThrow(LibreOfficeError);
    });

    it('handles network errors', async () => {
      vi.mocked(globalThis.fetch).mockRejectedValue(new Error('ECONNREFUSED'));

      await expect(client.healthCheck()).rejects.toThrow(LibreOfficeError);
    });

    it('adds Authorization header when apiKey is set', async () => {
      const clientWithKey = new LibreOfficeClient({
        ...DEFAULT_LIBREOFFICE_CONFIG,
        apiKey: 'test-api-key',
      });

      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: 'healthy' }),
      } as Response);

      await clientWithKey.healthCheck();

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer test-api-key',
          }),
        })
      );
    });
  });
});
