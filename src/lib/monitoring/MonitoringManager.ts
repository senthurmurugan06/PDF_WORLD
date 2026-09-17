import {
  IMonitoringManager,
  IMetric,
  ITrace,
  ILogEntry,
  IHealthCheck,
  IAlert,
  IPerformanceReport,
  LogLevel,
  MonitoredModule,
  AlertSeverity,
} from './MonitoringTypes';
import { MetricsCollector } from './MetricsCollector';
import { TraceCollector } from './TraceCollector';
import { LogCollector } from './LogCollector';
import { HealthManager } from './HealthManager';
import { AlertManager } from './AlertManager';
import { MetricsStore } from './MetricsStore';
import { TraceStore } from './TraceStore';
import { LogStore } from './LogStore';
import { PerformanceAnalyzer } from './PerformanceAnalyzer';
import { CapacityPlanner } from './CapacityPlanner';
import { MonitoringEventManager } from './MonitoringEvents';
import { MonitoringLogger } from './MonitoringLogger';

export class MonitoringManager implements IMonitoringManager {
  private metricsCollector: MetricsCollector;
  private traceCollector: TraceCollector;
  private logCollector: LogCollector;
  private healthManager: HealthManager;
  private alertManager: AlertManager;
  private metricsStore: MetricsStore;
  private traceStore: TraceStore;
  private logStore: LogStore;
  private performanceAnalyzer: PerformanceAnalyzer;
  private capacityPlanner: CapacityPlanner;
  private eventManager: MonitoringEventManager;
  private logger: MonitoringLogger;

  constructor() {
    this.metricsCollector = new MetricsCollector();
    this.traceCollector = new TraceCollector();
    this.logCollector = new LogCollector();
    this.healthManager = new HealthManager();
    this.alertManager = new AlertManager();
    this.metricsStore = new MetricsStore();
    this.traceStore = new TraceStore();
    this.logStore = new LogStore();
    this.performanceAnalyzer = new PerformanceAnalyzer(this.metricsCollector);
    this.capacityPlanner = new CapacityPlanner(this.metricsCollector);
    this.eventManager = new MonitoringEventManager();
    this.logger = new MonitoringLogger();
  }

  collectMetric(metric: IMetric): void {
    this.metricsCollector.collect(metric);
    this.metricsStore.store(metric);
    this.eventManager.emitMetricCollected(metric);
  }

  collectTrace(trace: ITrace): void {
    this.traceStore.store(trace);
    this.eventManager.emitTraceCompleted(trace);
  }

  collectLog(log: ILogEntry): void {
    this.logCollector.collect(log);
    this.logStore.store(log);
  }

  getMetrics(name: string, start: Date, end: Date): IMetric[] {
    return this.metricsCollector.query(name, start, end);
  }

  getTrace(traceId: string): ITrace | undefined {
    return this.traceStore.get(traceId);
  }

  getLogs(start: Date, end: Date, level?: LogLevel): ILogEntry[] {
    return this.logCollector.query(start, end, level);
  }

  getHealth(): IHealthCheck[] {
    return this.healthManager.getAllLatestHealth();
  }

  getAlerts(): IAlert[] {
    return this.alertManager.getActiveAlerts();
  }

  getPerformanceReport(start: Date, end: Date): IPerformanceReport {
    return this.performanceAnalyzer.generateReport(start, end);
  }

  counter(name: string, module: MonitoredModule, value = 1, labels: Record<string, string> = {}): void {
    this.metricsCollector.counter(name, module, labels, value);
    const metric: IMetric = { name, type: 'counter', value, labels, timestamp: new Date(), module };
    this.metricsStore.store(metric);
  }

  gauge(name: string, module: MonitoredModule, value: number, labels: Record<string, string> = {}): void {
    this.metricsCollector.gauge(name, module, value, labels);
    const metric: IMetric = { name, type: 'gauge', value, labels, timestamp: new Date(), module };
    this.metricsStore.store(metric);
  }

  histogram(name: string, module: MonitoredModule, value: number, labels: Record<string, string> = {}): void {
    this.metricsCollector.histogram(name, module, value, labels);
    const metric: IMetric = { name, type: 'histogram', value, labels, timestamp: new Date(), module };
    this.metricsStore.store(metric);
  }

  startTrace(traceId: string, name: string, module: MonitoredModule): string {
    const spanId = this.traceCollector.startTrace(traceId, name, module);
    const trace = this.traceCollector.getTrace(traceId);
    if (trace) {
      this.eventManager.emitTraceStarted(trace);
    }
    return spanId;
  }

  startSpan(traceId: string, parentSpanId: string, name: string, module: MonitoredModule): string {
    return this.traceCollector.startSpan(traceId, parentSpanId, name, module);
  }

  endSpan(spanId: string, status: 'ok' | 'error' = 'ok'): void {
    this.traceCollector.endSpan(spanId, status);
  }

  log(level: LogLevel, message: string, module: MonitoredModule, attributes: Record<string, string> = {}): void {
    const entry: ILogEntry = { level, message, module, timestamp: new Date(), attributes };
    this.logCollector.collect(entry);
    this.logStore.store(entry);
  }

  registerHealthCheck(module: MonitoredModule, check: () => Promise<IHealthCheck>): void {
    this.healthManager.registerHealthCheck(module, check);
  }

  async checkHealth(module: MonitoredModule): Promise<IHealthCheck> {
    const health = await this.healthManager.checkHealth(module);
    this.eventManager.emitHealthChanged(health);
    return health;
  }

  async checkAllHealth(): Promise<IHealthCheck[]> {
    const results = await this.healthManager.checkAllHealth();
    for (const health of results) {
      this.eventManager.emitHealthChanged(health);
    }
    return results;
  }

  triggerAlert(severity: AlertSeverity, module: MonitoredModule, message: string, details: Record<string, unknown> = {}): IAlert {
    const alert = this.alertManager.triggerAlert(severity, module, message, details);
    this.eventManager.emitAlertTriggered(alert);
    return alert;
  }

  acknowledgeAlert(alertId: string): boolean {
    return this.alertManager.acknowledgeAlert(alertId);
  }

  resolveAlert(alertId: string): boolean {
    return this.alertManager.resolveAlert(alertId);
  }

  getPerformanceAnalyzer(): PerformanceAnalyzer {
    return this.performanceAnalyzer;
  }

  getCapacityPlanner(): CapacityPlanner {
    return this.capacityPlanner;
  }

  getMetricsCollector(): MetricsCollector {
    return this.metricsCollector;
  }

  getTraceCollector(): TraceCollector {
    return this.traceCollector;
  }

  getLogCollector(): LogCollector {
    return this.logCollector;
  }

  getHealthManager(): HealthManager {
    return this.healthManager;
  }

  getAlertManager(): AlertManager {
    return this.alertManager;
  }

  getEventManager(): MonitoringEventManager {
    return this.eventManager;
  }

  getLogger(): MonitoringLogger {
    return this.logger;
  }
}

export const monitoringManager = new MonitoringManager();
