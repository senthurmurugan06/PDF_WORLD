import { IBenchmarkResult, IBenchmarkMetrics, IBenchmarkRun } from './BenchmarkTypes';

export class BenchmarkMetricsCollector {
  private metrics: IBenchmarkMetrics = {
    totalRuns: 0,
    totalBenchmarks: 0,
    averageExecutionTime: 0,
    averageQualityScore: 0,
    averageSimilarityScore: 0,
    regressionCount: 0,
  };

  private allResults: IBenchmarkResult[] = [];

  recordRun(run: IBenchmarkRun): void {
    this.metrics.totalRuns++;
    this.metrics.totalBenchmarks += run.results.length;

    for (const result of run.results) {
      this.allResults.push(result);
    }

    this.updateAverages();
  }

  recordResult(result: IBenchmarkResult): void {
    this.allResults.push(result);
    this.metrics.totalBenchmarks++;
    this.updateAverages();
  }

  recordRegression(): void {
    this.metrics.regressionCount++;
  }

  getMetrics(): IBenchmarkMetrics {
    return { ...this.metrics };
  }

  getAverageExecutionTime(): number {
    if (this.allResults.length === 0) return 0;
    return this.allResults.reduce((sum, r) => sum + r.executionTime, 0) / this.allResults.length;
  }

  getAverageQualityScore(): number {
    if (this.allResults.length === 0) return 0;
    return this.allResults.reduce((sum, r) => sum + r.qualityScore, 0) / this.allResults.length;
  }

  getAverageSimilarityScore(): number {
    if (this.allResults.length === 0) return 0;
    return this.allResults.reduce((sum, r) => sum + r.similarityScore, 0) / this.allResults.length;
  }

  getSuccessRate(): number {
    if (this.allResults.length === 0) return 0;
    return this.allResults.filter((r) => r.success).length / this.allResults.length;
  }

  getResultsByEngine(engineId: string): IBenchmarkResult[] {
    return this.allResults.filter((r) => r.engineId === engineId);
  }

  getResultsByOperation(operation: string): IBenchmarkResult[] {
    return this.allResults.filter((r) => r.operation === operation);
  }

  private updateAverages(): void {
    if (this.allResults.length === 0) return;

    this.metrics.averageExecutionTime = this.getAverageExecutionTime();
    this.metrics.averageQualityScore = this.getAverageQualityScore();
    this.metrics.averageSimilarityScore = this.getAverageSimilarityScore();
    this.metrics.lastRunDate = new Date();
  }

  clear(): void {
    this.metrics = {
      totalRuns: 0,
      totalBenchmarks: 0,
      averageExecutionTime: 0,
      averageQualityScore: 0,
      averageSimilarityScore: 0,
      regressionCount: 0,
    };
    this.allResults = [];
  }
}

export const benchmarkMetricsCollector = new BenchmarkMetricsCollector();
