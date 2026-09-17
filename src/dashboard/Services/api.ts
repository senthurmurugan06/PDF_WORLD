// ============================================================
// PDFWorld Dashboard - API Service
// ============================================================

const API_BASE = import.meta.env.VITE_DASHBOARD_API_URL || 'http://localhost:8080';

export interface SystemStatus {
  api_status: string;
  worker_status: string;
  libreoffice_status: string;
  browser_engine_status: string;
  redis_status: string;
  database_status: string;
  storage_status: string;
  queue_status: string;
  cpu_usage: number;
  memory_usage: number;
  disk_usage: number;
  network_io: { bytes_sent: number; bytes_recv: number };
  active_users: number;
  active_jobs: number;
  uptime: number;
  timestamp: string;
}

export interface ConversionStats {
  conversions_today: number;
  conversions_this_month: number;
  success_rate: number;
  failure_rate: number;
  avg_conversion_time: number;
  avg_similarity: number;
  top_file_types: Array<{ format: string; count: number }>;
  avg_file_size: number;
  engine_usage: Record<string, number>;
}

export interface EngineStatus {
  name: string;
  health: string;
  latency: number;
  runtime: number;
  queue: number;
  failures: number;
  avg_similarity: number;
  current_load: number;
  memory_usage: number;
}

export interface JobInfo {
  id: string;
  status: string;
  file_name: string;
  input_format: string;
  output_format: string;
  engine: string;
  progress: number;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  estimated_completion?: string;
  error_message?: string;
}

export interface BenchmarkResult {
  id: string;
  engine: string;
  input_format: string;
  output_format: string;
  similarity: number;
  processing_time: number;
  file_size: number;
  timestamp: string;
}

export interface AlertInfo {
  id: string;
  severity: string;
  type: string;
  message: string;
  timestamp: string;
  resolved: boolean;
}

export interface LogEntry {
  timestamp: string;
  level: string;
  category: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface QueueStatus {
  queue_length: number;
  pending_jobs: number;
  running_jobs: number;
  worker_utilization: number;
  retry_queue: number;
  dead_letter_queue: number;
}

export interface StorageStatus {
  total_usage: number;
  temp_files: number;
  permanent_files: number;
  cache_usage: number;
  largest_files: Array<{ name: string; size: number }>;
  cleanup_status: string;
}

class DashboardApi {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers
      },
      ...options
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getSystemStatus(): Promise<SystemStatus> {
    return this.request<SystemStatus>('/api/dashboard/system-status');
  }

  async getConversionStats(): Promise<ConversionStats> {
    return this.request<ConversionStats>('/api/dashboard/conversions');
  }

  async getEngineStatus(): Promise<EngineStatus[]> {
    return this.request<EngineStatus[]>('/api/dashboard/engines');
  }

  async getJobs(status?: string, limit?: number): Promise<JobInfo[]> {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (limit) params.append('limit', limit.toString());
    return this.request<JobInfo[]>(`/api/dashboard/jobs?${params.toString()}`);
  }

  async getBenchmarks(limit?: number): Promise<BenchmarkResult[]> {
    const params = new URLSearchParams();
    if (limit) params.append('limit', limit.toString());
    return this.request<BenchmarkResult[]>(`/api/dashboard/benchmarks?${params.toString()}`);
  }

  async getAlerts(limit?: number): Promise<AlertInfo[]> {
    const params = new URLSearchParams();
    if (limit) params.append('limit', limit.toString());
    return this.request<AlertInfo[]>(`/api/dashboard/alerts?${params.toString()}`);
  }

  async getLogs(category?: string, level?: string, limit?: number): Promise<LogEntry[]> {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (level) params.append('level', level);
    if (limit) params.append('limit', limit.toString());
    return this.request<LogEntry[]>(`/api/dashboard/logs?${params.toString()}`);
  }

  async restartWorker(): Promise<{ status: string; message: string }> {
    return this.request('/api/admin/restart-worker', { method: 'POST' });
  }

  async clearQueue(): Promise<{ status: string; message: string }> {
    return this.request('/api/admin/clear-queue', { method: 'POST' });
  }

  async triggerBenchmark(): Promise<{ status: string; message: string }> {
    return this.request('/api/admin/trigger-benchmark', { method: 'POST' });
  }

  async triggerBackup(): Promise<{ status: string; message: string }> {
    return this.request('/api/admin/trigger-backup', { method: 'POST' });
  }

  async cancelJob(jobId: string): Promise<{ status: string; message: string }> {
    return this.request(`/api/admin/cancel-job/${jobId}`, { method: 'POST' });
  }

  async retryJob(jobId: string): Promise<{ status: string; message: string }> {
    return this.request(`/api/admin/retry-job/${jobId}`, { method: 'POST' });
  }

  async deleteTempFiles(): Promise<{ status: string; message: string }> {
    return this.request('/api/admin/delete-temp-files', { method: 'POST' });
  }

  async reloadConfig(): Promise<{ status: string; message: string }> {
    return this.request('/api/admin/reload-config', { method: 'POST' });
  }
}

export const dashboardApi = new DashboardApi();
export default dashboardApi;
