/**
 * Validation Scorer
 *
 * Calculates quality scores and grades based on validation results.
 */

import type {
  ValidatorResult,
  ScoringWeights,
  QualityGrade,
  ValidationType,
} from './ValidationTypes';
import { getQualityGrade } from './ValidationTypes';

// ── Validation Scorer ───────────────────────────────────────────

export class ValidationScorer {
  private weights: ScoringWeights;

  constructor(weights?: Partial<ScoringWeights>) {
    this.weights = {
      layout: weights?.layout ?? 0.2,
      text: weights?.text ?? 0.15,
      font: weights?.font ?? 0.15,
      table: weights?.table ?? 0.1,
      image: weights?.image ?? 0.1,
      metadata: weights?.metadata ?? 0.1,
      ocr: weights?.ocr ?? 0.1,
      security: weights?.security ?? 0.05,
      compliance: weights?.compliance ?? 0.05,
    };
  }

  /**
   * Calculate overall score
   */
  calculateOverallScore(validatorResults: ReadonlyArray<ValidatorResult>): number {
    if (validatorResults.length === 0) return 0;

    let weightedSum = 0;
    let totalWeight = 0;

    for (const result of validatorResults) {
      const weight = this.getWeight(result.validatorType);
      weightedSum += result.score * weight;
      totalWeight += weight;
    }

    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  }

  /**
   * Calculate score by type
   */
  calculateScoreByType(validatorResults: ReadonlyArray<ValidatorResult>): Record<string, number> {
    const scores: Record<string, number> = {};

    for (const result of validatorResults) {
      scores[result.validatorType] = result.score;
    }

    return scores;
  }

  /**
   * Get weight for validation type
   */
  private getWeight(type: ValidationType): number {
    const weightMap: Record<string, number> = {
      layout: this.weights.layout,
      font: this.weights.font,
      table: this.weights.table,
      image: this.weights.image,
      metadata: this.weights.metadata,
      ocr: this.weights.ocr,
      security: this.weights.security,
      pdfa: this.weights.compliance,
      integrity: 0.1,
    };
    return weightMap[type] ?? 0.1;
  }

  /**
   * Get quality grade
   */
  getQualityGrade(score: number): QualityGrade {
    return getQualityGrade(score);
  }

  /**
   * Determine if should retry
   */
  shouldRetry(score: number, threshold: number): boolean {
    return score < threshold && score > 0;
  }

  /**
   * Get recommended engine
   */
  getRecommendedEngine(score: number, threshold: number): string | null {
    if (score < threshold) {
      return 'local_libreoffice'; // Default fallback engine
    }
    return null;
  }

  /**
   * Get weights
   */
  getWeights(): ScoringWeights {
    return { ...this.weights };
  }
}
