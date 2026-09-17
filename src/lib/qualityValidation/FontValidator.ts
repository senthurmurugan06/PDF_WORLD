/**
 * Font Validator
 *
 * Validates font embedding, substitution, and text searchability.
 */

import type { ValidationContext, ValidatorResult, ValidationIssue, ValidationType } from './ValidationTypes';

// ── Font Validator ──────────────────────────────────────────────

export class FontValidator {
  readonly type: ValidationType = 'font';

  constructor(_config?: { requireEmbeddedFonts?: boolean; allowedFontSubstitutions?: ReadonlyArray<string> }) {
  }

  /**
   * Validate fonts
   */
  async validate(context: ValidationContext): Promise<ValidatorResult> {
    const startTime = Date.now();
    const issues: ValidationIssue[] = [];

    // Check font embedding
    const embeddingIssues = this.validateFontEmbedding(context);
    issues.push(...embeddingIssues);

    // Check font substitution
    const substitutionIssues = this.validateFontSubstitution(context);
    issues.push(...substitutionIssues);

    // Check text searchability
    const searchabilityIssues = this.validateTextSearchability(context);
    issues.push(...searchabilityIssues);

    const duration = Date.now() - startTime;
    const hasCriticalIssues = issues.some(i => i.severity === 'critical' || i.severity === 'error');
    const hasWarnings = issues.some(i => i.severity === 'warning');

    return {
      validatorType: 'font',
      status: hasCriticalIssues ? 'failed' : hasWarnings ? 'warning' : 'passed',
      score: this.calculateScore(issues),
      issues,
      duration,
      passed: !hasCriticalIssues,
    };
  }

  /**
   * Validate font embedding
   */
  private validateFontEmbedding(_context: ValidationContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    // In real implementation, would check if fonts are embedded
    // For now, return empty (simulating passed validation)

    return issues;
  }

  /**
   * Validate font substitution
   */
  private validateFontSubstitution(_context: ValidationContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    // In real implementation, would check for font substitutions
    // For now, return empty (simulating passed validation)

    return issues;
  }

  /**
   * Validate text searchability
   */
  private validateTextSearchability(_context: ValidationContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    // In real implementation, would check if text is searchable
    // For now, return empty (simulating passed validation)

    return issues;
  }

  /**
   * Calculate score based on issues
   */
  private calculateScore(issues: ValidationIssue[]): number {
    if (issues.length === 0) return 100;

    let deductions = 0;
    for (const issue of issues) {
      switch (issue.severity) {
        case 'critical':
          deductions += 50;
          break;
        case 'error':
          deductions += 25;
          break;
        case 'warning':
          deductions += 10;
          break;
        case 'info':
          deductions += 2;
          break;
      }
    }

    return Math.max(0, 100 - deductions);
  }
}
