import {
  IBenchmarkResult,
  IBaseline,
  IRegression,
  RegressionType,
  SeverityLevel,
  BenchmarkOperation,
} from './BenchmarkTypes';

export class RegressionAnalyzer {
  private thresholds = {
    performance: 0.15,
    quality: 0.1,
    similarity: 0.1,
    memory: 0.2,
    runtime: 0.2,
    failure: 0.05,
  };

  setThresholds(thresholds: Partial<typeof this.thresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
  }

  analyzeRegressions(
    results: IBenchmarkResult[],
    baselines: IBaseline[]
  ): IRegression[] {
    const regressions: IRegression[] = [];

    for (const result of results) {
      const baseline = baselines.find(
        (b) => b.engineId === result.engineId && b.operation === result.operation
      );

      if (!baseline) continue;

      const performanceRegression = this.checkPerformanceRegression(result, baseline);
      if (performanceRegression) regressions.push(performanceRegression);

      const qualityRegression = this.checkQualityRegression(result, baseline);
      if (qualityRegression) regressions.push(qualityRegression);

      const similarityRegression = this.checkSimilarityRegression(result, baseline);
      if (similarityRegression) regressions.push(similarityRegression);

      const memoryRegression = this.checkMemoryRegression(result, baseline);
      if (memoryRegression) regressions.push(memoryRegression);

      const runtimeRegression = this.checkRuntimeRegression(result, baseline);
      if (runtimeRegression) regressions.push(runtimeRegression);

      const failureRegression = this.checkFailureRegression(result, baseline);
      if (failureRegression) regressions.push(failureRegression);
    }

    return regressions;
  }

  private checkPerformanceRegression(result: IBenchmarkResult, baseline: IBaseline): IRegression | null {
    const threshold = this.thresholds.performance;
    const regression = (baseline.performanceBaseline - result.executionTime) / baseline.performanceBaseline;

    if (regression > threshold) {
      return this.createRegression(
        'performance',
        result.engineId,
        result.operation,
        result.executionTime,
        baseline.performanceBaseline,
        threshold,
        `Performance degraded by ${Math.round(regression * 100)}%`
      );
    }

    return null;
  }

  private checkQualityRegression(result: IBenchmarkResult, baseline: IBaseline): IRegression | null {
    const threshold = this.thresholds.quality;
    const regression = (baseline.qualityBaseline - result.qualityScore) / baseline.qualityBaseline;

    if (regression > threshold) {
      return this.createRegression(
        'quality',
        result.engineId,
        result.operation,
        result.qualityScore,
        baseline.qualityBaseline,
        threshold,
        `Quality degraded by ${Math.round(regression * 100)}%`
      );
    }

    return null;
  }

  private checkSimilarityRegression(result: IBenchmarkResult, baseline: IBaseline): IRegression | null {
    const threshold = this.thresholds.similarity;
    const regression = (baseline.similarityBaseline - result.similarityScore) / baseline.similarityBaseline;

    if (regression > threshold) {
      return this.createRegression(
        'similarity',
        result.engineId,
        result.operation,
        result.similarityScore,
        baseline.similarityBaseline,
        threshold,
        `Similarity degraded by ${Math.round(regression * 100)}%`
      );
    }

    return null;
  }

  private checkMemoryRegression(result: IBenchmarkResult, baseline: IBaseline): IRegression | null {
    const threshold = this.thresholds.memory;
    const regression = (result.memoryUsage - baseline.memoryBaseline) / baseline.memoryBaseline;

    if (regression > threshold) {
      return this.createRegression(
        'memory',
        result.engineId,
        result.operation,
        result.memoryUsage,
        baseline.memoryBaseline,
        threshold,
        `Memory usage increased by ${Math.round(regression * 100)}%`
      );
    }

    return null;
  }

  private checkRuntimeRegression(result: IBenchmarkResult, baseline: IBaseline): IRegression | null {
    const threshold = this.thresholds.runtime;
    const regression = (result.executionTime - baseline.runtimeBaseline) / baseline.runtimeBaseline;

    if (regression > threshold) {
      return this.createRegression(
        'runtime',
        result.engineId,
        result.operation,
        result.executionTime,
        baseline.runtimeBaseline,
        threshold,
        `Runtime increased by ${Math.round(regression * 100)}%`
      );
    }

    return null;
  }

  private checkFailureRegression(result: IBenchmarkResult, _baseline: IBaseline): IRegression | null {
    const threshold = this.thresholds.failure;

    if (!result.success && result.failureRate > threshold) {
      return this.createRegression(
        'failure',
        result.engineId,
        result.operation,
        result.failureRate,
        0,
        threshold,
        `Failure rate ${Math.round(result.failureRate * 100)}% exceeds threshold`
      );
    }

    return null;
  }

  private createRegression(
    type: RegressionType,
    engineId: string,
    operation: BenchmarkOperation,
    currentValue: number,
    baselineValue: number,
    threshold: number,
    message: string
  ): IRegression {
    const severity = this.determineSeverity(type, currentValue, baselineValue, threshold);

    return {
      id: `reg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      type,
      engineId,
      operation,
      currentValue,
      baselineValue,
      threshold,
      severity,
      message,
      detectedAt: new Date(),
    };
  }

  private determineSeverity(
    type: RegressionType,
    currentValue: number,
    baselineValue: number,
    threshold: number
  ): SeverityLevel {
    const regression = type === 'memory' || type === 'runtime'
      ? (currentValue - baselineValue) / baselineValue
      : (baselineValue - currentValue) / baselineValue;

    if (regression > threshold * 2) return 'critical';
    if (regression > threshold * 1.5) return 'warning';
    return 'info';
  }

  getRegressionsBySeverity(regressions: IRegression[], severity: SeverityLevel): IRegression[] {
    return regressions.filter((r) => r.severity === severity);
  }

  getRegressionsByEngine(regressions: IRegression[], engineId: string): IRegression[] {
    return regressions.filter((r) => r.engineId === engineId);
  }

  getRegressionsByType(regressions: IRegression[], type: RegressionType): IRegression[] {
    return regressions.filter((r) => r.type === type);
  }

  getRegressionSummary(regressions: IRegression[]): {
    total: number;
    bySeverity: Map<SeverityLevel, number>;
    byType: Map<RegressionType, number>;
  } {
    const bySeverity = new Map<SeverityLevel, number>();
    const byType = new Map<RegressionType, number>();

    for (const regression of regressions) {
      bySeverity.set(regression.severity, (bySeverity.get(regression.severity) || 0) + 1);
      byType.set(regression.type, (byType.get(regression.type) || 0) + 1);
    }

    return {
      total: regressions.length,
      bySeverity,
      byType,
    };
  }
}

export const regressionAnalyzer = new RegressionAnalyzer();
