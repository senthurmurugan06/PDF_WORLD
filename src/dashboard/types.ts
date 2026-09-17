// ============================================================
// Dashboard Types - Enterprise Operations Dashboard
// ============================================================

// ============================================================
// System Health
// ============================================================
export type ComponentStatus = 'healthy' | 'degraded' | 'down' | 'unknown';
export type SeverityLevel = 'info' | 'warning' | 'critical';

export interface SystemComponent {
  readonly name: string;
  readonly status: ComponentStatus;
  readonly latencyMs: number;
  readonly uptime: number;
  readonly lastChecked: string;
  readonly message?: string;
}

export interface SystemHealth {
  readonly api: SystemComponent;
  readonly workers: SystemComponent;
  readonly libreoffice: SystemComponent;
  readonly browserEngine: SystemComponent;
  readonly redis: SystemComponent;
  readonly database: SystemComponent;
  readonly storage: SystemComponent;
  readonly queue: SystemComponent;
}

export interface SystemMetrics {
  readonly cpu: number;
  readonly memory: number;
  readonly disk: number;
  readonly network: NetworkMetrics;
  readonly activeUsers: number;
  readonly activeJobs: number;
}

export interface NetworkMetrics {
  readonly bytesIn: number;
  readonly bytesOut: number;
  readonly connectionsActive: number;
  readonly requestsPerSecond: number;
}

// ============================================================
// Conversion Metrics
// ============================================================
export interface ConversionMetrics {
  readonly today: number;
  readonly thisMonth: number;
  readonly successRate: number;
  readonly failureRate: number;
  readonly averageTime: number;
  readonly averageSimilarity: number;
  readonly topFileTypes: FileTypeMetric[];
  readonly averageFileSize: number;
  readonly engineUsage: EngineUsageMetric[];
  readonly hourlyTrend: TrendPoint[];
  readonly dailyTrend: TrendPoint[];
}

export interface FileTypeMetric {
  readonly format: string;
  readonly count: number;
  readonly percentage: number;
  readonly averageTime: number;
}

export interface EngineUsageMetric {
  readonly engine: string;
  readonly count: number;
  readonly percentage: number;
  readonly averageTime: number;
  readonly successRate: number;
}

// ============================================================
// Engine Metrics
// ============================================================
export interface EngineMetric {
  readonly name: string;
  readonly status: ComponentStatus;
  readonly health: number;
  readonly latency: number;
  readonly runtime: number;
  readonly queueDepth: number;
  readonly failures: number;
  readonly averageSimilarity: number;
  readonly currentLoad: number;
  readonly memoryUsage: number;
  readonly totalProcessed: number;
  readonly successRate: number;
  readonly uptime: number;
}

// ============================================================
// Job Types
// ============================================================
export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
export type JobPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface DashboardJob {
  readonly id: string;
  readonly name: string;
  readonly status: JobStatus;
  readonly priority: JobPriority;
  readonly inputFormat: string;
  readonly outputFormat: string;
  readonly engine: string;
  readonly progress: number;
  readonly estimatedCompletion?: string;
  readonly startedAt?: string;
  readonly completedAt?: string;
  readonly createdAt: string;
  readonly fileSize: number;
  readonly userId?: string;
  readonly error?: string;
}

export interface JobStatistics {
  readonly queued: number;
  readonly running: number;
  readonly completed: number;
  readonly failed: number;
  readonly cancelled: number;
  readonly averageProcessingTime: number;
  readonly throughputPerHour: number;
}

// ============================================================
// Benchmark Metrics
// ============================================================
export interface BenchmarkResult {
  readonly id: string;
  readonly engine: string;
  readonly inputFormat: string;
  readonly overallSimilarity: number;
  readonly processingTime: number;
  readonly timestamp: string;
  readonly metrics: BenchmarkDetailMetrics;
}

export interface BenchmarkDetailMetrics {
  readonly visual: number;
  readonly structural: number;
  readonly text: number;
  readonly layout: number;
  readonly font: number;
  readonly image: number;
}

export interface RegressionAlert {
  readonly id: string;
  readonly engine: string;
  readonly metric: string;
  readonly expected: number;
  readonly actual: number;
  readonly severity: SeverityLevel;
  readonly timestamp: string;
}

// ============================================================
// AI Metrics
// ============================================================
export interface AIMetrics {
  readonly summaries: number;
  readonly translations: number;
  readonly chatSessions: number;
  readonly markdownConversions: number;
  readonly averageResponseTime: number;
  readonly modelUsage: ModelUsageMetric[];
  readonly tokenUsage: TokenUsage;
  readonly failureRate: number;
  readonly hourlyTrend: TrendPoint[];
}

export interface ModelUsageMetric {
  readonly model: string;
  readonly calls: number;
  readonly tokens: number;
  readonly averageTime: number;
}

export interface TokenUsage {
  readonly input: number;
  readonly output: number;
  readonly total: number;
}

// ============================================================
// User Analytics
// ============================================================
export interface UserAnalytics {
  readonly dailyActive: number;
  readonly monthlyActive: number;
  readonly registered: number;
  readonly anonymous: number;
  readonly mostUsedTools: ToolUsageMetric[];
  readonly conversionVolume: number;
  readonly averageSessionTime: number;
  readonly geographicDistribution: GeographicMetric[];
  readonly registrationTrend: TrendPoint[];
  readonly activityTrend: TrendPoint[];
}

