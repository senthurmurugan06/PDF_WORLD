// ============================================================
// Dashboard Hooks
// ============================================================

import { useEffect, useCallback, useRef } from 'react';
import { useDashboardStore } from '../Services/dashboardStore';
import type { LogFilter, TimeRange } from '../types';

// ============================================================
// useDashboardData - Main data fetching hook
// ============================================================
export function useDashboardData() {
  const {
    fetchSystemHealth,
    fetchSystemMetrics,
    fetchConversionMetrics,
    fetchEngineMetrics,
    fetchJobs,
    fetchJobStatistics,
    fetchBenchmarks,
    fetchRegressions,
    fetchAIMetrics,
    fetchUserAnalytics,
    fetchQueueMetrics,
    fetchStorageMetrics,
    fetchLogs,
    fetchAlerts,
    fetchSecurityMetrics,
    fetchReports
  } = useDashboardStore();

  const fetchAll = useCallback(async () => {
    await Promise.allSettled([
      fetchSystemHealth(),
      fetchSystemMetrics(),
      fetchConversionMetrics(),
      fetchEngineMetrics(),
      fetchJobs(),
      fetchJobStatistics(),
      fetchBenchmarks(),
      fetchRegressions(),
      fetchAIMetrics(),
      fetchUserAnalytics(),
      fetchQueueMetrics(),
      fetchStorageMetrics(),
      fetchLogs(),
      fetchAlerts(),
      fetchSecurityMetrics(),
      fetchReports()
    ]);
  }, [
    fetchSystemHealth,
    fetchSystemMetrics,
    fetchConversionMetrics,
    fetchEngineMetrics,
    fetchJobs,
    fetchJobStatistics,
    fetchBenchmarks,
    fetchRegressions,
    fetchAIMetrics,
    fetchUserAnalytics,
    fetchQueueMetrics,
    fetchStorageMetrics,
    fetchLogs,
    fetchAlerts,
    fetchSecurityMetrics,
    fetchReports
  ]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return { refresh: fetchAll };
}

// ============================================================
// useAutoRefresh - Auto-refresh data at intervals
// ============================================================
export function useAutoRefresh(intervalMs: number = 30000) {
  const { refresh } = useDashboardData();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(refresh, intervalMs);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [refresh, intervalMs]);

  const pause = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const resume = useCallback(() => {
    pause();
    intervalRef.current = setInterval(refresh, intervalMs);
  }, [pause, refresh, intervalMs]);

  return { pause, resume };
}

// ============================================================
// useSystemHealth - System health data
// ============================================================
export function useSystemHealth() {
  const { systemHealth, fetchSystemHealth } = useDashboardStore();
  return { health: systemHealth, refresh: fetchSystemHealth };
}

// ============================================================
// useSystemMetrics - System metrics data
// ============================================================
export function useSystemMetrics() {
  const { systemMetrics, fetchSystemMetrics } = useDashboardStore();
  return { metrics: systemMetrics, refresh: fetchSystemMetrics };
}

// ============================================================
// useConversionMetrics - Conversion metrics data
// ============================================================
export function useConversionMetrics(timeRange?: TimeRange) {
  const { conversionMetrics, fetchConversionMetrics } = useDashboardStore();

  const refresh = useCallback(() => {
    fetchConversionMetrics(timeRange);
  }, [fetchConversionMetrics, timeRange]);

  return { metrics: conversionMetrics, refresh };
}

// ============================================================
// useEngineMetrics - Engine metrics data
// ============================================================
export function useEngineMetrics() {
  const { engines, fetchEngineMetrics } = useDashboardStore();
  return { engines, refresh: fetchEngineMetrics };
}

// ============================================================
// useJobs - Job listing and statistics
// ============================================================
export function useJobs(status?: string, limit?: number) {
  const { jobs, jobStats, fetchJobs, fetchJobStatistics, cancelJob, retryJob } = useDashboardStore();

  const filteredJobs = status ? jobs.filter((j) => j.status === status) : jobs;
  const limitedJobs = limit ? filteredJobs.slice(0, limit) : filteredJobs;

  const refresh = useCallback(() => {
    fetchJobs(status, limit);
    fetchJobStatistics();
  }, [fetchJobs, fetchJobStatistics, status, limit]);

  return {
    jobs: limitedJobs,
    statistics: jobStats,
    refresh,
    cancelJob,
    retryJob
  };
}

