// ============================================================
// PDFWorld Dashboard - Real-time Data Hooks
// ============================================================

import { useState, useEffect, useCallback, useRef } from 'react';
import { dashboardWs, WebSocketMessage } from '../Services/websocket';
import { dashboardApi, SystemStatus, ConversionStats, EngineStatus, JobInfo, AlertInfo, LogEntry } from '../Services/api';

// ============================================================
// Hook: Use Real-time Data
// ============================================================

export function useRealtimeData<T>(
  type: string,
  fetcher: () => Promise<T>,
  interval?: number
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const result = await fetcher();
      setData(result);
      setLastUpdated(new Date());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, [fetcher]);

  useEffect(() => {
    fetchData();

    const unsubscribe = dashboardWs.onMessage(type, (message: WebSocketMessage) => {
      if (message.data) {
        setData(message.data as T);
        setLastUpdated(new Date());
      }
    });

    if (interval) {
      intervalRef.current = setInterval(fetchData, interval);
    }

    return () => {
      unsubscribe();
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchData, type, interval]);

  return { data, loading, error, lastUpdated, refresh: fetchData };
}

// ============================================================
// Hook: Use System Status
// ============================================================

export function useSystemStatus() {
  return useRealtimeData<SystemStatus>(
    'system_metrics',
    () => dashboardApi.getSystemStatus(),
    5000
  );
}

// ============================================================
// Hook: Use Conversion Stats
// ============================================================

export function useConversionStats() {
  return useRealtimeData<ConversionStats>(
    'conversion_stats',
    () => dashboardApi.getConversionStats(),
    30000
  );
}

// ============================================================
// Hook: Use Engine Status
// ============================================================

export function useEngineStatus() {
  return useRealtimeData<EngineStatus[]>(
    'engine_status',
    () => dashboardApi.getEngineStatus(),
    10000
  );
}

// ============================================================
// Hook: Use Jobs
// ============================================================

export function useJobs(status?: string, limit?: number) {
  return useRealtimeData<JobInfo[]>(
    'jobs',
    () => dashboardApi.getJobs(status, limit),
    5000
  );
}

// ============================================================
// Hook: Use Alerts
// ============================================================

export function useAlerts(limit?: number) {
  return useRealtimeData<AlertInfo[]>(
    'alerts',
    () => dashboardApi.getAlerts(limit),
    30000
  );
}

// ============================================================
// Hook: Use Logs
// ============================================================

export function useLogs(category?: string, level?: string, limit?: number) {
  return useRealtimeData<LogEntry[]>(
    'logs',
    () => dashboardApi.getLogs(category, level, limit),
    10000
  );
}

// ============================================================
// Hook: Use WebSocket Connection
// ============================================================

export function useWebSocketConnection() {
  const [connected, setConnected] = useState(dashboardWs.getConnectionState());

  useEffect(() => {
    const unsubscribe = dashboardWs.onConnection(setConnected);
    return unsubscribe;
  }, []);

  return connected;
}

// ============================================================
// Hook: Use Live Metrics
// ============================================================

export function useLiveMetrics() {
  const [metrics, setMetrics] = useState({
    cpu: 0,
    memory: 0,
    disk: 0,
    networkIn: 0,
    networkOut: 0
  });

  useEffect(() => {
    const unsubscribe = dashboardWs.onMessage('system_metrics', (message: WebSocketMessage) => {
      if (message.data) {
        const data = message.data as SystemStatus;
        setMetrics({
          cpu: data.cpu_usage,
          memory: data.memory_usage,
          disk: data.disk_usage,
          networkIn: data.network_io.bytes_recv,
          networkOut: data.network_io.bytes_sent
        });
      }
    });

    return unsubscribe;
  }, []);

  return metrics;
}

// ============================================================
// Hook: Use Progress Tracking
// ============================================================

export function useJobProgress(jobId: string) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('pending');

  useEffect(() => {
    const unsubscribe = dashboardWs.onMessage('job_progress', (message: WebSocketMessage) => {
      if (message.data) {
        const data = message.data as { job_id: string; progress: number; status: string };
        if (data.job_id === jobId) {
          setProgress(data.progress);
          setStatus(data.status);
        }
      }
    });

    return unsubscribe;
  }, [jobId]);

  return { progress, status };
}

// ============================================================
// Hook: Use Notifications
// ============================================================

export function useNotifications() {
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: string;
    message: string;
    timestamp: Date;
  }>>([]);

  useEffect(() => {
    const unsubscribe = dashboardWs.onMessage('notification', (message: WebSocketMessage) => {
      if (message.data) {
        const data = message.data as { type: string; message: string };
        setNotifications(prev => [
          {
            id: Date.now().toString(),
            type: data.type,
            message: data.message,
            timestamp: new Date()
          },
          ...prev.slice(0, 49)
        ]);
      }
    });

    return unsubscribe;
  }, []);

  const clearNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  return { notifications, clearNotification, clearAll };
}

export default {
  useRealtimeData,
  useSystemStatus,
  useConversionStats,
  useEngineStatus,
  useJobs,
  useAlerts,
  useLogs,
  useWebSocketConnection,
  useLiveMetrics,
  useJobProgress,
  useNotifications
};