export interface ToolUsageMetric {
  readonly tool: string;
  readonly usageCount: number;
  readonly uniqueUsers: number;
  readonly averageDuration: number;
}

export interface GeographicMetric {
  readonly country: string;
  readonly users: number;
  readonly percentage: number;
}

// ============================================================
// Queue Metrics
// ============================================================
export interface QueueMetrics {
  readonly length: number;
  readonly pending: number;
  readonly running: number;
  readonly workerUtilization: number;
  readonly retryQueue: number;
  readonly deadLetterQueue: number;
  readonly averageWaitTime: number;
  readonly throughputPerMinute: number;
  readonly historicalDepth: TrendPoint[];
}

// ============================================================
// Storage Metrics
// ============================================================
export interface StorageMetrics {
  readonly totalUsed: number;
  readonly temporaryFiles: number;
  readonly permanentFiles: number;
  readonly cacheUsage: number;
  readonly largestFiles: StorageFile[];
  readonly cleanupStatus: CleanupStatus;
  readonly usageTrend: TrendPoint[];
}

export interface StorageFile {
  readonly name: string;
  readonly size: number;
  readonly lastAccessed: string;
  readonly type: string;
}

export interface CleanupStatus {
  readonly lastRun: string;
  readonly filesCleaned: number;
  readonly spaceFreed: number;
  readonly nextScheduled: string;
}

// ============================================================
// System Logs
// ============================================================
export type LogCategory = 'api' | 'worker' | 'libreoffice' | 'auth' | 'error' | 'system';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface SystemLog {
  readonly id: string;
  readonly timestamp: string;
  readonly level: LogLevel;
  readonly category: LogCategory;
  readonly source: string;
  readonly message: string;
  readonly metadata?: Record<string, unknown>;
}

export interface LogFilter {
  readonly categories: LogCategory[];
  readonly levels: LogLevel[];
  readonly search: string;
  readonly startDate?: string;
  readonly endDate?: string;
}

// ============================================================
// Alerts
// ============================================================
export type AlertType =
  | 'critical_error'
  | 'high_memory'
  | 'worker_offline'
  | 'libreoffice_failure'
  | 'benchmark_failure'
  | 'queue_overflow'
  | 'storage_warning'
  | 'certificate_expiry';

export interface Alert {
  readonly id: string;
  readonly type: AlertType;
  readonly severity: SeverityLevel;
  readonly title: string;
  readonly message: string;
  readonly source: string;
  readonly timestamp: string;
  readonly acknowledged: boolean;
  readonly resolvedAt?: string;
}

// ============================================================
// Security
// ============================================================
export interface SecurityMetrics {
  readonly loginAttempts: number;
  readonly failedLogins: number;
  readonly apiKeyUsage: ApiKeyUsage[];
  readonly jwtActivity: JWTActivity[];
  readonly permissionChanges: PermissionChange[];
  readonly auditLogs: AuditLogEntry[];
}

export interface ApiKeyUsage {
  readonly keyId: string;
  readonly name: string;
  readonly requests: number;
  readonly lastUsed: string;
}

export interface JWTActivity {
  readonly tokensIssued: number;
  readonly tokensRefreshed: number;
  readonly tokensRevoked: number;
  readonly activeSessions: number;
}

export interface PermissionChange {
  readonly userId: string;
  readonly change: string;
  readonly timestamp: string;
  readonly performedBy: string;
}

export interface AuditLogEntry {
  readonly id: string;
  readonly action: string;
  readonly userId: string;
  readonly resource: string;
  readonly timestamp: string;
  readonly details: string;
}

// ============================================================
// Reports
// ============================================================
export type ReportType = 'daily' | 'weekly' | 'monthly' | 'conversion' | 'performance' | 'benchmark' | 'security' | 'health';

export interface Report {
  readonly id: string;
  readonly type: ReportType;
  readonly title: string;
  readonly generatedAt: string;
  readonly period: { start: string; end: string };
  readonly summary: string;
  readonly data: Record<string, unknown>;
  readonly downloadUrl?: string;
}

// ============================================================
// Common
// ============================================================
export interface TrendPoint {
  readonly timestamp: string;
  readonly value: number;
  readonly label?: string;
}

export interface TimeRange {
  readonly start: string;
  readonly end: string;
}

export type ExportFormat = 'csv' | 'excel' | 'pdf' | 'json';

export interface DashboardState {
  readonly systemHealth: SystemHealth | null;
  readonly systemMetrics: SystemMetrics | null;
  readonly conversionMetrics: ConversionMetrics | null;
  readonly engines: EngineMetric[];
  readonly jobs: DashboardJob[];
  readonly jobStats: JobStatistics | null;
  readonly benchmarks: BenchmarkResult[];
  readonly regressions: RegressionAlert[];
  readonly aiMetrics: AIMetrics | null;
  readonly userAnalytics: UserAnalytics | null;
  readonly queueMetrics: QueueMetrics | null;
  readonly storageMetrics: StorageMetrics | null;
  readonly logs: SystemLog[];
  readonly alerts: Alert[];
  readonly securityMetrics: SecurityMetrics | null;
  readonly reports: Report[];
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly lastUpdated: string;
  readonly wsConnected: boolean;
}
