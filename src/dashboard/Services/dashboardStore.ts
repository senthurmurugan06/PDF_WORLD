// ============================================================
// Dashboard Store - Zustand State Management
// ============================================================

import { create } from 'zustand';
import type {
  DashboardState,
  SystemHealth,
  SystemMetrics,
  ConversionMetrics,
  EngineMetric,
  DashboardJob,
  QueueMetrics,
  SystemLog,
  Alert,
  LogFilter,
  TimeRange
} from '../types';
import { dashboardApi, dashboardWs } from '../Services/dashboardApi';
import {
  mockSystemHealth,
  mockSystemMetrics,
  mockConversionMetrics,
  mockEngineMetrics,
  mockJobs,
  mockJobStatistics,
  mockBenchmarks,
  mockRegressions,
  mockAIMetrics,
  mockUserAnalytics,
  mockQueueMetrics,
  mockStorageMetrics,
  mockLogs,
  mockAlerts,
  mockSecurityMetrics,
  mockReports
} from '../Services/mockData';

// ============================================================
// Actions Interface
// ============================================================
interface DashboardActions {
  // Fetch actions
  fetchSystemHealth: () => Promise<void>;
  fetchSystemMetrics: () => Promise<void>;
  fetchConversionMetrics: (timeRange?: TimeRange) => Promise<void>;
  fetchEngineMetrics: () => Promise<void>;
  fetchJobs: (status?: string, limit?: number) => Promise<void>;
  fetchJobStatistics: () => Promise<void>;
  fetchBenchmarks: (engine?: string, limit?: number) => Promise<void>;
  fetchRegressions: () => Promise<void>;
  fetchAIMetrics: () => Promise<void>;
  fetchUserAnalytics: () => Promise<void>;
  fetchQueueMetrics: () => Promise<void>;
  fetchStorageMetrics: () => Promise<void>;
  fetchLogs: (filter?: LogFilter) => Promise<void>;
  fetchAlerts: () => Promise<void>;
  fetchSecurityMetrics: () => Promise<void>;
  fetchReports: () => Promise<void>;

  // Admin actions
  acknowledgeAlert: (alertId: string) => Promise<void>;
  resolveAlert: (alertId: string) => Promise<void>;
  cancelJob: (jobId: string) => Promise<void>;
  retryJob: (jobId: string) => Promise<void>;
  restartWorker: () => Promise<void>;
  restartLibreOffice: () => Promise<void>;
  clearQueue: () => Promise<void>;
  deleteTempFiles: () => Promise<void>;
  triggerBenchmark: () => Promise<void>;
  triggerBackup: () => Promise<void>;
  reloadConfig: () => Promise<void>;

  // Export
  exportData: (format: string, dataType: string) => Promise<void>;

  // WebSocket
  connectWebSocket: () => void;
  disconnectWebSocket: () => void;

  // State setters
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setWsConnected: (connected: boolean) => void;
}

// ============================================================
// Store Type
// ============================================================
type DashboardStore = DashboardState & DashboardActions;

// ============================================================
// Use Mock Data Flag (toggle for development)
// ============================================================
const USE_MOCK_DATA = true;

