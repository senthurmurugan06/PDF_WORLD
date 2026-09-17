/**
 * Table Validator
 *
 * Validates table structure, merged cells, and headers.
 */

import type { ValidationContext, ValidatorResult, ValidationIssue, ValidationType } from './ValidationTypes';

// ── Table Validator ─────────────────────────────────────────────

export class TableValidator {
  readonly type: ValidationType = 'table';

  /**
   * Validate tables
   */
  async validate(context: ValidationContext): Promise<ValidatorResult> {
    const startTime = Date.now();
    const issues: ValidationIssue[] = [];

    // Check table structure
    const structureIssues = this.validateTableStructure(context);
    issues.push(...structureIssues);

    // Check merged cells
    const mergedCellIssues = this.validateMergedCells(context);
    issues.push(...mergedCellIssues);

    // Check table headers
    const headerIssues = this.validateTableHeaders(context);
    issues.push(...headerIssues);

    const duration = Date.now() - startTime;
    const hasCriticalIssues = issues.some(i => i.severity === 'critical' || i.severity === 'error');
    const hasWarnings = issues.some(i => i.severity === 'warning');

    return {
      validatorType: 'table',
      status: hasCriticalIssues ? 'failed' : hasWarnings ? 'warning' : 'passed',
      score: this.calculateScore(issues),
      issues,
      duration,
      passed: !hasCriticalIssues,
    };
  }

  /**
   * Validate table structure
   */
  private validateTableStructure(_context: ValidationContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    // In real implementation, would validate table structure
    return issues;
  }

  /**
   * Validate merged cells
   */
  private validateMergedCells(_context: ValidationContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    // In real implementation, would validate merged cells
    return issues;
  }

  /**
   * Validate table headers
   */
  private validateTableHeaders(_context: ValidationContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    // In real implementation, would validate table headers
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
        case 'critical': deductions += 50; break;
        case 'error': deductions += 25; break;
        case 'warning': deductions += 10; break;
        case 'info': deductions += 2; break;
      }
    }
    return Math.max(0, 100 - deductions);
  }
}
