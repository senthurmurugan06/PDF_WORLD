/**
 * Trend Analyzer
 *
 * Analyzes trends in similarity scores over time.
 */

import type {
  ComparisonResult,
  TrendData,
  EnginePerformanceTrend,
  OperationPerformanceTrend,
  HistoricalTrend,
  SimilarityDistribution,
  FailurePattern,
} from './SimilarityTypes';
import { getQualityGrade } from './SimilarityTypes';

// ── Trend Analyzer ──────────────────────────────────────────────

export class TrendAnalyzer {
  private comparisonHistory: ComparisonResult[] = [];

  /**
   * Record comparison result
   */
  recordComparison(result: ComparisonResult): void {
    this.comparisonHistory.push(result);

    // Keep only last 10000 results
    if (this.comparisonHistory.length > 10000) {
      this.comparisonHistory.shift();
    }
  }

  /**
   * Get trend data
   */
  getTrendData(): TrendData {
    const results = this.comparisonHistory;

    return {
      averageSimilarity: this.calculateAverageSimilarity(results),
      enginePerformance: this.calculateEnginePerformance(results),
      operationPerformance: this.calculateOperationPerformance(results),
      historicalTrends: this.calculateHistoricalTrends(results),
      similarityDistribution: this.calculateSimilarityDistribution(results),
      failurePatterns: this.calculateFailurePatterns(results),
    };
  }

  /**
   * Calculate average similarity
   */
  private calculateAverageSimilarity(results: ReadonlyArray<ComparisonResult>): number {
    if (results.length === 0) return 0;
    const sum = results.reduce((acc, r) => acc + r.overallSimilarity, 0);
    return sum / results.length;
  }

  /**
   * Calculate engine performance
   */
  private calculateEnginePerformance(results: ReadonlyArray<ComparisonResult>): ReadonlyArray<EnginePerformanceTrend> {
    const engineMap = new Map<string, { total: number; sum: number; passed: number }>();

    for (const result of results) {
      const engine = result.recommendedEngine ?? 'unknown';
      const current = engineMap.get(engine) ?? { total: 0, sum: 0, passed: 0 };
      current.total++;
      current.sum += result.overallSimilarity;
      if (result.status === 'passed') current.passed++;
      engineMap.set(engine, current);
    }

    return Array.from(engineMap.entries()).map(([engine, data]) => ({
      engine,
      averageSimilarity: data.sum / data.total,
      totalComparisons: data.total,
      successRate: (data.passed / data.total) * 100,
      trend: this.calculateTrend(engine),
    }));
  }

  /**
   * Calculate operation performance
   */
  private calculateOperationPerformance(_results: ReadonlyArray<ComparisonResult>): ReadonlyArray<OperationPerformanceTrend> {
    // In real implementation, would track operation-specific trends
    return [];
  }

  /**
   * Calculate historical trends
   */
  private calculateHistoricalTrends(results: ReadonlyArray<ComparisonResult>): ReadonlyArray<HistoricalTrend> {
    const trends: HistoricalTrend[] = [];
    const now = new Date();

    // Group by day for last 30 days
    for (let i = 0; i < 30; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dayStart = new Date(date.setHours(0, 0, 0, 0));
      const dayEnd = new Date(date.setHours(23, 59, 59, 999));

      const dayResults = results.filter(r => {
        const rDate = r.timestamp;
        return rDate >= dayStart && rDate <= dayEnd;
      });

      if (dayResults.length > 0) {
        const avgSimilarity = dayResults.reduce((acc, r) => acc + r.overallSimilarity, 0) / dayResults.length;
        trends.push({
          date: dayStart,
          averageSimilarity: avgSimilarity,
          comparisonCount: dayResults.length,
        });
      }
    }

    return trends.reverse();
  }

  /**
   * Calculate similarity distribution
   */
  private calculateSimilarityDistribution(results: ReadonlyArray<ComparisonResult>): SimilarityDistribution {
    const dist = { aPlus: 0, a: 0, b: 0, c: 0, d: 0, failed: 0 };

    for (const result of results) {
      const grade = getQualityGrade(result.overallSimilarity);
      switch (grade) {
        case 'A+': dist.aPlus++; break;
        case 'A': dist.a++; break;
        case 'B': dist.b++; break;
        case 'C': dist.c++; break;
        case 'D': dist.d++; break;
        case 'FAILED': dist.failed++; break;
      }
    }

    return dist;
  }

  /**
   * Calculate failure patterns
   */
  private calculateFailurePatterns(results: ReadonlyArray<ComparisonResult>): ReadonlyArray<FailurePattern> {
    const patterns = new Map<string, { count: number; engines: Set<string>; operations: Set<string> }>();

    for (const result of results) {
      if (result.status === 'failed') {
        for (const diff of result.differences) {
          const current = patterns.get(diff.type) ?? { count: 0, engines: new Set(), operations: new Set() };
          current.count++;
          if (result.recommendedEngine) current.engines.add(result.recommendedEngine);
          patterns.set(diff.type, current);
        }
      }
    }

    const totalFailed = results.filter(r => r.status === 'failed').length;

    return Array.from(patterns.entries())
      .map(([pattern, data]) => ({
        pattern,
        count: data.count,
        percentage: totalFailed > 0 ? (data.count / totalFailed) * 100 : 0,
        engines: Array.from(data.engines),
        operations: Array.from(data.operations),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  /**
   * Calculate trend for engine
   */
  private calculateTrend(engine: string): 'improving' | 'stable' | 'declining' {
    const engineResults = this.comparisonHistory
      .filter(r => r.recommendedEngine === engine)
      .slice(-10);

    if (engineResults.length < 2) return 'stable';

    const firstHalf = engineResults.slice(0, Math.floor(engineResults.length / 2));
    const secondHalf = engineResults.slice(Math.floor(engineResults.length / 2));

    const firstAvg = firstHalf.reduce((acc, r) => acc + r.overallSimilarity, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((acc, r) => acc + r.overallSimilarity, 0) / secondHalf.length;

    const diff = secondAvg - firstAvg;
    if (diff > 2) return 'improving';
    if (diff < -2) return 'declining';
    return 'stable';
  }

  /**
   * Get comparison history
   */
  getComparisonHistory(limit: number = 100): readonly ComparisonResult[] {
    return this.comparisonHistory.slice(-limit);
  }

  /**
   * Reset history
   */
  resetHistory(): void {
    this.comparisonHistory = [];
  }
}
