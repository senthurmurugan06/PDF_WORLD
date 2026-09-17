import { IBenchmarkResult, IEngineRanking, IBenchmarkScores, IBenchmarkDataset } from './BenchmarkTypes';
import { BenchmarkScorer } from './BenchmarkScorer';

export class EngineComparator {
  private scorer: BenchmarkScorer;

  constructor(scorer: BenchmarkScorer) {
    this.scorer = scorer;
  }

  compareEngines(
    results: IBenchmarkResult[],
    datasets: IBenchmarkDataset[]
  ): IEngineRanking[] {
    const engineScores = this.scorer.calculateEngineScores(results, datasets);

    const rankings: IEngineRanking[] = [];
    let rank = 1;

    const sortedEngines = Array.from(engineScores.entries()).sort(
      (a, b) => b[1].overall - a[1].overall
    );

    for (const [engineId, scores] of sortedEngines) {
      rankings.push({
        engineId,
        rank,
        overallScore: scores.overall,
        performanceScore: scores.performance,
        qualityScore: scores.quality,
        similarityScore: scores.similarity,
        reliabilityScore: scores.reliability,
      });
      rank++;
    }

    return rankings;
  }

  getTopEngines(
    results: IBenchmarkResult[],
    datasets: IBenchmarkDataset[],
    limit: number
  ): IEngineRanking[] {
    const rankings = this.compareEngines(results, datasets);
    return rankings.slice(0, limit);
  }

  getEngineComparison(
    results: IBenchmarkResult[],
    datasets: IBenchmarkDataset[],
    engineIds: string[]
  ): {
    rankings: IEngineRanking[];
    scores: Map<string, IBenchmarkScores>;
    winner: string;
  } {
    const filteredResults = results.filter((r) => engineIds.includes(r.engineId));
    const rankings = this.compareEngines(filteredResults, datasets);
    const scores = this.scorer.calculateEngineScores(filteredResults, datasets);

    const winner = rankings.length > 0 ? rankings[0].engineId : '';

    return { rankings, scores, winner };
  }

  getEngineStrengths(
    results: IBenchmarkResult[],
    _datasets: IBenchmarkDataset[],
    engineId: string
  ): string[] {
    const strengths: string[] = [];
    const engineResults = results.filter((r) => r.engineId === engineId);

    if (engineResults.length === 0) return strengths;

    const avgQuality = engineResults.reduce((sum, r) => sum + r.qualityScore, 0) / engineResults.length;
    const avgSimilarity = engineResults.reduce((sum, r) => sum + r.similarityScore, 0) / engineResults.length;
    const avgRuntime = engineResults.reduce((sum, r) => sum + r.executionTime, 0) / engineResults.length;
    const successRate = engineResults.filter((r) => r.success).length / engineResults.length;

    if (avgQuality > 0.9) strengths.push('High quality output');
    if (avgSimilarity > 0.9) strengths.push('Excellent similarity preservation');
    if (avgRuntime < 5000) strengths.push('Fast execution');
    if (successRate > 0.98) strengths.push('High reliability');
    if (engineResults.every((r) => r.retryCount === 0)) strengths.push('No retries needed');

    return strengths;
  }

  getEngineWeaknesses(
    results: IBenchmarkResult[],
    _datasets: IBenchmarkDataset[],
    engineId: string
  ): string[] {
    const weaknesses: string[] = [];
    const engineResults = results.filter((r) => r.engineId === engineId);

    if (engineResults.length === 0) return weaknesses;

    const avgQuality = engineResults.reduce((sum, r) => sum + r.qualityScore, 0) / engineResults.length;
    const avgSimilarity = engineResults.reduce((sum, r) => sum + r.similarityScore, 0) / engineResults.length;
    const avgRuntime = engineResults.reduce((sum, r) => sum + r.executionTime, 0) / engineResults.length;
    const successRate = engineResults.filter((r) => r.success).length / engineResults.length;
    const totalRetries = engineResults.reduce((sum, r) => sum + r.retryCount, 0);

    if (avgQuality < 0.8) weaknesses.push('Low quality output');
    if (avgSimilarity < 0.8) weaknesses.push('Poor similarity preservation');
    if (avgRuntime > 15000) weaknesses.push('Slow execution');
    if (successRate < 0.95) weaknesses.push('Low reliability');
    if (totalRetries > engineResults.length * 0.1) weaknesses.push('Frequent retries');

    return weaknesses;
  }
}

export function createEngineComparator(scorer: BenchmarkScorer): EngineComparator {
  return new EngineComparator(scorer);
}
