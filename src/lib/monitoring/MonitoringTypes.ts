export type MetricType = 'counter' | 'gauge' | 'histogram' | 'summary';
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';
export type AlertSeverity = 'info' | 'warning' | 'high' | 'critical';
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export type MonitoredModule =
  | 'document-analyzer'
  | 'complexity-analyzer'
  | 'engine-registry'
  | 'engine-selector'
  | 'pipeline-manager'
  | 'worker-pool'
  | 'job-queue'
  | 'storage-manager'
  | 'execution-manager'
  | 'quality-validation'
  | 'similarity-engine'
  | 'retry-manager'
  | 'engine-adapter-framework';

export interface IMetric {
  name: string;
  type: MetricType;
  value: number;
  labels: Record<string, string>;
  timestamp: Date;
  module: MonitoredModule;
}

export interface IMetricDefinition {
  name: string;
  type: MetricType;
  help: string;
  module: MonitoredModule;
}

export interface ITraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  module: MonitoredModule;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  status: 'ok' | 'error';
  attributes: Record<string, string>;
  events: ITraceEvent[];
}

export interface ITraceEvent {
  name: string;
  timestamp: Date;
  attributes: Record<string, string>;
}

export interface ITrace {
  traceId: string;
  spans: ITraceSpan[];
  startTime: Date;
  endTime?: Date;
  duration?: number;
  status: 'ok' | 'error';
  rootSpan: ITraceSpan;
}

export interface ILogEntry {
  level: LogLevel;
  message: string;
  module: MonitoredModule;
  timestamp: Date;
  traceId?: string;
  spanId?: string;
  executionId?: string;
  attributes: Record<string, string>;
}

export interface IHealthCheck {
  module: MonitoredModule;
  status: HealthStatus;
  timestamp: Date;
  message?: string;
  details: Record<string, unknown>;
  responseTime: number;
}

export interface IAlert {
  id: string;
  severity: AlertSeverity;
  module: MonitoredModule;
  message: string;
  timestamp: Date;
  acknowledged: boolean;
  resolved: boolean;
  details: Record<string, unknown>;
}

export interface IAlertRule {
  id: string;
  name: string;
  module: MonitoredModule;
  condition: (metrics: IMetric[]) => boolean;
  severity: AlertSeverity;
  message: string;
  cooldownMs: number;
  enabled: boolean;
}

export interface IPerformanceReport {
  period: { start: Date; end: Date };
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  successRate: number;
  averageProcessingTime: number;
  p95Latency: number;
  p99Latency: number;
  fastestEngine: string;
  slowestEngine: string;
  peakConcurrency: number;
  bottlenecks: string[];
}

export interface ICapacityPrediction {
  module: MonitoredModule;
  metric: string;
  currentValue: number;
  predictedValue: Date;
  predictedValueAtDate: number;
  trend: 'increasing' | 'decreasing' | 'stable';
  confidence: number;
}

export interface IMetricsStore {
  query(name: string, start: Date, end: Date, labels?: Record<string, string>): IMetric[];
  aggregate(name: string, start: Date, end: Date, aggregation: 'avg' | 'sum' | 'min' | 'max' | 'count'): number;
}

export interface ITraceStore {
  get(traceId: string): ITrace | undefined;
  query(start: Date, end: Date, module?: MonitoredModule): ITrace[];
}

export interface ILogStore {
  query(start: Date, end: Date, level?: LogLevel, module?: MonitoredModule): ILogEntry[];
}

export interface IMonitoringManager {
  collectMetric(metric: IMetric): void;
  collectTrace(trace: ITrace): void;
  collectLog(log: ILogEntry): void;
  getMetrics(name: string, start: Date, end: Date): IMetric[];
  getTrace(traceId: string): ITrace | undefined;
  getLogs(start: Date, end: Date, level?: LogLevel): ILogEntry[];
  getHealth(): IHealthCheck[];
  getAlerts(): IAlert[];
  getPerformanceReport(start: Date, end: Date): IPerformanceReport;
}
