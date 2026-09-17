// ============================================================
// Dashboard API Service
// ============================================================

import type {
  SystemHealth,
  SystemMetrics,
  ConversionMetrics,
  EngineMetric,
  DashboardJob,
  JobStatistics,
  BenchmarkResult,
  RegressionAlert,
  AIMetrics,
  UserAnalytics,
  QueueMetrics,
  StorageMetrics,
  SystemLog,
  LogFilter,
  Alert,
  SecurityMetrics,
  Report,
  ReportType,
  ExportFormat,
  TimeRange
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '';
const WS_BASE = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

// ============================================================
// API Client
// ============================================================
class DashboardApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const url = `${this.baseUrl}/api/dashboard${path}`;
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      ...options,
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getSystemHealth(): Promise<SystemHealth> {
    return this.request<SystemHealth>('/health');
  }

  async getSystemMetrics(): Promise<SystemMetrics> {
    return this.request<SystemMetrics>('/metrics');
  }

  async getConversionMetrics(timeRange?: TimeRange): Promise<ConversionMetrics> {
    const params = timeRange ? `?start=${timeRange.start}&end=${timeRange.end}` : '';
    return this.request<ConversionMetrics>(`/conversions${params}`);
  }

  async getEngineMetrics(): Promise<EngineMetric[]> {
    return this.request<EngineMetric[]>('/engines');
  }

  async getJobs(status?: string, limit?: number): Promise<DashboardJob[]> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (limit) params.set('limit', limit.toString());
    return this.request<DashboardJob[]>(`/jobs?${params.toString()}`);
  }

  async getJobStatistics(): Promise<JobStatistics> {
    return this.request<JobStatistics>('/jobs/statistics');
  }

  async getBenchmarks(engine?: string, limit?: number): Promise<BenchmarkResult[]> {
    const params = new URLSearchParams();
    if (engine) params.set('engine', engine);
    if (limit) params.set('limit', limit.toString());
    return this.request<BenchmarkResult[]>(`/benchmarks?${params.toString()}`);
  }

  async getRegressions(): Promise<RegressionAlert[]> {
    return this.request<RegressionAlert[]>('/benchmarks/regressions');
  }

  async getAIMetrics(): Promise<AIMetrics> {
    return this.request<AIMetrics>('/ai');
  }

  async getUserAnalytics(): Promise<UserAnalytics> {
    return this.request<UserAnalytics>('/users');
  }

  async getQueueMetrics(): Promise<QueueMetrics> {
    return this.request<QueueMetrics>('/queue');
  }

  async getStorageMetrics(): Promise<StorageMetrics> {
    return this.request<StorageMetrics>('/storage');
  }

  async getLogs(filter?: LogFilter): Promise<SystemLog[]> {
    const params = new URLSearchParams();
    if (filter) {
      if (filter.categories.length) params.set('categories', filter.categories.join(','));
      if (filter.levels.length) params.set('levels', filter.levels.join(','));
      if (filter.search) params.set('search', filter.search);
      if (filter.startDate) params.set('startDate', filter.startDate);
      if (filter.endDate) params.set('endDate', filter.endDate);
    }
    return this.request<SystemLog[]>(`/logs?${params.toString()}`);
  }

  async getAlerts(): Promise<Alert[]> {
    return this.request<Alert[]>('/alerts');
  }

  async acknowledgeAlert(alertId: string): Promise<void> {
    await this.request(`/alerts/${alertId}/acknowledge`, { method: 'POST' });
  }

  async resolveAlert(alertId: string): Promise<void> {
    await this.request(`/alerts/${alertId}/resolve`, { method: 'POST' });
  }

  async getSecurityMetrics(): Promise<SecurityMetrics> {
    return this.request<SecurityMetrics>('/security');
  }

  async getReports(type?: ReportType): Promise<Report[]> {
    const params = type ? `?type=${type}` : '';
    return this.request<Report[]>(`/reports${params}`);
  }

  async generateReport(type: ReportType): Promise<Report> {
    return this.request<Report>('/reports/generate', {
      method: 'POST',
      body: JSON.stringify({ type }),
    });
  }

  async exportData(format: ExportFormat, dataType: string): Promise<Blob> {
    const url = `${this.baseUrl}/api/dashboard/export?format=${format}&type=${dataType}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Export failed');
    return response.blob();
  }

  // ============================================================
  // Admin Actions
  // ============================================================
  async restartWorker(): Promise<void> {
    await this.request('/admin/restart-worker', { method: 'POST' });
  }

  async restartLibreOffice(): Promise<void> {
    await this.request('/admin/restart-libreoffice', { method: 'POST' });
  }

  async clearQueue(): Promise<void> {
    await this.request('/admin/clear-queue', { method: 'POST' });
  }

  async cancelJob(jobId: string): Promise<void> {
    await this.request(`/admin/jobs/${jobId}/cancel`, { method: 'POST' });
  }

  async retryJob(jobId: string): Promise<void> {
    await this.request(`/admin/jobs/${jobId}/retry`, { method: 'POST' });
  }

  async deleteTempFiles(): Promise<void> {
    await this.request('/admin/cleanup', { method: 'POST' });
  }

  async triggerBenchmark(): Promise<void> {
    await this.request('/admin/benchmark', { method: 'POST' });
  }

  async triggerBackup(): Promise<void> {
    await this.request('/admin/backup', { method: 'POST' });
  }

  async reloadConfig(): Promise<void> {
    await this.request('/admin/reload-config', { method: 'POST' });
  }
}

// ============================================================
// WebSocket Client
// ============================================================
type MessageHandler = (data: unknown) => void;

class DashboardWebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private handlers: Map<string, MessageHandler[]> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000;
  private isConnected = false;

  constructor(url: string = WS_BASE) {
    this.url = url;
  }

  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    try {
      this.ws = new WebSocket(`${this.url}/ws/dashboard`);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.emit('connected', null);
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.emit(message.type, message.data);
        } catch {
          // Ignore parse errors
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.emit('disconnected', null);
        this.reconnect();
      };

      this.ws.onerror = () => {
        this.isConnected = false;
      };
    } catch {
      this.reconnect();
    }
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
    this.isConnected = false;
  }

  private reconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    setTimeout(() => this.connect(), delay);
  }

  on(event: string, handler: MessageHandler): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event)!.push(handler);

    return () => {
      const list = this.handlers.get(event);
      if (list) {
        const idx = list.indexOf(handler);
        if (idx !== -1) list.splice(idx, 1);
      }
    };
  }

  private emit(event: string, data: unknown): void {
    const list = this.handlers.get(event);
    if (list) {
      list.forEach((handler) => handler(data));
    }
  }

  getConnectionState(): boolean {
    return this.isConnected;
  }
}

// ============================================================
// Singleton Instances
// ============================================================
export const dashboardApi = new DashboardApiClient();
export const dashboardWs = new DashboardWebSocketClient();