// ============================================================
// Store Implementation
// ============================================================
export const useDashboardStore = create<DashboardStore>((set, get) => ({
  // Initial state
  systemHealth: null,
  systemMetrics: null,
  conversionMetrics: null,
  engines: [],
  jobs: [],
  jobStats: null,
  benchmarks: [],
  regressions: [],
  aiMetrics: null,
  userAnalytics: null,
  queueMetrics: null,
  storageMetrics: null,
  logs: [],
  alerts: [],
  securityMetrics: null,
  reports: [],
  isLoading: false,
  error: null,
  lastUpdated: new Date().toISOString(),
  wsConnected: false,

  // ============================================================
  // Fetch Actions
  // ============================================================
  fetchSystemHealth: async () => {
    try {
      const data = USE_MOCK_DATA ? mockSystemHealth() : await dashboardApi.getSystemHealth();
      set({ systemHealth: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch system health' });
    }
  },

  fetchSystemMetrics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockSystemMetrics() : await dashboardApi.getSystemMetrics();
      set({ systemMetrics: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch system metrics' });
    }
  },

  fetchConversionMetrics: async (timeRange?: TimeRange) => {
    try {
      const data = USE_MOCK_DATA ? mockConversionMetrics() : await dashboardApi.getConversionMetrics(timeRange);
      set({ conversionMetrics: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch conversion metrics' });
    }
  },

  fetchEngineMetrics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockEngineMetrics() : await dashboardApi.getEngineMetrics();
      set({ engines: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch engine metrics' });
    }
  },

  fetchJobs: async (status?: string, limit?: number) => {
    try {
      const data = USE_MOCK_DATA ? mockJobs(limit || 20) : await dashboardApi.getJobs(status, limit);
      set({ jobs: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch jobs' });
    }
  },

  fetchJobStatistics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockJobStatistics() : await dashboardApi.getJobStatistics();
      set({ jobStats: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch job statistics' });
    }
  },

  fetchBenchmarks: async (engine?: string, limit?: number) => {
    try {
      const data = USE_MOCK_DATA ? mockBenchmarks(limit || 10) : await dashboardApi.getBenchmarks(engine, limit);
      set({ benchmarks: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch benchmarks' });
    }
  },

  fetchRegressions: async () => {
    try {
      const data = USE_MOCK_DATA ? mockRegressions() : await dashboardApi.getRegressions();
      set({ regressions: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch regressions' });
    }
  },

  fetchAIMetrics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockAIMetrics() : await dashboardApi.getAIMetrics();
      set({ aiMetrics: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch AI metrics' });
    }
  },

  fetchUserAnalytics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockUserAnalytics() : await dashboardApi.getUserAnalytics();
      set({ userAnalytics: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch user analytics' });
    }
  },

  fetchQueueMetrics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockQueueMetrics() : await dashboardApi.getQueueMetrics();
      set({ queueMetrics: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch queue metrics' });
    }
  },

  fetchStorageMetrics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockStorageMetrics() : await dashboardApi.getStorageMetrics();
      set({ storageMetrics: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch storage metrics' });
    }
  },

  fetchLogs: async (filter?: LogFilter) => {
    try {
      const data = USE_MOCK_DATA ? mockLogs(50) : await dashboardApi.getLogs(filter);
      set({ logs: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch logs' });
    }
  },

  fetchAlerts: async () => {
    try {
      const data = USE_MOCK_DATA ? mockAlerts() : await dashboardApi.getAlerts();
      set({ alerts: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch alerts' });
    }
  },

  fetchSecurityMetrics: async () => {
    try {
      const data = USE_MOCK_DATA ? mockSecurityMetrics() : await dashboardApi.getSecurityMetrics();
      set({ securityMetrics: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch security metrics' });
    }
  },

  fetchReports: async () => {
    try {
      const data = USE_MOCK_DATA ? mockReports() : await dashboardApi.getReports();
      set({ reports: data, lastUpdated: new Date().toISOString() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to fetch reports' });
    }
  },

  // ============================================================
  // Admin Actions
  // ============================================================
  acknowledgeAlert: async (alertId: string) => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.acknowledgeAlert(alertId);
      const { alerts } = get();
      set({
        alerts: alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to acknowledge alert' });
    }
  },

  resolveAlert: async (alertId: string) => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.resolveAlert(alertId);
      const { alerts } = get();
      set({
        alerts: alerts.map((a) =>
          a.id === alertId ? { ...a, resolvedAt: new Date().toISOString() } : a
        )
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to resolve alert' });
    }
  },

  cancelJob: async (jobId: string) => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.cancelJob(jobId);
      const { jobs } = get();
      set({
        jobs: jobs.map((j) => (j.id === jobId ? { ...j, status: 'cancelled' as const } : j))
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to cancel job' });
    }
  },

  retryJob: async (jobId: string) => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.retryJob(jobId);
      const { jobs } = get();
      set({
        jobs: jobs.map((j) => (j.id === jobId ? { ...j, status: 'queued' as const, progress: 0 } : j))
      });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to retry job' });
    }
  },

  restartWorker: async () => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.restartWorker();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to restart worker' });
    }
  },

  restartLibreOffice: async () => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.restartLibreOffice();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to restart LibreOffice' });
    }
  },

  clearQueue: async () => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.clearQueue();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to clear queue' });
    }
  },

  deleteTempFiles: async () => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.deleteTempFiles();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to delete temp files' });
    }
  },

  triggerBenchmark: async () => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.triggerBenchmark();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to trigger benchmark' });
    }
  },

  triggerBackup: async () => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.triggerBackup();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to trigger backup' });
    }
  },

  reloadConfig: async () => {
    try {
      if (!USE_MOCK_DATA) await dashboardApi.reloadConfig();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to reload config' });
    }
  },

  // ============================================================
  // Export
  // ============================================================
  exportData: async (format: string, dataType: string) => {
    try {
      if (!USE_MOCK_DATA) {
        const blob = await dashboardApi.exportData(format as 'csv' | 'excel' | 'pdf' | 'json', dataType);
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${dataType}-export.${format}`;
        a.click();
        window.URL.revokeObjectURL(url);
      }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Failed to export data' });
    }
  },

  // ============================================================
  // WebSocket
  // ============================================================
  connectWebSocket: () => {
    dashboardWs.connect();

    dashboardWs.on('connected', () => {
      set({ wsConnected: true });
    });

    dashboardWs.on('disconnected', () => {
      set({ wsConnected: false });
    });

    dashboardWs.on('system_health', (data) => {
      set({ systemHealth: data as SystemHealth, lastUpdated: new Date().toISOString() });
    });

    dashboardWs.on('system_metrics', (data) => {
      set({ systemMetrics: data as SystemMetrics, lastUpdated: new Date().toISOString() });
    });

    dashboardWs.on('conversion_metrics', (data) => {
      set({ conversionMetrics: data as ConversionMetrics, lastUpdated: new Date().toISOString() });
    });

    dashboardWs.on('engine_metrics', (data) => {
      set({ engines: data as EngineMetric[], lastUpdated: new Date().toISOString() });
    });

    dashboardWs.on('job_update', (data) => {
      const job = data as DashboardJob;
      const { jobs } = get();
      const idx = jobs.findIndex((j) => j.id === job.id);
      if (idx !== -1) {
        const newJobs = [...jobs];
        newJobs[idx] = job;
        set({ jobs: newJobs });
      }
    });

    dashboardWs.on('queue_metrics', (data) => {
      set({ queueMetrics: data as QueueMetrics, lastUpdated: new Date().toISOString() });
    });

    dashboardWs.on('alert', (data) => {
      const alert = data as Alert;
      const { alerts } = get();
      set({ alerts: [alert, ...alerts] });
    });

    dashboardWs.on('log', (data) => {
      const log = data as SystemLog;
      const { logs } = get();
      set({ logs: [log, ...logs].slice(0, 100) });
    });
  },

  disconnectWebSocket: () => {
    dashboardWs.disconnect();
    set({ wsConnected: false });
  },

  // ============================================================
  // State Setters
  // ============================================================
  setLoading: (loading: boolean) => set({ isLoading: loading }),
  setError: (error: string | null) => set({ error }),
  setWsConnected: (connected: boolean) => set({ wsConnected: connected })
}));
