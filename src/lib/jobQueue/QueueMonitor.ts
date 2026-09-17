/**
 * Queue Monitor
 *
 * Monitors queue health and provides alerts.
 */

import type {
  QueueName,
  QueueMetrics,
} from './QueueTypes';
import { QueueRegistry } from './QueueRegistry';
import { QueueMetricsManager } from './QueueMetrics';

// ── Alert Level ─────────────────────────────────────────────────

export type AlertLevel = 'info' | 'warning' | 'critical';

// ── Alert ───────────────────────────────────────────────────────

export interface QueueAlert {
  readonly id: string;
  readonly level: AlertLevel;
  readonly queueName: QueueName;
  readonly message: string;
  readonly timestamp: Date;
  readonly acknowledged: boolean;
}

// ── Queue Monitor ───────────────────────────────────────────────

export class QueueMonitor {
  private registry: QueueRegistry;
  private metricsManager: QueueMetricsManager;
  private alerts: QueueAlert[] = [];
  private thresholds: {
    queueLengthWarning: number;
    queueLengthCritical: number;
    waitTimeWarning: number;
    waitTimeCritical: number;
    failureRateWarning: number;
    failureRateCritical: number;
  };
  private monitorInterval: ReturnType<typeof setInterval> | null = null;

  constructor(
    registry: QueueRegistry,
    metricsManager: QueueMetricsManager,
    thresholds?: Partial<QueueMonitor['thresholds']>,
  ) {
    this.registry = registry;
    this.metricsManager = metricsManager;
    this.thresholds = {
      queueLengthWarning: thresholds?.queueLengthWarning ?? 1000,
      queueLengthCritical: thresholds?.queueLengthCritical ?? 5000,
      waitTimeWarning: thresholds?.waitTimeWarning ?? 30000,
      waitTimeCritical: thresholds?.waitTimeCritical ?? 60000,
      failureRateWarning: thresholds?.failureRateWarning ?? 10,
      failureRateCritical: thresholds?.failureRateCritical ?? 25,
    };
  }

  /**
   * Start monitoring
   */
  start(intervalMs: number = 30000): void {
    if (this.monitorInterval) return;

    this.monitorInterval = setInterval(
      () => this.performHealthCheck(),
      intervalMs,
    );
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
  }

  /**
   * Perform health check
   */
  async performHealthCheck(): Promise<readonly QueueAlert[]> {
    const newAlerts: QueueAlert[] = [];
    const queueNames = this.registry.getAllQueueNames();

    for (const queueName of queueNames) {
      const metrics = await this.metricsManager.getQueueMetrics(queueName);

      // Check queue length
      if (metrics.length >= this.thresholds.queueLengthCritical) {
        newAlerts.push(this.createAlert('critical', queueName, `Queue length ${metrics.length} exceeds critical threshold`));
      } else if (metrics.length >= this.thresholds.queueLengthWarning) {
        newAlerts.push(this.createAlert('warning', queueName, `Queue length ${metrics.length} exceeds warning threshold`));
      }

      // Check wait time
      if (metrics.averageWaitTimeMs >= this.thresholds.waitTimeCritical) {
        newAlerts.push(this.createAlert('critical', queueName, `Average wait time ${metrics.averageWaitTimeMs}ms exceeds critical threshold`));
      } else if (metrics.averageWaitTimeMs >= this.thresholds.waitTimeWarning) {
        newAlerts.push(this.createAlert('warning', queueName, `Average wait time ${metrics.averageWaitTimeMs}ms exceeds warning threshold`));
      }

      // Check failure rate
      if (metrics.failureRate >= this.thresholds.failureRateCritical) {
        newAlerts.push(this.createAlert('critical', queueName, `Failure rate ${metrics.failureRate}% exceeds critical threshold`));
      } else if (metrics.failureRate >= this.thresholds.failureRateWarning) {
        newAlerts.push(this.createAlert('warning', queueName, `Failure rate ${metrics.failureRate}% exceeds warning threshold`));
      }
    }

    this.alerts.push(...newAlerts);
    return newAlerts;
  }

  /**
   * Get alerts
   */
  getAlerts(options?: {
    level?: AlertLevel;
    queueName?: QueueName;
    acknowledged?: boolean;
    limit?: number;
  }): readonly QueueAlert[] {
    let filtered = [...this.alerts];

    if (options?.level) {
      filtered = filtered.filter(a => a.level === options.level);
    }
    if (options?.queueName) {
      filtered = filtered.filter(a => a.queueName === options.queueName);
    }
    if (options?.acknowledged !== undefined) {
      filtered = filtered.filter(a => a.acknowledged === options.acknowledged);
    }

    if (options?.limit) {
      filtered = filtered.slice(-options.limit);
    }

    return filtered;
  }

