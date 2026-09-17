/**
 * Similarity Scorer
 *
 * Calculates similarity scores and quality grades.
 */

import type {
  ComparatorResult,
  SimilarityWeights,
  QualityGrade,
} from './SimilarityTypes';
import { getQualityGrade } from './SimilarityTypes';

// ── Similarity Scorer ───────────────────────────────────────────

export class SimilarityScorer {
  private weights: SimilarityWeights;

  constructor(weights?: Partial<SimilarityWeights>) {
    this.weights = {
      layout: weights?.layout ?? 0.2,
      text: weights?.text ?? 0.15,
      font: weights?.font ?? 0.15,
      table: weights?.table ?? 0.1,
      image: weights?.image ?? 0.1,
      chart: weights?.chart ?? 0.05,
      metadata: weights?.metadata ?? 0.1,
      ocr: weights?.ocr ?? 0.05,
      accessibility: weights?.accessibility ?? 0.05,
      security: weights?.security ?? 0.05,
    };
  }

  /**
   * Calculate overall similarity
   */
  calculateOverallSimilarity(comparatorResults: ReadonlyArray<ComparatorResult>): number {
    if (comparatorResults.length === 0) return 0;

    let weightedSum = 0;
    let totalWeight = 0;

    for (const result of comparatorResults) {
      const weight = this.getWeight(result.comparatorType);
      weightedSum += result.similarity * weight;
      totalWeight += weight;
    }

    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  }

  /**
   * Calculate similarity by type
   */
  calculateSimilarityByType(comparatorResults: ReadonlyArray<ComparatorResult>): Record<string, number> {
    const similarities: Record<string, number> = {};

    for (const result of comparatorResults) {
      similarities[result.comparatorType] = result.similarity;
    }

    return similarities;
  }

  /**
   * Get weight for comparator type
   */
  private getWeight(type: string): number {
    const weightMap: Record<string, number> = {
      layout: this.weights.layout,
      text: this.weights.text,
      font: this.weights.font,
      table: this.weights.table,
      image: this.weights.image,
      chart: this.weights.chart,
      metadata: this.weights.metadata,
      ocr: this.weights.ocr,
      accessibility: this.weights.accessibility,
      security: this.weights.security,
    };
    return weightMap[type] ?? 0.1;
  }

  /**
   * Get quality grade
   */
  getQualityGrade(similarity: number): QualityGrade {
    return getQualityGrade(similarity);
  }

  /**
   * Determine if should retry
   */
  shouldRetry(similarity: number, threshold: number): boolean {
    return similarity < threshold && similarity > 0;
  }

  /**
   * Get recommended engine
   */
  getRecommendedEngine(similarity: number, threshold: number): string | null {
    if (similarity < threshold) {
      return 'local_libreoffice'; // Default fallback engine
    }
    return null;
  }

  /**
   * Get weights
   */
  getWeights(): SimilarityWeights {
    return { ...this.weights };
  }
}
