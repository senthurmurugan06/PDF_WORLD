import { IBenchmarkResult, IBenchmarkScores, IHistoricalResult } from './BenchmarkTypes';

export class HistoricalAnalyzer {
  private historicalResults: IHistoricalResult[] = [];

  addResult(date: Date, results: IBenchmarkResult[], scores: IBenchmarkScores): void {
    this.historicalResults.push({ date, results, scores });
    this.historicalResults.sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  getResultsByDateRange(start: Date, end: Date): IHistoricalResult[] {
    return this.historicalResults.filter(
      (r) => r.date >= start && r.date <= end
    );
  }

  getResultsByDays(days: number): IHistoricalResult[] {
    const end = new Date();
    const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
    return this.getResultsByDateRange(start, end);
  }

  getLatestResult(): IHistoricalResult | undefined {
    return this.historicalResults[this.historicalResults.length - 1];
  }

  getTrend(metric: 'overall' | 'quality' | 'similarity' | 'performance', days: number): {
    values: number[];
    dates: Date[];
    trend: 'increasing' | 'decreasing' | 'stable';
    changeRate: number;
  } {
    const results = this.getResultsByDays(days);
    const values = results.map((r) => r.scores[metric]);
    const dates = results.map((r) => r.date);

    if (values.length < 2) {
      return { values, dates, trend: 'stable', changeRate: 0 };
    }

    const firstValue = values[0];
    const lastValue = values[values.length - 1];
    const changeRate = firstValue === 0 ? 0 : (lastValue - firstValue) / firstValue;

    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
    if (changeRate > 0.05) trend = 'increasing';
    else if (changeRate < -0.05) trend = 'decreasing';

    return { values, dates, trend, changeRate };
  }

  getAverageScores(days: number): IBenchmarkScores {
    const results = this.getResultsByDays(days);
    if (results.length === 0) {
      return { overall: 0, performance: 0, quality: 0, similarity: 0, reliability: 0, efficiency: 0 };
    }

    const avgOverall = results.reduce((sum, r) => sum + r.scores.overall, 0) / results.length;
    const avgPerformance = results.reduce((sum, r) => sum + r.scores.performance, 0) / results.length;
    const avgQuality = results.reduce((sum, r) => sum + r.scores.quality, 0) / results.length;
    const avgSimilarity = results.reduce((sum, r) => sum + r.scores.similarity, 0) / results.length;
    const avgReliability = results.reduce((sum, r) => sum + r.scores.reliability, 0) / results.length;
    const avgEfficiency = results.reduce((sum, r) => sum + r.scores.efficiency, 0) / results.length;

    return {
      overall: Math.round(avgOverall * 100) / 100,
      performance: Math.round(avgPerformance * 100) / 100,
      quality: Math.round(avgQuality * 100) / 100,
      similarity: Math.round(avgSimilarity * 100) / 100,
      reliability: Math.round(avgReliability * 100) / 100,
      efficiency: Math.round(avgEfficiency * 100) / 100,
    };
  }

  getBestScores(): IBenchmarkScores | undefined {
    if (this.historicalResults.length === 0) return undefined;

    let best = this.historicalResults[0].scores;
    for (const result of this.historicalResults) {
      if (result.scores.overall > best.overall) {
        best = result.scores;
      }
    }

    return best;
  }

  getWorstScores(): IBenchmarkScores | undefined {
    if (this.historicalResults.length === 0) return undefined;

    let worst = this.historicalResults[0].scores;
    for (const result of this.historicalResults) {
      if (result.scores.overall < worst.overall) {
        worst = result.scores;
      }
    }

    return worst;
  }

  getResultCount(): number {
    return this.historicalResults.length;
  }

  clear(): void {
    this.historicalResults = [];
  }
}

export const historicalAnalyzer = new HistoricalAnalyzer();
