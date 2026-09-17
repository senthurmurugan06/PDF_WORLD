// ============================================================
// PDFWorld Performance - Performance Monitoring
// ============================================================

export interface MonitoringConfig {
  enabled: boolean;
  interval: number;
  retentionPeriod: number;
  alerts: AlertConfig;
}

export interface AlertConfig {
  enabled: boolean;
  thresholds: AlertThresholds;
}

export interface AlertThresholds {
  latencyWarning: number;
  latencyCritical: number;
  memoryWarning: number;
  memoryCritical: number;
  cpuWarning: number;
  cpuCritical: number;
  errorRateWarning: number;
  errorRateCritical: number;
}

export interface MetricData {
  name: string;
  value: number;
  unit: string;
  timestamp: Date;
  tags: Record<string, string>;
}

export interface Alert {
  id: string;
  type: 'warning' | 'critical';
  metric: string;
  value: number;
  threshold: number;
  message: string;
  timestamp: Date;
}

export class PerformanceMonitoring {
  private config: MonitoringConfig;
  private metrics: MetricData[] = [];
  private alerts: Alert[] = [];
  private intervals: NodeJS.Timeout[] = [];

  constructor(config: Partial<MonitoringConfig> = {}) {
    this.config = {
      enabled: config.enabled ?? true,
      interval: config.interval || 5000,
      retentionPeriod: config.retentionPeriod || 3600000,
      alerts: config.alerts || {
        enabled: true,
        thresholds: {
          latencyWarning: 100,
          latencyCritical: 500,
          memoryWarning: 0.7,
          memoryCritical: 0.9,
          cpuWarning: 0.7,
          cpuCritical: 0.9,
          errorRateWarning: 0.05,
          errorRateCritical: 0.1,
        },
      },
    };

    if (this.config.enabled) {
      this.startMonitoring();
    }
  }

  private startMonitoring(): void {
    const interval = setInterval(() => {
      this.collectMetrics();
      this.checkAlerts();
      this.cleanupOldMetrics();
    }, this.config.interval);

    this.intervals.push(interval);
  }

  private collectMetrics(): void {
    if (typeof process !== 'undefined') {
      const memUsage = process.memoryUsage();
      this.recordMetric('memory.heapUsed', memUsage.heapUsed, 'bytes');
      this.recordMetric('memory.heapTotal', memUsage.heapTotal, 'bytes');
      this.recordMetric('memory.rss', memUsage.rss, 'bytes');
    }

    this.recordMetric('uptime', process.uptime(), 'seconds');
  }

  private checkAlerts(): void {
    if (!this.config.alerts.enabled) return;

    const recentMetrics = this.getRecentMetrics(60000);

    for (const metric of recentMetrics) {
      if (metric.name === 'latency' && metric.value > this.config.alerts.thresholds.latencyCritical) {
        this.addAlert('critical', metric.name, metric.value, this.config.alerts.thresholds.latencyCritical, 'Latency is critically high');
      } else if (metric.name === 'latency' && metric.value > this.config.alerts.thresholds.latencyWarning) {
        this.addAlert('warning', metric.name, metric.value, this.config.alerts.thresholds.latencyWarning, 'Latency is high');
      }
    }
  }

  private cleanupOldMetrics(): void {
    const cutoff = Date.now() - this.config.retentionPeriod;
    this.metrics = this.metrics.filter((m) => m.timestamp.getTime() >= cutoff);
  }

  recordMetric(name: string, value: number, unit: string, tags: Record<string, string> = {}): void {
    if (!this.config.enabled) return;

    this.metrics.push({
      name,
      value,
      unit,
      timestamp: new Date(),
      tags,
    });
  }

  recordLatency(operation: string, duration: number): void {
    this.recordMetric('latency', duration, 'ms', { operation });
  }

  recordError(operation: string, error: Error): void {
    this.recordMetric('error', 1, 'count', { operation, message: error.message });
  }

  recordThroughput(operation: string, count: number): void {
    this.recordMetric('throughput', count, 'ops/s', { operation });
  }

  getRecentMetrics(duration: number): MetricData[] {
    const cutoff = Date.now() - duration;
    return this.metrics.filter((m) => m.timestamp.getTime() >= cutoff);
  }

  getMetricsByName(name: string, duration?: number): MetricData[] {
    let filtered = this.metrics.filter((m) => m.name === name);
    if (duration) {
      const cutoff = Date.now() - duration;
      filtered = filtered.filter((m) => m.timestamp.getTime() >= cutoff);
    }
    return filtered;
  }

  getAlerts(limit?: number): Alert[] {
    if (limit) return this.alerts.slice(-limit);
    return [...this.alerts];
  }

  clearAlerts(): void {
    this.alerts = [];
  }

  private addAlert(type: 'warning' | 'critical', metric: string, value: number, threshold: number, message: string): void {
    this.alerts.push({
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type,
      metric,
      value,
      threshold,
      message,
      timestamp: new Date(),
    });

    if (this.alerts.length > 1000) {
      this.alerts.shift();
    }
  }

  getStats(): {
    totalMetrics: number;
    totalAlerts: number;
    warningAlerts: number;
    criticalAlerts: number;
  } {
    return {
      totalMetrics: this.metrics.length,
      totalAlerts: this.alerts.length,
      warningAlerts: this.alerts.filter((a) => a.type === 'warning').length,
      criticalAlerts: this.alerts.filter((a) => a.type === 'critical').length,
    };
  }

  stop(): void {
    for (const interval of this.intervals) {
      clearInterval(interval);
    }
    this.intervals = [];
  }

  getConfig(): MonitoringConfig {
    return { ...this.config };
  }

  updateConfig(config: Partial<MonitoringConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

export const performanceMonitoring = new PerformanceMonitoring();
