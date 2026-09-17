import { IBaseline, IBenchmarkResult, BenchmarkOperation } from './BenchmarkTypes';

export class BaselineManager {
  private baselines = new Map<string, IBaseline>();
  private baselineHistory = new Map<string, IBaseline[]>();

  setBaseline(baseline: IBaseline): void {
    const key = this.getKey(baseline.engineId, baseline.operation);
    const existing = this.baselines.get(key);

    if (existing) {
      const history = this.baselineHistory.get(key) || [];
      history.push({ ...existing });
      this.baselineHistory.set(key, history);
    }

    this.baselines.set(key, { ...baseline, updatedAt: new Date() });
  }

  getBaseline(engineId: string, operation: BenchmarkOperation): IBaseline | undefined {
    return this.baselines.get(this.getKey(engineId, operation));
  }

  getBaselinesForEngine(engineId: string): IBaseline[] {
    return Array.from(this.baselines.values()).filter((b) => b.engineId === engineId);
  }

  getBaselinesForOperation(operation: BenchmarkOperation): IBaseline[] {
    return Array.from(this.baselines.values()).filter((b) => b.operation === operation);
  }

  getAllBaselines(): IBaseline[] {
    return Array.from(this.baselines.values());
  }

  updateBaselineFromResults(
    engineId: string,
    operation: BenchmarkOperation,
    results: IBenchmarkResult[],
    updatedBy: string
  ): IBaseline {
    const relevantResults = results.filter(
      (r) => r.engineId === engineId && r.operation === operation
    );

    if (relevantResults.length === 0) {
      throw new Error('No relevant results found for baseline update');
    }

    const avgQuality = relevantResults.reduce((sum, r) => sum + r.qualityScore, 0) / relevantResults.length;
    const avgSimilarity = relevantResults.reduce((sum, r) => sum + r.similarityScore, 0) / relevantResults.length;
    const avgRuntime = relevantResults.reduce((sum, r) => sum + r.executionTime, 0) / relevantResults.length;
    const avgMemory = relevantResults.reduce((sum, r) => sum + r.memoryUsage, 0) / relevantResults.length;

    const baseline: IBaseline = {
      engineId,
      operation,
      qualityBaseline: avgQuality,
      similarityBaseline: avgSimilarity,
      performanceBaseline: avgRuntime,
      memoryBaseline: avgMemory,
      runtimeBaseline: avgRuntime,
      updatedAt: new Date(),
      updatedBy,
    };

    this.setBaseline(baseline);
    return baseline;
  }

  getBaselineHistory(engineId: string, operation: BenchmarkOperation): IBaseline[] {
    const key = this.getKey(engineId, operation);
    return this.baselineHistory.get(key) || [];
  }

  compareBaselines(engineId: string, operation: BenchmarkOperation): {
    current: IBaseline | undefined;
    previous: IBaseline | undefined;
    changes: Partial<IBaseline>;
  } {
    const current = this.getBaseline(engineId, operation);
    const history = this.getBaselineHistory(engineId, operation);
    const previous = history.length > 0 ? history[history.length - 1] : undefined;

    const changes: Partial<IBaseline> = {};

    if (current && previous) {
      changes.qualityBaseline = current.qualityBaseline - previous.qualityBaseline;
      changes.similarityBaseline = current.similarityBaseline - previous.similarityBaseline;
      changes.performanceBaseline = current.performanceBaseline - previous.performanceBaseline;
      changes.memoryBaseline = current.memoryBaseline - previous.memoryBaseline;
      changes.runtimeBaseline = current.runtimeBaseline - previous.runtimeBaseline;
    }

    return { current, previous, changes };
  }

  exportBaselines(): IBaseline[] {
    return this.getAllBaselines();
  }

  importBaselines(baselines: IBaseline[]): void {
    for (const baseline of baselines) {
      this.setBaseline(baseline);
    }
  }

  clear(): void {
    this.baselines.clear();
    this.baselineHistory.clear();
  }

  private getKey(engineId: string, operation: BenchmarkOperation): string {
    return `${engineId}:${operation}`;
  }
}

export const baselineManager = new BaselineManager();
