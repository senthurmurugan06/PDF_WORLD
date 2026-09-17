import { IPerformanceReport, MonitoredModule } from './MonitoringTypes';
import { MetricsCollector } from './MetricsCollector';

export class PerformanceAnalyzer {
  private metricsCollector: MetricsCollector;

  constructor(metricsCollector: MetricsCollector) {
    this.metricsCollector = metricsCollector;
  }

  generateReport(start: Date, end: Date): IPerformanceReport {
    const totalJobs = this.metricsCollector.aggregate('jobs.total', start, end, 'sum');
    const completedJobs = this.metricsCollector.aggregate('jobs.completed', start, end, 'sum');
    const failedJobs = this.metricsCollector.aggregate('jobs.failed', start, end, 'sum');
    const successRate = totalJobs > 0 ? completedJobs / totalJobs : 0;

    const processingTimes = this.metricsCollector.query('conversion.duration', start, end);
    const averageProcessingTime =
      processingTimes.length > 0
        ? processingTimes.reduce((sum, m) => sum + m.value, 0) / processingTimes.length
        : 0;

    const p95Latency = this.metricsCollector.getPercentile('conversion.duration', start, end, 95);
    const p99Latency = this.metricsCollector.getPercentile('conversion.duration', start, end, 99);

    const engineMetrics = this.metricsCollector.query('engine.conversion.time', start, end);
    const engineTimes = new Map<string, number[]>();
    for (const metric of engineMetrics) {
      const engineId = metric.labels['engine_id'] || 'unknown';
      const times = engineTimes.get(engineId) || [];
      times.push(metric.value);
      engineTimes.set(engineId, times);
    }

    let fastestEngine = '';
    let slowestEngine = '';
    let fastestAvg = Infinity;
    let slowestAvg = 0;

    for (const [engineId, times] of engineTimes) {
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      if (avg < fastestAvg) {
        fastestAvg = avg;
        fastestEngine = engineId;
      }
      if (avg > slowestAvg) {
        slowestAvg = avg;
        slowestEngine = engineId;
      }
    }

    const concurrencyMetrics = this.metricsCollector.query('worker.concurrency', start, end);
    const peakConcurrency =
      concurrencyMetrics.length > 0 ? Math.max(...concurrencyMetrics.map((m) => m.value)) : 0;

    const bottlenecks = this.identifyBottlenecks(start, end);

    return {
      period: { start, end },
      totalJobs,
      completedJobs,
      failedJobs,
      successRate,
      averageProcessingTime,
      p95Latency,
      p99Latency,
      fastestEngine,
      slowestEngine,
      peakConcurrency,
      bottlenecks,
    };
  }

  private identifyBottlenecks(start: Date, end: Date): string[] {
    const bottlenecks: string[] = [];

    const queueLength = this.metricsCollector.getPercentile('queue.length', start, end, 95);
    if (queueLength > 100) {
      bottlenecks.push('High queue length detected');
    }

    const workerUtilization = this.metricsCollector.aggregate('worker.utilization', start, end, 'avg');
    if (workerUtilization > 0.9) {
      bottlenecks.push('High worker utilization');
    }

    const errorRate = this.metricsCollector.aggregate('jobs.failed', start, end, 'sum');
    const totalJobs = this.metricsCollector.aggregate('jobs.total', start, end, 'sum');
    if (totalJobs > 0 && errorRate / totalJobs > 0.1) {
      bottlenecks.push('High error rate');
    }

    const storageUsage = this.metricsCollector.getLatest('storage.usage');
    if (storageUsage && storageUsage.value > 0.9) {
      bottlenecks.push('High storage usage');
    }

    return bottlenecks;
  }

  getEnginePerformance(start: Date, end: Date): Map<string, { avgTime: number; successRate: number }> {
    const result = new Map<string, { avgTime: number; successRate: number }>();

    const engineTimes = this.metricsCollector.query('engine.conversion.time', start, end);
    const engineSuccesses = this.metricsCollector.query('engine.conversion.success', start, end);
    const engineFailures = this.metricsCollector.query('engine.conversion.failure', start, end);

    const engineTimeMap = new Map<string, number[]>();
    for (const metric of engineTimes) {
      const engineId = metric.labels['engine_id'] || 'unknown';
      const times = engineTimeMap.get(engineId) || [];
      times.push(metric.value);
      engineTimeMap.set(engineId, times);
    }

    const engineSuccessMap = new Map<string, number>();
    for (const metric of engineSuccesses) {
      const engineId = metric.labels['engine_id'] || 'unknown';
      engineSuccessMap.set(engineId, (engineSuccessMap.get(engineId) || 0) + metric.value);
    }

    const engineFailureMap = new Map<string, number>();
    for (const metric of engineFailures) {
      const engineId = metric.labels['engine_id'] || 'unknown';
      engineFailureMap.set(engineId, (engineFailureMap.get(engineId) || 0) + metric.value);
    }

    for (const [engineId, times] of engineTimeMap) {
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const successes = engineSuccessMap.get(engineId) || 0;
      const failures = engineFailureMap.get(engineId) || 0;
      const total = successes + failures;
      const successRate = total > 0 ? successes / total : 0;

      result.set(engineId, { avgTime, successRate });
    }

    return result;
  }

  getModulePerformance(
    start: Date,
    end: Date
  ): Map<MonitoredModule, { metricCount: number; errorCount: number }> {
    const result = new Map<MonitoredModule, { metricCount: number; errorCount: number }>();

    const modules: MonitoredModule[] = [
      'document-analyzer',
      'complexity-analyzer',
      'engine-registry',
      'engine-selector',
      'pipeline-manager',
      'worker-pool',
      'job-queue',
      'storage-manager',
      'execution-manager',
      'quality-validation',
      'similarity-engine',
      'retry-manager',
      'engine-adapter-framework',
    ];

    for (const module of modules) {
      const metrics = this.metricsCollector.getByModule(module, start, end);
      const errorMetrics = metrics.filter((m) => m.name.includes('error') || m.name.includes('failure'));

      result.set(module, {
        metricCount: metrics.length,
        errorCount: errorMetrics.length,
      });
    }

    return result;
  }
}

export function createPerformanceAnalyzer(metricsCollector: MetricsCollector): PerformanceAnalyzer {
  return new PerformanceAnalyzer(metricsCollector);
}
