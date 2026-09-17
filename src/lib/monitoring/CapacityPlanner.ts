import { IMetric, ICapacityPrediction, MonitoredModule } from './MonitoringTypes';
import { MetricsCollector } from './MetricsCollector';

export class CapacityPlanner {
  private metricsCollector: MetricsCollector;

  constructor(metricsCollector: MetricsCollector) {
    this.metricsCollector = metricsCollector;
  }

  predictCapacity(
    module: MonitoredModule,
    metric: string,
    daysAhead: number
  ): ICapacityPrediction | null {
    const end = new Date();
    const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);

    const metrics = this.metricsCollector.query(metric, start, end, { module });
    if (metrics.length < 2) return null;

    const currentValue = metrics[metrics.length - 1].value;
    const trend = this.calculateTrend(metrics);
    const predictedValue = this.predictValue(currentValue, trend, daysAhead);
    const confidence = this.calculateConfidence(metrics);

    return {
      module,
      metric,
      currentValue,
      predictedValue: new Date(end.getTime() + daysAhead * 24 * 60 * 60 * 1000),
      predictedValueAtDate: predictedValue,
      trend: trend > 0.01 ? 'increasing' : trend < -0.01 ? 'decreasing' : 'stable',
      confidence,
    };
  }

  predictWorkerDemand(daysAhead: number): ICapacityPrediction | null {
    return this.predictCapacity('worker-pool', 'worker.utilization', daysAhead);
  }

  predictStorageGrowth(daysAhead: number): ICapacityPrediction | null {
    return this.predictCapacity('storage-manager', 'storage.usage', daysAhead);
  }

  predictCpuGrowth(daysAhead: number): ICapacityPrediction | null {
    return this.predictCapacity('execution-manager', 'cpu.usage', daysAhead);
  }

  predictMemoryGrowth(daysAhead: number): ICapacityPrediction | null {
    return this.predictCapacity('execution-manager', 'memory.usage', daysAhead);
  }

  predictQueueGrowth(daysAhead: number): ICapacityPrediction | null {
    return this.predictCapacity('job-queue', 'queue.length', daysAhead);
  }

  getAllPredictions(daysAhead: number): ICapacityPrediction[] {
    const predictions: ICapacityPrediction[] = [];

    const workerPrediction = this.predictWorkerDemand(daysAhead);
    if (workerPrediction) predictions.push(workerPrediction);

    const storagePrediction = this.predictStorageGrowth(daysAhead);
    if (storagePrediction) predictions.push(storagePrediction);

    const cpuPrediction = this.predictCpuGrowth(daysAhead);
    if (cpuPrediction) predictions.push(cpuPrediction);

    const memoryPrediction = this.predictMemoryGrowth(daysAhead);
    if (memoryPrediction) predictions.push(memoryPrediction);

    const queuePrediction = this.predictQueueGrowth(daysAhead);
    if (queuePrediction) predictions.push(queuePrediction);

    return predictions;
  }

  private calculateTrend(metrics: IMetric[]): number {
    if (metrics.length < 2) return 0;

    const values = metrics.map((m) => m.value);
    const n = values.length;
    const xMean = (n - 1) / 2;
    const yMean = values.reduce((a, b) => a + b, 0) / n;

    let numerator = 0;
    let denominator = 0;

    for (let i = 0; i < n; i++) {
      numerator += (i - xMean) * (values[i] - yMean);
      denominator += (i - xMean) * (i - xMean);
    }

    return denominator === 0 ? 0 : numerator / denominator;
  }

  private predictValue(currentValue: number, trend: number, daysAhead: number): number {
    return currentValue + trend * daysAhead;
  }

  private calculateConfidence(metrics: IMetric[]): number {
    if (metrics.length < 3) return 0.5;

    const values = metrics.map((m) => m.value);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);

    const cv = mean === 0 ? 0 : stdDev / mean;
    const confidence = Math.max(0.3, Math.min(0.95, 1 - cv));

    return confidence;
  }

  getGrowthRate(module: MonitoredModule, metric: string, days: number): number {
    const end = new Date();
    const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);

    const metrics = this.metricsCollector.query(metric, start, end, { module });
    if (metrics.length < 2) return 0;

    const firstValue = metrics[0].value;
    const lastValue = metrics[metrics.length - 1].value;

    return firstValue === 0 ? 0 : (lastValue - firstValue) / firstValue;
  }
}

export function createCapacityPlanner(metricsCollector: MetricsCollector): CapacityPlanner {
  return new CapacityPlanner(metricsCollector);
}
