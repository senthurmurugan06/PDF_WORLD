import {
  BenchmarkOperation,
  IBenchmarkRun,
  IBenchmarkReport,
  IBenchmarkSummary,
  IBenchmarkScores,
  IRegression,
  IEngineRanking,
  IHistoricalResult,
} from './BenchmarkTypes';

export class BenchmarkReporter {
  generateReport(
    run: IBenchmarkRun,
    scores: Map<string, IBenchmarkScores>,
    regressions: IRegression[],
    rankings: IEngineRanking[]
  ): IBenchmarkReport {
    const summary = this.generateSummary(run);
    const operationScores = this.calculateOperationScores(run) as Map<BenchmarkOperation, IBenchmarkScores>;

    return {
      runId: run.id,
      timestamp: new Date(),
      engineScores: scores,
      operationScores,
      regressions,
      rankings,
      summary,
    };
  }

  generateSummary(run: IBenchmarkRun): IBenchmarkSummary {
    const totalBenchmarks = run.datasetIds.length * run.engineIds.length;
    const completedBenchmarks = run.results.filter((r) => r.success).length;
    const failedBenchmarks = run.results.filter((r) => !r.success).length;

    const avgExecutionTime =
      run.results.length > 0
        ? run.results.reduce((sum, r) => sum + r.executionTime, 0) / run.results.length
        : 0;

    const avgQualityScore =
      run.results.length > 0
        ? run.results.reduce((sum, r) => sum + r.qualityScore, 0) / run.results.length
        : 0;

    const avgSimilarityScore =
      run.results.length > 0
        ? run.results.reduce((sum, r) => sum + r.similarityScore, 0) / run.results.length
        : 0;

    const overallScore =
      run.results.length > 0
        ? run.results.reduce((sum, r) => sum + (r.qualityScore + r.similarityScore) / 2, 0) /
          run.results.length
        : 0;

    return {
      totalBenchmarks,
      completedBenchmarks,
      failedBenchmarks,
      averageExecutionTime: Math.round(avgExecutionTime),
      averageQualityScore: Math.round(avgQualityScore * 100) / 100,
      averageSimilarityScore: Math.round(avgSimilarityScore * 100) / 100,
      overallScore: Math.round(overallScore * 100) / 100,
    };
  }

  generateComparisonReport(
    _runs: IBenchmarkRun[],
    scores: Map<string, IBenchmarkScores>
  ): string {
    const lines: string[] = [];
    lines.push('Engine Comparison Report');
    lines.push('========================');
    lines.push('');

    const rankings = Array.from(scores.entries())
      .sort((a, b) => b[1].overall - a[1].overall)
      .map(([engineId, score], index) => ({
        rank: index + 1,
        engineId,
        score,
      }));

    lines.push('Rankings:');
    for (const ranking of rankings) {
      lines.push(
        `  ${ranking.rank}. ${ranking.engineId} - Overall: ${ranking.score.overall.toFixed(2)}`
      );
    }

    lines.push('');
    lines.push('Detailed Scores:');
    for (const [engineId, score] of scores) {
      lines.push(`  ${engineId}:`);
      lines.push(`    Performance: ${score.performance.toFixed(2)}`);
      lines.push(`    Quality: ${score.quality.toFixed(2)}`);
      lines.push(`    Similarity: ${score.similarity.toFixed(2)}`);
      lines.push(`    Reliability: ${score.reliability.toFixed(2)}`);
      lines.push(`    Efficiency: ${score.efficiency.toFixed(2)}`);
    }

    return lines.join('\n');
  }

