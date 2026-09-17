import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  MonitoringManager,
  MetricsCollector,
  TraceCollector,
  LogCollector,
  HealthManager,
  AlertManager,
  MetricsStore,
  TraceStore,
  LogStore,
  PerformanceAnalyzer,
  CapacityPlanner,
  MonitoringEventManager,
  MonitoringLogger,
  monitoringManager,
  metricsCollector,
  traceCollector,
  logCollector,
  healthManager,
  alertManager,
  metricsStore,
  traceStore,
  logStore,
  monitoringEventManager,
  monitoringLogger,
} from '../index';
import {
  IMetric,
  ITrace,
} from '../MonitoringTypes';

describe('MonitoringManager', () => {
  let manager: MonitoringManager;

  beforeEach(() => {
    manager = new MonitoringManager();
  });

  it('should create an instance', () => {
    expect(manager).toBeInstanceOf(MonitoringManager);
  });

  it('should collect metrics', () => {
    const metric: IMetric = {
      name: 'test.metric',
      type: 'counter',
      value: 1,
      labels: {},
      timestamp: new Date(),
      module: 'document-analyzer',
    };

    manager.collectMetric(metric);
    const metrics = manager.getMetrics('test.metric', new Date(Date.now() - 10000), new Date());
    expect(metrics.length).toBe(1);
  });

  it('should collect traces', () => {
    const traceId = manager.startTrace('trace-1', 'Test Trace', 'document-analyzer');
    expect(traceId).toBeDefined();

    manager.endSpan(traceId, 'ok');
  });

  it('should collect logs', () => {
    manager.log('info', 'Test log', 'document-analyzer');
    const logs = manager.getLogs(new Date(Date.now() - 10000), new Date());
    expect(logs.length).toBe(1);
  });

  it('should get health checks', () => {
    const health = manager.getHealth();
    expect(health).toBeDefined();
  });

  it('should get alerts', () => {
    const alerts = manager.getAlerts();
    expect(alerts).toBeDefined();
  });

  it('should trigger alerts', () => {
    const alert = manager.triggerAlert('warning', 'document-analyzer', 'Test alert');
    expect(alert).toBeDefined();
    expect(alert.severity).toBe('warning');
  });

  it('should acknowledge alerts', () => {
    const alert = manager.triggerAlert('warning', 'document-analyzer', 'Test alert');
    const acknowledged = manager.acknowledgeAlert(alert.id);
    expect(acknowledged).toBe(true);
  });

  it('should resolve alerts', () => {
    const alert = manager.triggerAlert('warning', 'document-analyzer', 'Test alert');
    const resolved = manager.resolveAlert(alert.id);
    expect(resolved).toBe(true);
  });

  it('should create counter metrics', () => {
    manager.counter('test.counter', 'document-analyzer', 5);
    const metrics = manager.getMetrics('test.counter', new Date(Date.now() - 10000), new Date());
    expect(metrics.length).toBe(1);
    expect(metrics[0].value).toBe(5);
  });

  it('should create gauge metrics', () => {
    manager.gauge('test.gauge', 'document-analyzer', 75.5);
    const metrics = manager.getMetrics('test.gauge', new Date(Date.now() - 10000), new Date());
    expect(metrics.length).toBe(1);
    expect(metrics[0].value).toBe(75.5);
  });

  it('should create histogram metrics', () => {
    manager.histogram('test.histogram', 'document-analyzer', 100);
    const metrics = manager.getMetrics('test.histogram', new Date(Date.now() - 10000), new Date());
    expect(metrics.length).toBe(1);
    expect(metrics[0].value).toBe(100);
  });
});

