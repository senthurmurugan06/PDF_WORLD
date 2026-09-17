import { IBenchmarkResult, IBenchmarkScores, IBenchmarkDataset } from './BenchmarkTypes';

export class BenchmarkScorer {
  private weights = {
    performance: 0.25,
    quality: 0.25,
    similarity: 0.25,
    reliability: 0.15,
    efficiency: 0.1,
  };

  setWeights(weights: Partial<typeof this.weights>): void {
    this.weights = { ...this.weights, ...weights };
  }

  calculateScores(results: IBenchmarkResult[], datasets: IBenchmarkDataset[]): IBenchmarkScores {
    const performance = this.calculatePerformanceScore(results, datasets);
    const quality = this.calculateQualityScore(results);
    const similarity = this.calculateSimilarityScore(results);
    const reliability = this.calculateReliabilityScore(results);
    const efficiency = this.calculateEfficiencyScore(results, datasets);

    const overall =
      performance * this.weights.performance +
      quality * this.weights.quality +
      similarity * this.weights.similarity +
      reliability * this.weights.reliability +
      efficiency * this.weights.efficiency;

    return {
      overall: Math.round(overall * 100) / 100,
      performance: Math.round(performance * 100) / 100,
      quality: Math.round(quality * 100) / 100,
      similarity: Math.round(similarity * 100) / 100,
      reliability: Math.round(reliability * 100) / 100,
      efficiency: Math.round(efficiency * 100) / 100,
    };
  }

  private calculatePerformanceScore(results: IBenchmarkResult[], datasets: IBenchmarkDataset[]): number {
    if (results.length === 0) return 0;

    let totalScore = 0;
    for (const result of results) {
      const dataset = datasets.find((d) => d.id === result.datasetId);
      const expectedRuntime = dataset?.expectedRuntime || 10000;

      const runtimeRatio = result.executionTime / expectedRuntime;
      const score = Math.max(0, 1 - (runtimeRatio - 1) * 0.5);
      totalScore += score;
    }

    return totalScore / results.length;
  }

  private calculateQualityScore(results: IBenchmarkResult[]): number {
    if (results.length === 0) return 0;

    const qualityScores = results.map((r) => r.qualityScore);
    return qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length;
  }

  private calculateSimilarityScore(results: IBenchmarkResult[]): number {
    if (results.length === 0) return 0;

    const similarityScores = results.map((r) => r.similarityScore);
    return similarityScores.reduce((a, b) => a + b, 0) / similarityScores.length;
  }

  private calculateReliabilityScore(results: IBenchmarkResult[]): number {
    if (results.length === 0) return 0;

    const successCount = results.filter((r) => r.success).length;
    const successRate = successCount / results.length;

    const retryPenalty = results.reduce((sum, r) => sum + r.retryCount, 0) / results.length * 0.1;

    return Math.max(0, successRate - retryPenalty);
  }

  private calculateEfficiencyScore(results: IBenchmarkResult[], datasets: IBenchmarkDataset[]): number {
    if (results.length === 0) return 0;

    let totalScore = 0;
    for (const result of results) {
      const dataset = datasets.find((d) => d.id === result.datasetId);
      const expectedMemory = dataset?.expectedMemory || 100 * 1024 * 1024;

      const memoryRatio = result.memoryUsage / expectedMemory;
      const memoryScore = Math.max(0, 1 - (memoryRatio - 1) * 0.3);

      const cpuScore = Math.max(0, 1 - (result.cpuUsage - 0.5) * 0.5);

      totalScore += (memoryScore + cpuScore) / 2;
    }

    return totalScore / results.length;
  }

  calculateEngineScores(
    results: IBenchmarkResult[],
    datasets: IBenchmarkDataset[]
  ): Map<string, IBenchmarkScores> {
    const engineResults = new Map<string, IBenchmarkResult[]>();

    for (const result of results) {
      const engineResultsArray = engineResults.get(result.engineId) || [];
      engineResultsArray.push(result);
      engineResults.set(result.engineId, engineResultsArray);
    }

    const scores = new Map<string, IBenchmarkScores>();
    for (const [engineId, engineResultsArray] of engineResults) {
      scores.set(engineId, this.calculateScores(engineResultsArray, datasets));
    }

    return scores;
  }

  calculateOperationScores(
    results: IBenchmarkResult[],
    datasets: IBenchmarkDataset[]
  ): Map<string, IBenchmarkScores> {
    const operationResults = new Map<string, IBenchmarkResult[]>();

    for (const result of results) {
      const dataset = datasets.find((d) => d.id === result.datasetId);
      if (dataset) {
        const operationResultsArray = operationResults.get(dataset.operation) || [];
        operationResultsArray.push(result);
        operationResults.set(dataset.operation, operationResultsArray);
      }
    }

    const scores = new Map<string, IBenchmarkScores>();
    for (const [operation, operationResultsArray] of operationResults) {
      scores.set(operation, this.calculateScores(operationResultsArray, datasets));
    }

    return scores;
  }
}

export const benchmarkScorer = new BenchmarkScorer();
