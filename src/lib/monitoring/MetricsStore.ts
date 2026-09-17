import { IMetric, IMetricsStore } from './MonitoringTypes';

export class MetricsStore implements IMetricsStore {
  private metrics: IMetric[] = [];
  private maxSize = 500000;

  store(metric: IMetric): void {
    this.metrics.push(metric);
    if (this.metrics.length > this.maxSize) {
      this.metrics.shift();
    }
  }

  storeBatch(metrics: IMetric[]): void {
    for (const metric of metrics) {
      this.store(metric);
    }
  }

  query(name: string, start: Date, end: Date, labels?: Record<string, string>): IMetric[] {
    return this.metrics.filter((m) => {
      if (m.name !== name) return false;
      if (m.timestamp < start || m.timestamp > end) return false;
      if (labels) {
        for (const [key, value] of Object.entries(labels)) {
          if (m.labels[key] !== value) return false;
        }
      }
      return true;
    });
  }

  aggregate(name: string, start: Date, end: Date, aggregation: 'avg' | 'sum' | 'min' | 'max' | 'count'): number {
    const metrics = this.query(name, start, end);
    if (metrics.length === 0) return 0;

    const values = metrics.map((m) => m.value);

    switch (aggregation) {
      case 'avg':
        return values.reduce((a, b) => a + b, 0) / values.length;
      case 'sum':
        return values.reduce((a, b) => a + b, 0);
      case 'min':
        return Math.min(...values);
      case 'max':
        return Math.max(...values);
      case 'count':
        return values.length;
    }
  }

  getPercentile(name: string, start: Date, end: Date, percentile: number): number {
    const metrics = this.query(name, start, end);
    if (metrics.length === 0) return 0;

    const sorted = metrics.map((m) => m.value).sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  getLatest(name: string): IMetric | undefined {
    for (let i = this.metrics.length - 1; i >= 0; i--) {
      if (this.metrics[i].name === name) {
        return this.metrics[i];
      }
    }
    return undefined;
  }

  getCount(): number {
    return this.metrics.length;
  }

  clear(): void {
    this.metrics = [];
  }
}

export const metricsStore = new MetricsStore();