describe('MetricsCollector', () => {
  let collector: MetricsCollector;

  beforeEach(() => {
    collector = new MetricsCollector();
  });

  it('should create an instance', () => {
    expect(collector).toBeInstanceOf(MetricsCollector);
  });

  it('should collect metrics', () => {
    collector.counter('test.metric', 'document-analyzer');
    expect(collector.getMetricCount()).toBe(1);
  });

  it('should query metrics', () => {
    collector.counter('test.metric', 'document-analyzer');
    const metrics = collector.query('test.metric', new Date(Date.now() - 10000), new Date());
    expect(metrics.length).toBe(1);
  });

  it('should aggregate metrics', () => {
    collector.counter('test.metric', 'document-analyzer', {}, 5);
    collector.counter('test.metric', 'document-analyzer', {}, 10);
    const sum = collector.aggregate('test.metric', new Date(Date.now() - 10000), new Date(), 'sum');
    expect(sum).toBe(15);
  });

  it('should get percentile', () => {
    for (let i = 1; i <= 100; i++) {
      collector.histogram('test.metric', 'document-analyzer', i);
    }
    const p95 = collector.getPercentile('test.metric', new Date(Date.now() - 10000), new Date(), 95);
    expect(p95).toBe(95);
  });

  it('should get latest metric', () => {
    collector.gauge('test.metric', 'document-analyzer', 50);
    collector.gauge('test.metric', 'document-analyzer', 100);
    const latest = collector.getLatest('test.metric');
    expect(latest?.value).toBe(100);
  });

  it('should clear metrics', () => {
    collector.counter('test.metric', 'document-analyzer');
    collector.clear();
    expect(collector.getMetricCount()).toBe(0);
  });
});

describe('TraceCollector', () => {
  let collector: TraceCollector;

  beforeEach(() => {
    collector = new TraceCollector();
  });

  it('should create an instance', () => {
    expect(collector).toBeInstanceOf(TraceCollector);
  });

  it('should start a trace', () => {
    const spanId = collector.startTrace('trace-1', 'Test Trace', 'document-analyzer');
    expect(spanId).toBeDefined();
    expect(collector.getTraceCount()).toBe(1);
  });

  it('should start a span', () => {
    collector.startTrace('trace-1', 'Test Trace', 'document-analyzer');
    const spanId = collector.startSpan('trace-1', 'root-span', 'Child Span', 'complexity-analyzer');
    expect(spanId).toBeDefined();
  });

  it('should end a span', () => {
    collector.startTrace('trace-1', 'Test Trace', 'document-analyzer');
    const spanId = collector.startSpan('trace-1', 'root-span', 'Child Span', 'complexity-analyzer');
    collector.endSpan(spanId, 'ok');
    const trace = collector.getTrace('trace-1');
    expect(trace?.spans.length).toBe(2);
  });

  it('should query traces', () => {
    collector.startTrace('trace-1', 'Test Trace', 'document-analyzer');
    const traces = collector.query(new Date(Date.now() - 10000), new Date());
    expect(traces.length).toBe(1);
  });

  it('should get active spans', () => {
    collector.startTrace('trace-1', 'Test Trace', 'document-analyzer');
    const activeSpans = collector.getActiveSpans();
    expect(activeSpans.length).toBe(1);
  });

  it('should clear traces', () => {
    collector.startTrace('trace-1', 'Test Trace', 'document-analyzer');
    collector.clear();
    expect(collector.getTraceCount()).toBe(0);
  });
});

describe('LogCollector', () => {
  let collector: LogCollector;

  beforeEach(() => {
    collector = new LogCollector();
  });

  it('should create an instance', () => {
    expect(collector).toBeInstanceOf(LogCollector);
  });

  it('should collect logs', () => {
    collector.info('Test log', 'document-analyzer');
    expect(collector.getLogCount()).toBe(1);
  });

  it('should query logs', () => {
    collector.info('Test log', 'document-analyzer');
    const logs = collector.query(new Date(Date.now() - 10000), new Date());
    expect(logs.length).toBe(1);
  });

  it('should filter by level', () => {
    collector.info('Info log', 'document-analyzer');
    collector.warn('Warn log', 'document-analyzer');
    collector.error('Error log', 'document-analyzer');
    const infoLogs = collector.query(new Date(Date.now() - 10000), new Date(), 'info');
    expect(infoLogs.length).toBe(1);
  });

  it('should filter by module', () => {
    collector.info('Log 1', 'document-analyzer');
    collector.info('Log 2', 'complexity-analyzer');
    const docLogs = collector.query(new Date(Date.now() - 10000), new Date(), undefined, 'document-analyzer');
    expect(docLogs.length).toBe(1);
  });

  it('should search logs', () => {
    collector.info('Test log message', 'document-analyzer');
    collector.info('Another message', 'document-analyzer');
    const results = collector.search('test', new Date(Date.now() - 10000), new Date());
    expect(results.length).toBe(1);
  });

  it('should clear logs', () => {
    collector.info('Test log', 'document-analyzer');
    collector.clear();
    expect(collector.getLogCount()).toBe(0);
  });
});

