/**
 * Validation Metrics
 *
 * Tracks validation metrics including scores, pass rates, and timing.
 */

import type { ValidationMetrics as ValidationMetricsType, ValidationResult } from './ValidationTypes';

// ── Validation Metrics Manager ──────────────────────────────────

export class ValidationMetricsManager {
  private metricsHistory: ValidationMetricsType[] = [];
  private validationResults: ValidationResult[] = [];
  private failureReasons: Map<string, number> = new Map();

  /**
   * Record validation result
   */
  recordValidation(result: ValidationResult): void {
    this.validationResults.push(result);

    // Track failure reasons
    if (result.status === 'failed') {
      for (const error of result.errors) {
        const count = this.failureReasons.get(error.code) ?? 0;
        this.failureReasons.set(error.code, count + 1);
      }
    }

    // Keep only last 1000 results
    if (this.validationResults.length > 1000) {
      this.validationResults.shift();
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): ValidationMetricsType {
    const results = this.validationResults;
    const totalValidations = results.length;
    const passedValidations = results.filter(r => r.status === 'passed').length;
    const warningValidations = results.filter(r => r.status === 'warning').length;
    const failedValidations = results.filter(r => r.status === 'failed').length;
    const errorValidations = results.filter(r => r.status === 'error').length;

    const averageScore = totalValidations > 0
      ? results.reduce((sum, r) => sum + r.overallScore, 0) / totalValidations
      : 0;

    const averageValidationTime = totalValidations > 0
      ? results.reduce((sum, r) => sum + r.validationDuration, 0) / totalValidations
      : 0;

    const passRate = totalValidations > 0 ? (passedValidations / totalValidations) * 100 : 0;
    const failureRate = totalValidations > 0 ? (failedValidations / totalValidations) * 100 : 0;

    const commonFailureReasons = Array.from(this.failureReasons.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const averageLayoutScore = this.calculateAverageScoreByType('layout');
    const averageFontScore = this.calculateAverageScoreByType('font');
    const averageOcrScore = this.calculateAverageScoreByType('ocr');

    const metrics: ValidationMetricsType = {
      timestamp: new Date(),
      totalValidations,
      passedValidations,
      warningValidations,
      failedValidations,
      errorValidations,
      averageScore,
      averageValidationTime,
      passRate,
      failureRate,
      commonFailureReasons,
      averageLayoutScore,
      averageFontScore,
      averageOcrScore,
    };

    this.metricsHistory.push(metrics);
    if (this.metricsHistory.length > 1000) {
      this.metricsHistory.shift();
    }

    return metrics;
  }

  /**
   * Calculate average score by type
   */
  private calculateAverageScoreByType(type: string): number {
    const scores = this.validationResults
      .flatMap(r => r.validatorResults)
      .filter(vr => vr.validatorType === type)
      .map(vr => vr.score);

    return scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit: number = 100): readonly ValidationMetricsType[] {
    return this.metricsHistory.slice(-limit);
  }

  /**
   * Get validation history
   */
  getValidationHistory(limit: number = 100): readonly ValidationResult[] {
    return this.validationResults.slice(-limit);
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.validationResults = [];
    this.failureReasons.clear();
  }

  /**
   * Format metrics
   */
  formatMetrics(metrics: ValidationMetricsType): string {
    return [
      `Validation Metrics (${metrics.timestamp.toISOString()})`,
      `Total Validations: ${metrics.totalValidations}`,
      `Passed: ${metrics.passedValidations}`,
      `Warnings: ${metrics.warningValidations}`,
      `Failed: ${metrics.failedValidations}`,
      `Errors: ${metrics.errorValidations}`,
      `Average Score: ${metrics.averageScore.toFixed(1)}%`,
      `Average Validation Time: ${(metrics.averageValidationTime / 1000).toFixed(2)}s`,
      `Pass Rate: ${metrics.passRate.toFixed(1)}%`,
      `Failure Rate: ${metrics.failureRate.toFixed(1)}%`,
    ].join('\n');
  }
}
