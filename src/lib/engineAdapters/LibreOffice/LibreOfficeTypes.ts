// ============================================================
// LibreOffice Adapter Types
// Type definitions for LibreOffice Conversion Service integration
// ============================================================

export type LibreOfficeInputFormat =
  | 'docx' | 'doc' | 'xlsx' | 'xls' | 'pptx' | 'ppt'
  | 'rtf' | 'odt' | 'ods' | 'odp' | 'txt' | 'html' | 'csv';

export type LibreOfficeOutputFormat = 'pdf' | 'pdf/a' | 'png' | 'jpeg' | 'svg';

export type LibreOfficeQuality = 'draft' | 'standard' | 'high' | 'presentation';

export type LibreOfficeJobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export type LibreOfficeHealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export type LibreOfficeErrorType =
  | 'LIBREOFFICE_UNAVAILABLE'
  | 'CONVERSION_FAILED'
  | 'UNSUPPORTED_FORMAT'
  | 'TIMEOUT'
  | 'CORRUPTED_DOCUMENT'
  | 'INTERNAL_ERROR'
  | 'SERVICE_BUSY'
  | 'FILE_TOO_LARGE'
  | 'VALIDATION_FAILED'
  | 'NETWORK_ERROR'
  | 'AUTHENTICATION_FAILED'
  | 'RATE_LIMITED';

// ============================================================
// Service Response Types (matching Python API)
// ============================================================

export interface LibreOfficeHealthResponse {
  readonly status: LibreOfficeHealthStatus;
  readonly libreoffice_version: string;
  readonly service_uptime_seconds: number;
  readonly memory_usage_mb: number;
  readonly cpu_usage_percent: number;
  readonly queue_length: number;
  readonly running_jobs: number;
  readonly completed_jobs: number;
  readonly failed_jobs: number;
  readonly checked_at: string;
}

export interface LibreOfficeVersionResponse {
  readonly service_name: string;
  readonly version: string;
  readonly libreoffice_version: string;
  readonly python_version: string;
  readonly api_version: string;
}

export interface LibreOfficeConversionResponse {
  readonly job_id: string;
  readonly status: LibreOfficeJobStatus;
  readonly message: string;
  readonly created_at: string;
  readonly estimated_duration?: number;
}

export interface LibreOfficeJobStatusResponse {
  readonly job_id: string;
  readonly status: LibreOfficeJobStatus;
  readonly progress: number;
  readonly created_at: string;
  readonly started_at?: string;
  readonly completed_at?: string;
  readonly input_filename?: string;
  readonly input_format?: string;
  readonly output_format?: string;
  readonly output_filename?: string;
  readonly file_size_bytes?: number;
  readonly error?: string;
  readonly retry_count: number;
}

export interface LibreOfficeMetricsResponse {
  readonly total_conversions: number;
  readonly successful_conversions: number;
  readonly failed_conversions: number;
  readonly success_rate: number;
  readonly average_conversion_time_ms: number;
  readonly p95_conversion_time_ms: number;
  readonly p99_conversion_time_ms: number;
  readonly memory_usage_mb: number;
  readonly cpu_usage_percent: number;
  readonly queue_size: number;
  readonly active_workers: number;
  readonly uptime_seconds: number;
}

export interface LibreOfficeErrorResponse {
  readonly error: string;
  readonly detail?: string;
  readonly code: string;
  readonly job_id?: string;
}

// ============================================================
// Adapter Internal Types
// ============================================================

export interface LibreOfficeConversionMetrics {
  readonly requestTime: number;
  readonly uploadTime: number;
  readonly conversionTime: number;
  readonly downloadTime: number;
  readonly totalTime: number;
  readonly retryCount: number;
  readonly inputSize: number;
  readonly outputSize: number;
}

export interface LibreOfficeOutputValidation {
  readonly valid: boolean;
  readonly pageCount: number;
  readonly fileSize: number;
  readonly hasContent: boolean;
  readonly hasMetadata: boolean;
  readonly hasFonts: boolean;
  readonly hasImages: boolean;
  readonly hasBookmarks: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export interface LibreOfficeCircuitBreakerState {
  readonly failures: number;
  readonly lastFailureTime: number | null;
  readonly state: 'closed' | 'open' | 'half-open';
  readonly nextAttempt: number;
}