describe('HealthManager', () => {
  let manager: HealthManager;

  beforeEach(() => {
    manager = new HealthManager();
  });

  it('should create an instance', () => {
    expect(manager).toBeInstanceOf(HealthManager);
  });

  it('should register health check', () => {
    manager.registerHealthCheck('document-analyzer', async () => ({
      module: 'document-analyzer',
      status: 'healthy',
      timestamp: new Date(),
      details: {},
      responseTime: 10,
    }));
    expect(manager.getModules()).toContain('document-analyzer');
  });

  it('should check health', async () => {
    manager.registerHealthCheck('document-analyzer', async () => ({
      module: 'document-analyzer',
      status: 'healthy',
      timestamp: new Date(),
      details: {},
      responseTime: 10,
    }));

    const health = await manager.checkHealth('document-analyzer');
    expect(health.status).toBe('healthy');
  });

  it('should get latest health', async () => {
    manager.registerHealthCheck('document-analyzer', async () => ({
      module: 'document-analyzer',
      status: 'healthy',
      timestamp: new Date(),
      details: {},
      responseTime: 10,
    }));

    await manager.checkHealth('document-analyzer');
    const latest = manager.getLatestHealth('document-analyzer');
    expect(latest?.status).toBe('healthy');
  });

  it('should get overall health', async () => {
    manager.registerHealthCheck('document-analyzer', async () => ({
      module: 'document-analyzer',
      status: 'healthy',
      timestamp: new Date(),
      details: {},
      responseTime: 10,
    }));

    await manager.checkHealth('document-analyzer');
    const overall = manager.getOverallHealth();
    expect(overall).toBe('healthy');
  });
});

describe('AlertManager', () => {
  let manager: AlertManager;

  beforeEach(() => {
    manager = new AlertManager();
  });

  it('should create an instance', () => {
    expect(manager).toBeInstanceOf(AlertManager);
  });

  it('should trigger alerts', () => {
    const alert = manager.triggerAlert('warning', 'document-analyzer', 'Test alert');
    expect(alert).toBeDefined();
    expect(alert.severity).toBe('warning');
  });

  it('should acknowledge alerts', () => {
    const alert = manager.triggerAlert('warning', 'document-analyzer', 'Test alert');
    const acknowledged = manager.acknowledgeAlert(alert.id);
    expect(acknowledged).toBe(true);
  });

  it('should resolve alerts', () => {
    const alert = manager.triggerAlert('warning', 'document-analyzer', 'Test alert');
    const resolved = manager.resolveAlert(alert.id);
    expect(resolved).toBe(true);
  });

  it('should get active alerts', () => {
    manager.triggerAlert('warning', 'document-analyzer', 'Test alert');
    const active = manager.getActiveAlerts();
    expect(active.length).toBe(1);
  });

  it('should get alerts by module', () => {
    manager.triggerAlert('warning', 'document-analyzer', 'Alert 1');
    manager.triggerAlert('warning', 'complexity-analyzer', 'Alert 2');
    const docAlerts = manager.getAlertsByModule('document-analyzer');
    expect(docAlerts.length).toBe(1);
  });

  it('should get alerts by severity', () => {
    manager.triggerAlert('warning', 'document-analyzer', 'Alert 1');
    manager.triggerAlert('critical', 'document-analyzer', 'Alert 2');
    const warningAlerts = manager.getAlertsBySeverity('warning');
    expect(warningAlerts.length).toBe(1);
  });
});

