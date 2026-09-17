import { IMetric, IMetricDefinition, MonitoredModule } from './MonitoringTypes';

export class MetricsCollector {
  private metrics: IMetric[] = [];
  private definitions = new Map<string, IMetricDefinition>();
  private maxMetrics = 100000;

  registerDefinition(definition: IMetricDefinition): void {
    this.definitions.set(definition.name, definition);
  }

  collect(metric: IMetric): void {
    this.metrics.push(metric);
    if (this.metrics.length > this.maxMetrics) {
      this.metrics.shift();
    }
  }

  counter(name: string, module: MonitoredModule, labels: Record<string, string> = {}, value = 1): void {
    this.collect({
      name,
      type: 'counter',
      value,
      labels,
      timestamp: new Date(),
      module,
    });
  }

  gauge(name: string, module: MonitoredModule, value: number, labels: Record<string, string> = {}): void {
    this.collect({
      name,
      type: 'gauge',
      value,
      labels,
      timestamp: new Date(),
      module,
    });
  }

  histogram(name: string, module: MonitoredModule, value: number, labels: Record<string, string> = {}): void {
    this.collect({
      name,
      type: 'histogram',
      value,
      labels,
      timestamp: new Date(),
      module,
    });
  }

  summary(name: string, module: MonitoredModule, value: number, labels: Record<string, string> = {}): void {
    this.collect({
      name,
      type: 'summary',
      value,
      labels,
      timestamp: new Date(),
      module,
    });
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

  getLatest(name: string, module?: MonitoredModule): IMetric | undefined {
    for (let i = this.metrics.length - 1; i >= 0; i--) {
      const m = this.metrics[i];
      if (m.name === name && (!module || m.module === module)) {
        return m;
      }
    }
    return undefined;
  }

  getByModule(module: MonitoredModule, start: Date, end: Date): IMetric[] {
    return this.metrics.filter((m) => {
      if (m.module !== module) return false;
      if (m.timestamp < start || m.timestamp > end) return false;
      return true;
    });
  }

  clear(): void {
    this.metrics = [];
  }

  getMetricCount(): number {
    return this.metrics.length;
  }

  getDefinitions(): IMetricDefinition[] {
    return Array.from(this.definitions.values());
  }
}

export const metricsCollector = new MetricsCollector();
