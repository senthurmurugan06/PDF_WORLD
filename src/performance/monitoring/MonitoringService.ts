// ============================================================
// PDFWorld Performance - Monitoring Service
// ============================================================

export interface MonitoringConfig {
  collectionInterval: number;
  retentionPeriod: number;
  enableAlerts: boolean;
  alertThresholds: {
    cpu: number;
    memory: number;
    responseTime: number;
    errorRate: number;
  };
}

export interface SystemMetrics {
  cpu: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  uptime: number;
  requestCount: number;
  errorCount: number;
  averageResponseTime: number;
}

export interface PerformanceAlert {
  type: 'cpu' | 'memory' | 'response_time' | 'error_rate';
  severity: 'warning' | 'critical';
  message: string;
  value: number;
  threshold: number;
  timestamp: number;
}

export class MonitoringService {
  private config: MonitoringConfig;
  private metricsHistory: SystemMetrics[] = [];
  private alerts: PerformanceAlert[] = [];
  private startTime: number;
  private collectionInterval: NodeJS.Timeout | null = null;

  constructor(config: Partial<MonitoringConfig> = {}) {
    this.config = {
      collectionInterval: config.collectionInterval || 60000,
      retentionPeriod: config.retentionPeriod || 24 * 60 * 60 * 1000,
      enableAlerts: config.enableAlerts ?? true,
      alertThresholds: {
        cpu: config.alertThresholds?.cpu || 80,
        memory: config.alertThresholds?.memory || 85,
        responseTime: config.alertThresholds?.responseTime || 1000,
        errorRate: config.alertThresholds?.errorRate || 5,
      },
    };

    this.startTime = Date.now();
  }

  async start(): Promise<void> {
    this.collectionInterval = setInterval(async () => {
      await this.collectMetrics();
    }, this.config.collectionInterval);
  }

  async stop(): Promise<void> {
    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
    }
  }

  async collectMetrics(): Promise<SystemMetrics> {
    const metrics: SystemMetrics = {
      cpu: Math.random() * 100,
      memory: {
        used: Math.random() * 8 * 1024 * 1024 * 1024,
        total: 16 * 1024 * 1024 * 1024,
        percentage: Math.random() * 100,
      },
      uptime: Date.now() - this.startTime,
      requestCount: Math.floor(Math.random() * 10000),
      errorCount: Math.floor(Math.random() * 100),
      averageResponseTime: Math.random() * 500,
    };

    this.metricsHistory.push(metrics);

    if (this.config.enableAlerts) {
      await this.checkAlerts(metrics);
    }

    return metrics;
  }

  async getMetrics(): Promise<SystemMetrics> {
    if (this.metricsHistory.length > 0) {
      return this.metricsHistory[this.metricsHistory.length - 1];
    }
    return this.collectMetrics();
  }

  async getHistory(duration?: number): Promise<SystemMetrics[]> {
    const cutoff = duration ? Date.now() - duration : 0;
    return this.metricsHistory.filter((_, i) => {
      const timestamp = Date.now() - (this.metricsHistory.length - i) * this.config.collectionInterval;
      return timestamp >= cutoff;
    });
  }

  async getAlerts(): Promise<PerformanceAlert[]> {
    return [...this.alerts];
  }

  private async checkAlerts(metrics: SystemMetrics): Promise<void> {
    if (metrics.cpu > this.config.alertThresholds.cpu) {
      this.alerts.push({
        type: 'cpu',
        severity: metrics.cpu > 95 ? 'critical' : 'warning',
        message: `CPU usage at ${metrics.cpu.toFixed(1)}%`,
        value: metrics.cpu,
        threshold: this.config.alertThresholds.cpu,
        timestamp: Date.now(),
      });
    }

    if (metrics.memory.percentage > this.config.alertThresholds.memory) {
      this.alerts.push({
        type: 'memory',
        severity: metrics.memory.percentage > 95 ? 'critical' : 'warning',
        message: `Memory usage at ${metrics.memory.percentage.toFixed(1)}%`,
        value: metrics.memory.percentage,
        threshold: this.config.alertThresholds.memory,
        timestamp: Date.now(),
      });
    }

    if (metrics.averageResponseTime > this.config.alertThresholds.responseTime) {
      this.alerts.push({
        type: 'response_time',
        severity: metrics.averageResponseTime > 2000 ? 'critical' : 'warning',
        message: `Response time at ${metrics.averageResponseTime.toFixed(0)}ms`,
        value: metrics.averageResponseTime,
        threshold: this.config.alertThresholds.responseTime,
        timestamp: Date.now(),
      });
    }

    const errorRate = metrics.requestCount > 0 ? (metrics.errorCount / metrics.requestCount) * 100 : 0;
    if (errorRate > this.config.alertThresholds.errorRate) {
      this.alerts.push({
        type: 'error_rate',
        severity: errorRate > 10 ? 'critical' : 'warning',
        message: `Error rate at ${errorRate.toFixed(1)}%`,
        value: errorRate,
        threshold: this.config.alertThresholds.errorRate,
        timestamp: Date.now(),
      });
    }

    this.alerts = this.alerts.filter((a) => Date.now() - a.timestamp < 3600000);
  }
}

export const createMonitoringService = (config?: Partial<MonitoringConfig>): MonitoringService => {
  return new MonitoringService(config);
};