describe('MetricsStore', () => {
  let store: MetricsStore;

  beforeEach(() => {
    store = new MetricsStore();
  });

  it('should create an instance', () => {
    expect(store).toBeInstanceOf(MetricsStore);
  });

  it('should store metrics', () => {
    store.store({
      name: 'test.metric',
      type: 'counter',
      value: 1,
      labels: {},
      timestamp: new Date(),
      module: 'document-analyzer',
    });
    expect(store.getCount()).toBe(1);
  });

  it('should query metrics', () => {
    store.store({
      name: 'test.metric',
      type: 'counter',
      value: 1,
      labels: {},
      timestamp: new Date(),
      module: 'document-analyzer',
    });
    const metrics = store.query('test.metric', new Date(Date.now() - 10000), new Date());
    expect(metrics.length).toBe(1);
  });

  it('should aggregate metrics', () => {
    store.store({ name: 'test.metric', type: 'counter', value: 5, labels: {}, timestamp: new Date(), module: 'document-analyzer' });
    store.store({ name: 'test.metric', type: 'counter', value: 10, labels: {}, timestamp: new Date(), module: 'document-analyzer' });
    const sum = store.aggregate('test.metric', new Date(Date.now() - 10000), new Date(), 'sum');
    expect(sum).toBe(15);
  });

  it('should clear store', () => {
    store.store({ name: 'test.metric', type: 'counter', value: 1, labels: {}, timestamp: new Date(), module: 'document-analyzer' });
    store.clear();
    expect(store.getCount()).toBe(0);
  });
});

describe('TraceStore', () => {
  let store: TraceStore;

  beforeEach(() => {
    store = new TraceStore();
  });

  it('should create an instance', () => {
    expect(store).toBeInstanceOf(TraceStore);
  });

  it('should store traces', () => {
    const trace: ITrace = {
      traceId: 'trace-1',
      spans: [],
      startTime: new Date(),
      status: 'ok',
      rootSpan: {
        traceId: 'trace-1',
        spanId: 'span-1',
        name: 'Root',
        module: 'document-analyzer',
        startTime: new Date(),
        status: 'ok',
        attributes: {},
        events: [],
      },
    };
    store.store(trace);
    expect(store.getCount()).toBe(1);
  });

  it('should get traces', () => {
    const trace: ITrace = {
      traceId: 'trace-1',
      spans: [],
      startTime: new Date(),
      status: 'ok',
      rootSpan: {
        traceId: 'trace-1',
        spanId: 'span-1',
        name: 'Root',
        module: 'document-analyzer',
        startTime: new Date(),
        status: 'ok',
        attributes: {},
        events: [],
      },
    };
    store.store(trace);
    const retrieved = store.get('trace-1');
    expect(retrieved).toBeDefined();
  });

  it('should query traces', () => {
    const trace: ITrace = {
      traceId: 'trace-1',
      spans: [],
      startTime: new Date(),
      status: 'ok',
      rootSpan: {
        traceId: 'trace-1',
        spanId: 'span-1',
        name: 'Root',
        module: 'document-analyzer',
        startTime: new Date(),
        status: 'ok',
        attributes: {},
        events: [],
      },
    };
    store.store(trace);
    const traces = store.query(new Date(Date.now() - 10000), new Date());
    expect(traces.length).toBe(1);
  });

  it('should clear store', () => {
    store.store({
      traceId: 'trace-1',
      spans: [],
      startTime: new Date(),
      status: 'ok',
      rootSpan: {
        traceId: 'trace-1',
        spanId: 'span-1',
        name: 'Root',
        module: 'document-analyzer',
        startTime: new Date(),
        status: 'ok',
        attributes: {},
        events: [],
      },
    });
    store.clear();
    expect(store.getCount()).toBe(0);
  });
});

describe('LogStore', () => {
  let store: LogStore;

  beforeEach(() => {
    store = new LogStore();
  });

  it('should create an instance', () => {
    expect(store).toBeInstanceOf(LogStore);
  });

  it('should store logs', () => {
    store.store({
      level: 'info',
      message: 'Test log',
      module: 'document-analyzer',
      timestamp: new Date(),
      attributes: {},
    });
    expect(store.getCount()).toBe(1);
  });

  it('should query logs', () => {
    store.store({
      level: 'info',
      message: 'Test log',
      module: 'document-analyzer',
      timestamp: new Date(),
      attributes: {},
    });
    const logs = store.query(new Date(Date.now() - 10000), new Date());
    expect(logs.length).toBe(1);
  });

  it('should clear store', () => {
    store.store({
      level: 'info',
      message: 'Test log',
      module: 'document-analyzer',
      timestamp: new Date(),
      attributes: {},
    });
    store.clear();
    expect(store.getCount()).toBe(0);
  });
});