// ============================================================
// useBenchmarks - Benchmark data
// ============================================================
export function useBenchmarks(engine?: string, limit?: number) {
  const { benchmarks, regressions, fetchBenchmarks, fetchRegressions } = useDashboardStore();

  const refresh = useCallback(() => {
    fetchBenchmarks(engine, limit);
    fetchRegressions();
  }, [fetchBenchmarks, fetchRegressions, engine, limit]);

  return { benchmarks, regressions, refresh };
}

// ============================================================
// useAIMetrics - AI metrics data
// ============================================================
export function useAIMetrics() {
  const { aiMetrics, fetchAIMetrics } = useDashboardStore();
  return { metrics: aiMetrics, refresh: fetchAIMetrics };
}

// ============================================================
// useUserAnalytics - User analytics data
// ============================================================
export function useUserAnalytics() {
  const { userAnalytics, fetchUserAnalytics } = useDashboardStore();
  return { analytics: userAnalytics, refresh: fetchUserAnalytics };
}

// ============================================================
// useQueueMetrics - Queue metrics data
// ============================================================
export function useQueueMetrics() {
  const { queueMetrics, fetchQueueMetrics } = useDashboardStore();
  return { metrics: queueMetrics, refresh: fetchQueueMetrics };
}

// ============================================================
// useStorageMetrics - Storage metrics data
// ============================================================
export function useStorageMetrics() {
  const { storageMetrics, fetchStorageMetrics } = useDashboardStore();
  return { metrics: storageMetrics, refresh: fetchStorageMetrics };
}

// ============================================================
// useSystemLogs - System logs with filtering
// ============================================================
export function useSystemLogs(filter?: LogFilter) {
  const { logs, fetchLogs } = useDashboardStore();

  const refresh = useCallback(() => {
    fetchLogs(filter);
  }, [fetchLogs, filter]);

  return { logs, refresh };
}

// ============================================================
// useAlerts - Alert management
// ============================================================
export function useAlerts() {
  const { alerts, fetchAlerts, acknowledgeAlert, resolveAlert } = useDashboardStore();

  const unacknowledged = alerts.filter((a) => !a.acknowledged);
  const unresolved = alerts.filter((a) => !a.resolvedAt);
  const critical = alerts.filter((a) => a.severity === 'critical');

  return {
    alerts,
    unacknowledged,
    unresolved,
    critical,
    refresh: fetchAlerts,
    acknowledge: acknowledgeAlert,
    resolve: resolveAlert
  };
}

// ============================================================
// useSecurityMetrics - Security metrics data
// ============================================================
export function useSecurityMetrics() {
  const { securityMetrics, fetchSecurityMetrics } = useDashboardStore();
  return { metrics: securityMetrics, refresh: fetchSecurityMetrics };
}

// ============================================================
// useReports - Report generation and listing
// ============================================================
export function useReports() {
  const { reports, fetchReports } = useDashboardStore();
  return { reports, refresh: fetchReports };
}

// ============================================================
// useAdminActions - Admin action hooks
// ============================================================
export function useAdminActions() {
  const {
    restartWorker,
    restartLibreOffice,
    clearQueue,
    deleteTempFiles,
    triggerBenchmark,
    triggerBackup,
    reloadConfig,
    exportData
  } = useDashboardStore();

  return {
    restartWorker,
    restartLibreOffice,
    clearQueue,
    deleteTempFiles,
    triggerBenchmark,
    triggerBackup,
    reloadConfig,
    exportData
  };
}

// ============================================================
// useWebSocket - WebSocket connection management
// ============================================================
export function useWebSocket() {
  const { wsConnected, connectWebSocket, disconnectWebSocket } = useDashboardStore();

  useEffect(() => {
    connectWebSocket();
    return () => disconnectWebSocket();
  }, [connectWebSocket, disconnectWebSocket]);

  return { connected: wsConnected };
}
