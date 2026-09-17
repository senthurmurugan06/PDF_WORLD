import { IAlert, IAlertRule, AlertSeverity, MonitoredModule } from './MonitoringTypes';

export class AlertManager {
  private alerts: IAlert[] = [];
  private rules = new Map<string, IAlertRule>();
  private activeAlerts = new Map<string, IAlert>();
  private maxAlerts = 10000;

  registerRule(rule: IAlertRule): void {
    this.rules.set(rule.id, rule);
  }

  unregisterRule(ruleId: string): void {
    this.rules.delete(ruleId);
  }

  getRules(): IAlertRule[] {
    return Array.from(this.rules.values());
  }

  triggerAlert(severity: AlertSeverity, module: MonitoredModule, message: string, details: Record<string, unknown> = {}): IAlert {
    const alert: IAlert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      severity,
      module,
      message,
      timestamp: new Date(),
      acknowledged: false,
      resolved: false,
      details,
    };

    this.alerts.push(alert);
    this.activeAlerts.set(alert.id, alert);

    if (this.alerts.length > this.maxAlerts) {
      this.alerts.shift();
    }

    return alert;
  }

  acknowledgeAlert(alertId: string): boolean {
    const alert = this.activeAlerts.get(alertId);
    if (!alert) return false;

    alert.acknowledged = true;
    return true;
  }

  resolveAlert(alertId: string): boolean {
    const alert = this.activeAlerts.get(alertId);
    if (!alert) return false;

    alert.resolved = true;
    this.activeAlerts.delete(alertId);
    return true;
  }

  getActiveAlerts(): IAlert[] {
    return Array.from(this.activeAlerts.values());
  }

  getAlertsByModule(module: MonitoredModule): IAlert[] {
    return this.alerts.filter((a) => a.module === module);
  }

  getAlertsBySeverity(severity: AlertSeverity): IAlert[] {
    return this.alerts.filter((a) => a.severity === severity);
  }

  getRecentAlerts(count: number): IAlert[] {
    return this.alerts.slice(-count);
  }

  evaluateRules(metrics: { name: string; value: number; module: MonitoredModule }[]): IAlert[] {
    const triggeredAlerts: IAlert[] = [];

    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;

      const relevantMetrics = metrics.filter((m) => m.module === rule.module);
      const shouldTrigger = rule.condition(
        relevantMetrics.map((m) => ({
          name: m.name,
          type: 'gauge' as const,
          value: m.value,
          labels: {},
          timestamp: new Date(),
          module: m.module,
        }))
      );

      if (shouldTrigger) {
        const recentAlert = this.alerts.find(
          (a) =>
            a.module === rule.module &&
            a.message === rule.message &&
            Date.now() - a.timestamp.getTime() < rule.cooldownMs
        );

        if (!recentAlert) {
          const alert = this.triggerAlert(rule.severity, rule.module, rule.message);
          triggeredAlerts.push(alert);
        }
      }
    }

    return triggeredAlerts;
  }

  getAlertCount(): number {
    return this.alerts.length;
  }

  getActiveAlertCount(): number {
    return this.activeAlerts.size;
  }

  clear(): void {
    this.alerts = [];
    this.activeAlerts.clear();
  }
}

export const alertManager = new AlertManager();