describe('PerformanceAnalyzer', () => {
  let analyzer: PerformanceAnalyzer;
  let metricsCollector: MetricsCollector;

  beforeEach(() => {
    metricsCollector = new MetricsCollector();
    analyzer = new PerformanceAnalyzer(metricsCollector);
  });

  it('should create an instance', () => {
    expect(analyzer).toBeInstanceOf(PerformanceAnalyzer);
  });

  it('should generate report', () => {
    metricsCollector.counter('jobs.total', 'job-queue', {}, 100);
    metricsCollector.counter('jobs.completed', 'job-queue', {}, 90);
    metricsCollector.counter('jobs.failed', 'job-queue', {}, 10);

    const report = analyzer.generateReport(new Date(Date.now() - 10000), new Date());
    expect(report.totalJobs).toBe(100);
    expect(report.completedJobs).toBe(90);
    expect(report.failedJobs).toBe(10);
    expect(report.successRate).toBe(0.9);
  });
});

describe('CapacityPlanner', () => {
  let planner: CapacityPlanner;
  let metricsCollector: MetricsCollector;

  beforeEach(() => {
    metricsCollector = new MetricsCollector();
    planner = new CapacityPlanner(metricsCollector);
  });

  it('should create an instance', () => {
    expect(planner).toBeInstanceOf(CapacityPlanner);
  });

  it('should get growth rate', () => {
    metricsCollector.gauge('storage.usage', 'storage-manager', 0.5);
    const rate = planner.getGrowthRate('storage-manager', 'storage.usage', 7);
    expect(rate).toBe(0);
  });
});

describe('MonitoringEventManager', () => {
  let eventManager: MonitoringEventManager;

  beforeEach(() => {
    eventManager = new MonitoringEventManager();
  });

  it('should create an instance', () => {
    expect(eventManager).toBeInstanceOf(MonitoringEventManager);
  });

  it('should emit and listen to events', () => {
    const listener = vi.fn();
    eventManager.on('MetricCollected', listener);
    eventManager.emitMetricCollected({
      name: 'test.metric',
      type: 'counter',
      value: 1,
      labels: {},
      timestamp: new Date(),
      module: 'document-analyzer',
    });
    expect(listener).toHaveBeenCalled();
  });

  it('should remove listeners', () => {
    const listener = vi.fn();
    eventManager.on('MetricCollected', listener);
    eventManager.off('MetricCollected', listener);
    eventManager.emitMetricCollected({
      name: 'test.metric',
      type: 'counter',
      value: 1,
      labels: {},
      timestamp: new Date(),
      module: 'document-analyzer',
    });
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('MonitoringLogger', () => {
  let logger: MonitoringLogger;

  beforeEach(() => {
    logger = new MonitoringLogger();
  });

  it('should create an instance', () => {
    expect(logger).toBeInstanceOf(MonitoringLogger);
  });

  it('should log messages', () => {
    logger.info('Test message', 'document-analyzer');
    const logs = logger.getLogs();
    expect(logs.length).toBe(1);
    expect(logs[0].message).toBe('Test message');
  });

  it('should filter logs by level', () => {
    logger.info('Info message', 'document-analyzer');
    logger.warn('Warn message', 'document-analyzer');
    logger.error('Error message', 'document-analyzer');

    const infoLogs = logger.getLogs('info');
    const warnLogs = logger.getLogs('warn');
    const errorLogs = logger.getLogs('error');

    expect(infoLogs.length).toBe(1);
    expect(warnLogs.length).toBe(1);
    expect(errorLogs.length).toBe(1);
  });

  it('should clear logs', () => {
    logger.info('Test message', 'document-analyzer');
    logger.clearLogs();
    expect(logger.getLogCount()).toBe(0);
  });
});

describe('Singleton Instances', () => {
  it('should export singleton instances', () => {
    expect(monitoringManager).toBeInstanceOf(MonitoringManager);
    expect(metricsCollector).toBeInstanceOf(MetricsCollector);
    expect(traceCollector).toBeInstanceOf(TraceCollector);
    expect(logCollector).toBeInstanceOf(LogCollector);
    expect(healthManager).toBeInstanceOf(HealthManager);
    expect(alertManager).toBeInstanceOf(AlertManager);
    expect(metricsStore).toBeInstanceOf(MetricsStore);
    expect(traceStore).toBeInstanceOf(TraceStore);
    expect(logStore).toBeInstanceOf(LogStore);
    expect(monitoringEventManager).toBeInstanceOf(MonitoringEventManager);
    expect(monitoringLogger).toBeInstanceOf(MonitoringLogger);
  });
});