  /**
   * Acknowledge alert
   */
  acknowledgeAlert(alertId: string): boolean {
    const alert = this.alerts.find(a => a.id === alertId);
    if (!alert) return false;

    // Can't use readonly property directly, need to create new object
    const index = this.alerts.indexOf(alert);
    if (index === -1) return false;

    this.alerts[index] = { ...alert, acknowledged: true };
    return true;
  }

  /**
   * Clear alerts
   */
  clearAlerts(options?: {
    level?: AlertLevel;
    queueName?: QueueName;
    acknowledged?: boolean;
  }): number {
    const initialLength = this.alerts.length;

    this.alerts = this.alerts.filter(alert => {
      if (options?.level && alert.level !== options.level) return true;
      if (options?.queueName && alert.queueName !== options.queueName) return true;
      if (options?.acknowledged !== undefined && alert.acknowledged !== options.acknowledged) return true;
      return false;
    });

    return initialLength - this.alerts.length;
  }

  /**
   * Get queue health status
   */
  async getQueueHealth(queueName: QueueName): Promise<{
    status: 'healthy' | 'degraded' | 'critical';
    metrics: QueueMetrics;
    issues: string[];
  }> {
    const metrics = await this.metricsManager.getQueueMetrics(queueName);
    const issues: string[] = [];
    let status: 'healthy' | 'degraded' | 'critical' = 'healthy';

    if (metrics.length >= this.thresholds.queueLengthCritical) {
      issues.push('Queue length exceeds critical threshold');
      status = 'critical';
    } else if (metrics.length >= this.thresholds.queueLengthWarning) {
      issues.push('Queue length exceeds warning threshold');
      status = 'degraded';
    }

    if (metrics.averageWaitTimeMs >= this.thresholds.waitTimeCritical) {
      issues.push('Wait time exceeds critical threshold');
      status = 'critical';
    } else if (metrics.averageWaitTimeMs >= this.thresholds.waitTimeWarning) {
      issues.push('Wait time exceeds warning threshold');
      if (status !== 'critical') status = 'degraded';
    }

    if (metrics.failureRate >= this.thresholds.failureRateCritical) {
      issues.push('Failure rate exceeds critical threshold');
      status = 'critical';
    } else if (metrics.failureRate >= this.thresholds.failureRateWarning) {
      issues.push('Failure rate exceeds warning threshold');
      if (status !== 'critical') status = 'degraded';
    }

    return { status, metrics, issues };
  }

  /**
   * Get overall health status
   */
  async getOverallHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'critical';
    queueStatuses: Record<QueueName, 'healthy' | 'degraded' | 'critical'>;
    totalAlerts: number;
    criticalAlerts: number;
  }> {
    const queueNames = this.registry.getAllQueueNames();
    const queueStatuses = {} as Record<QueueName, 'healthy' | 'degraded' | 'critical'>;
    let overallStatus: 'healthy' | 'degraded' | 'critical' = 'healthy';

    for (const queueName of queueNames) {
      const health = await this.getQueueHealth(queueName);
      queueStatuses[queueName] = health.status;

      if (health.status === 'critical') {
        overallStatus = 'critical';
      } else if (health.status === 'degraded' && overallStatus !== 'critical') {
        overallStatus = 'degraded';
      }
    }

    const totalAlerts = this.alerts.filter(a => !a.acknowledged).length;
    const criticalAlerts = this.alerts.filter(a => !a.acknowledged && a.level === 'critical').length;

    return { status: overallStatus, queueStatuses, totalAlerts, criticalAlerts };
  }

  /**
   * Update thresholds
   */
  updateThresholds(thresholds: Partial<QueueMonitor['thresholds']>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
  }

  /**
   * Get thresholds
   */
  getThresholds(): QueueMonitor['thresholds'] {
    return { ...this.thresholds };
  }

  private createAlert(level: AlertLevel, queueName: QueueName, message: string): QueueAlert {
    return {
      id: `alert-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      level,
      queueName,
      message,
      timestamp: new Date(),
      acknowledged: false,
    };
  }
}

// ── Monitor Utilities ───────────────────────────────────────────

/**
 * Create monitor
 */
export function createMonitor(
  registry: QueueRegistry,
  metricsManager: QueueMetricsManager,
): QueueMonitor {
  return new QueueMonitor(registry, metricsManager);
}

/**
 * Get alert level color
 */
export function getAlertLevelColor(level: AlertLevel): string {
  const colors: Record<AlertLevel, string> = {
    info: 'blue',
    warning: 'yellow',
    critical: 'red',
  };
  return colors[level];
}

/**
 * Format alert for display
 */
export function formatAlert(alert: QueueAlert): string {
  return `[${alert.level.toUpperCase()}] ${alert.queueName}: ${alert.message}`;
}