  generateRegressionReport(regressions: IRegression[]): string {
    const lines: string[] = [];
    lines.push('Regression Report');
    lines.push('=================');
    lines.push('');

    if (regressions.length === 0) {
      lines.push('No regressions detected.');
      return lines.join('\n');
    }

    const bySeverity = new Map<string, IRegression[]>();
    for (const regression of regressions) {
      const list = bySeverity.get(regression.severity) || [];
      list.push(regression);
      bySeverity.set(regression.severity, list);
    }

    for (const [severity, regs] of bySeverity) {
      lines.push(`${severity.toUpperCase()} (${regs.length}):`);
      for (const reg of regs) {
        lines.push(`  - ${reg.engineId}: ${reg.message}`);
      }
      lines.push('');
    }

    return lines.join('\n');
  }

  generateHistoricalReport(historicalResults: IHistoricalResult[]): string {
    const lines: string[] = [];
    lines.push('Historical Report');
    lines.push('=================');
    lines.push('');

    for (const result of historicalResults) {
      lines.push(`Date: ${result.date.toISOString().split('T')[0]}`);
      lines.push(`  Overall Score: ${result.scores.overall.toFixed(2)}`);
      lines.push(`  Quality Score: ${result.scores.quality.toFixed(2)}`);
      lines.push(`  Similarity Score: ${result.scores.similarity.toFixed(2)}`);
      lines.push('');
    }

    return lines.join('\n');
  }

  generateSummaryReport(report: IBenchmarkReport): string {
    const lines: string[] = [];
    lines.push('Benchmark Summary Report');
    lines.push('========================');
    lines.push('');
    lines.push(`Run ID: ${report.runId}`);
    lines.push(`Timestamp: ${report.timestamp.toISOString()}`);
    lines.push('');
    lines.push('Summary:');
    lines.push(`  Total Benchmarks: ${report.summary.totalBenchmarks}`);
    lines.push(`  Completed: ${report.summary.completedBenchmarks}`);
    lines.push(`  Failed: ${report.summary.failedBenchmarks}`);
    lines.push(`  Average Execution Time: ${report.summary.averageExecutionTime}ms`);
    lines.push(`  Average Quality Score: ${report.summary.averageQualityScore}`);
    lines.push(`  Average Similarity Score: ${report.summary.averageSimilarityScore}`);
    lines.push(`  Overall Score: ${report.summary.overallScore}`);
    lines.push('');
    lines.push('Rankings:');
    for (const ranking of report.rankings) {
      lines.push(
        `  ${ranking.rank}. ${ranking.engineId} - Overall: ${ranking.overallScore.toFixed(2)}`
      );
    }

    if (report.regressions.length > 0) {
      lines.push('');
      lines.push('Regressions:');
      for (const regression of report.regressions) {
        lines.push(`  - ${regression.severity}: ${regression.message}`);
      }
    }

    return lines.join('\n');
  }

  private calculateOperationScores(run: IBenchmarkRun): Map<import('./BenchmarkTypes').BenchmarkOperation, IBenchmarkScores> {
    const operationResults = new Map<import('./BenchmarkTypes').BenchmarkOperation, typeof run.results>();

    for (const result of run.results) {
      const operation = result.operation;
      const list = operationResults.get(operation) || [];
      list.push(result);
      operationResults.set(operation, list);
    }

    const operationScores = new Map<import('./BenchmarkTypes').BenchmarkOperation, IBenchmarkScores>();
    for (const [operation, results] of operationResults) {
      const avgQuality = results.reduce((sum, r) => sum + r.qualityScore, 0) / results.length;
      const avgSimilarity = results.reduce((sum, r) => sum + r.similarityScore, 0) / results.length;
      const avgRuntime = results.reduce((sum, r) => sum + r.executionTime, 0) / results.length;
      const successRate = results.filter((r) => r.success).length / results.length;

      operationScores.set(operation as import('./BenchmarkTypes').BenchmarkOperation, {
        overall: (avgQuality + avgSimilarity) / 2,
        performance: Math.max(0, 1 - avgRuntime / 30000),
        quality: avgQuality,
        similarity: avgSimilarity,
        reliability: successRate,
        efficiency: (avgQuality + avgSimilarity) / 2,
      });
    }

    return operationScores;
  }
}

export const benchmarkReporter = new BenchmarkReporter();
