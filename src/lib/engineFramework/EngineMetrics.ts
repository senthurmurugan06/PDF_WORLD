import { IEngineMetrics, IEngineAdapter } from './EngineTypes';

export class EngineMetricsCollector {
  private metricsHistory = new Map<string, IEngineMetrics[]>();
  private metricsUpdateCallbacks = new Map<string, (metrics: IEngineMetrics) => void>();

  recordMetrics(engineId: string, metrics: IEngineMetrics): void {
    const history = this.metricsHistory.get(engineId) || [];
    history.push(metrics);
    if (history.length > 1000) {
      history.shift();
    }
    this.metricsHistory.set(engineId, history);

    const callback = this.metricsUpdateCallbacks.get(engineId);
    if (callback) {
      callback(metrics);
    }
  }

  getMetrics(engineId: string): IEngineMetrics | null {
    const history = this.metricsHistory.get(engineId);
    if (!history || history.length === 0) {
      return null;
    }
    return history[history.length - 1];
  }

  getMetricsHistory(engineId: string): IEngineMetrics[] {
    return this.metricsHistory.get(engineId) || [];
  }

  getAverageMetrics(engineId: string): IEngineMetrics | null {
    const history = this.metricsHistory.get(engineId);
    if (!history || history.length === 0) {
      return null;
    }

    const avg: IEngineMetrics = {
      conversionTime: this.average(history.map((m) => m.conversionTime)),
      cpuUsage: this.average(history.map((m) => m.cpuUsage)),
      memoryUsage: this.average(history.map((m) => m.memoryUsage)),
      successRate: this.average(history.map((m) => m.successRate)),
      failureRate: this.average(history.map((m) => m.failureRate)),
      qualityScore: this.average(history.map((m) => m.qualityScore)),
      similarityScore: this.average(history.map((m) => m.similarityScore)),
      totalConversions: history.reduce((sum, m) => sum + m.totalConversions, 0),
      lastUpdated: new Date(),
    };

    return avg;
  }

  onMetricsUpdate(engineId: string, callback: (metrics: IEngineMetrics) => void): void {
    this.metricsUpdateCallbacks.set(engineId, callback);
  }

  collectMetricsFromEngine(engine: IEngineAdapter): IEngineMetrics {
    const metrics = engine.getMetrics();
    this.recordMetrics(engine.id, metrics);
    return metrics;
  }

  collectAllMetrics(engines: IEngineAdapter[]): Map<string, IEngineMetrics> {
    const results = new Map<string, IEngineMetrics>();
    for (const engine of engines) {
      const metrics = this.collectMetricsFromEngine(engine);
      results.set(engine.id, metrics);
    }
    return results;
  }

  getTopEnginesBySuccessRate(engines: IEngineAdapter[], limit: number): IEngineAdapter[] {
    const metricsArray = engines.map((engine) => ({
      engine,
      metrics: this.getMetrics(engine.id),
    }));

    return metricsArray
      .filter((item) => item.metrics !== null)
      .sort((a, b) => (b.metrics?.successRate || 0) - (a.metrics?.successRate || 0))
      .slice(0, limit)
      .map((item) => item.engine);
  }

  getTopEnginesBySpeed(engines: IEngineAdapter[], limit: number): IEngineAdapter[] {
    const metricsArray = engines.map((engine) => ({
      engine,
      metrics: this.getMetrics(engine.id),
    }));

    return metricsArray
      .filter((item) => item.metrics !== null)
      .sort((a, b) => (a.metrics?.conversionTime || Infinity) - (b.metrics?.conversionTime || Infinity))
      .slice(0, limit)
      .map((item) => item.engine);
  }

  getTopEnginesByQuality(engines: IEngineAdapter[], limit: number): IEngineAdapter[] {
    const metricsArray = engines.map((engine) => ({
      engine,
      metrics: this.getMetrics(engine.id),
    }));

    return metricsArray
      .filter((item) => item.metrics !== null)
      .sort((a, b) => (b.metrics?.qualityScore || 0) - (a.metrics?.qualityScore || 0))
      .slice(0, limit)
      .map((item) => item.engine);
  }

  clearHistory(engineId: string): void {
    this.metricsHistory.delete(engineId);
  }

  clearAllHistory(): void {
    this.metricsHistory.clear();
  }

  private average(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
}

export const engineMetricsCollector = new EngineMetricsCollector();
