// ============================================================
// PDFWorld Dashboard - API Tests
// ============================================================

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { dashboardApi, SystemStatus, ConversionStats, EngineStatus, JobInfo } from '../Services/api';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('DashboardApi', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  describe('getSystemStatus', () => {
    it('should fetch system status', async () => {
      const mockData: SystemStatus = {
        api_status: 'healthy',
        worker_status: 'healthy',
        libreoffice_status: 'healthy',
        browser_engine_status: 'healthy',
        redis_status: 'healthy',
        database_status: 'healthy',
        storage_status: 'healthy',
        queue_status: 'healthy',
        cpu_usage: 45.2,
        memory_usage: 62.5,
        disk_usage: 38.7,
        network_io: { bytes_sent: 1234567, bytes_recv: 7654321 },
        active_users: 125,
        active_jobs: 12,
        uptime: 1234567,
        timestamp: new Date().toISOString()
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData
      });

      const result = await dashboardApi.getSystemStatus();
      expect(result).toEqual(mockData);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/dashboard/system-status',
        expect.objectContaining({
          headers: { 'Content-Type': 'application/json' }
        })
      );
    });

    it('should throw error on failed request', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error'
      });

      await expect(dashboardApi.getSystemStatus()).rejects.toThrow('API error: 500 Internal Server Error');
    });
  });

  describe('getConversionStats', () => {
    it('should fetch conversion stats', async () => {
      const mockData: ConversionStats = {
        conversions_today: 150,
        conversions_this_month: 4500,
        success_rate: 98.5,
        failure_rate: 1.5,
        avg_conversion_time: 2300,
        avg_similarity: 95.2,
        top_file_types: [
          { format: 'pdf', count: 500 },
          { format: 'docx', count: 300 }
        ],
        avg_file_size: 2048000,
        engine_usage: {
          browser: 500,
          libreoffice: 800,
          microsoft: 200
        }
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData
      });

      const result = await dashboardApi.getConversionStats();
      expect(result).toEqual(mockData);
    });
  });

  describe('getEngineStatus', () => {
    it('should fetch engine status', async () => {
      const mockData: EngineStatus[] = [
        {
          name: 'browser',
          health: 'healthy',
          latency: 25,
          runtime: 12345,
          queue: 5,
          failures: 2,
          avg_similarity: 95.5,
          current_load: 45.2,
          memory_usage: 62.3
        },
        {
          name: 'libreoffice',
          health: 'healthy',
          latency: 45,
          runtime: 12345,
          queue: 8,
          failures: 1,
          avg_similarity: 97.8,
          current_load: 55.1,
          memory_usage: 71.2
        }
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData
      });

      const result = await dashboardApi.getEngineStatus();
      expect(result).toEqual(mockData);
      expect(result).toHaveLength(2);
    });
  });

  describe('getJobs', () => {
    it('should fetch jobs without filter', async () => {
      const mockData: JobInfo[] = [
        {
          id: '123',
          status: 'completed',
          file_name: 'test.pdf',
          input_format: 'pdf',
          output_format: 'docx',
          engine: 'browser',
          progress: 100,
          created_at: new Date().toISOString(),
          started_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
          estimated_completion: undefined,
          error_message: undefined
        }
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData
      });

      const result = await dashboardApi.getJobs();
      expect(result).toEqual(mockData);
    });

    it('should fetch jobs with status filter', async () => {
      const mockData: JobInfo[] = [];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData
      });

      await dashboardApi.getJobs('running', 10);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/dashboard/jobs?status=running&limit=10',
        expect.anything()
      );
    });
  });

  describe('Admin endpoints', () => {
    it('should call restart worker', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'success', message: 'Worker restart initiated' })
      });

      const result = await dashboardApi.restartWorker();
      expect(result.status).toBe('success');
    });

    it('should call clear queue', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'success', message: 'Queue cleared' })
      });

      const result = await dashboardApi.clearQueue();
      expect(result.status).toBe('success');
    });

    it('should call trigger benchmark', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'success', message: 'Benchmark triggered' })
      });

      const result = await dashboardApi.triggerBenchmark();
      expect(result.status).toBe('success');
    });

    it('should call trigger backup', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'success', message: 'Backup triggered' })
      });

      const result = await dashboardApi.triggerBackup();
      expect(result.status).toBe('success');
    });
  });
});
