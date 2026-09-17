/**
 * Validation Rules
 *
 * Manages validation rules including immediate fail and warning rules.
 */

import type { ValidationRuleConfig, CustomValidationRule, ValidationIssue } from './ValidationTypes';

// ── Validation Rules Engine ─────────────────────────────────────

export class ValidationRulesEngine {
  private config: ValidationRuleConfig;

  constructor(config?: Partial<ValidationRuleConfig>) {
    this.config = {
      immediateFailRules: config?.immediateFailRules ?? [
        'CORRUPTED',
        'MISSING_PAGES',
        'UNREADABLE',
        'WRONG_FORMAT',
        'BROKEN_FONTS',
        'MISSING_TABLES',
        'MISSING_IMAGES',
        'BROKEN_METADATA',
        'INVALID_SIGNATURE',
        'INVALID_PDFA',
      ],
      warningRules: config?.warningRules ?? [
        'MINOR_LAYOUT_SHIFT',
        'FONT_SUBSTITUTION',
        'SMALL_MARGIN_DIFFERENCE',
        'SLIGHT_IMAGE_COMPRESSION',
        'MINOR_METADATA_DIFFERENCES',
      ],
      customRules: config?.customRules ?? [],
    };
  }

  /**
   * Check if issue triggers immediate failure
   */
  isImmediateFailRule(code: string): boolean {
    return this.config.immediateFailRules.includes(code);
  }

  /**
   * Check if issue is a warning rule
   */
  isWarningRule(code: string): boolean {
    return this.config.warningRules.includes(code);
  }

  /**
   * Evaluate custom rules
   */
  evaluateCustomRules(issues: ReadonlyArray<ValidationIssue>): ReadonlyArray<ValidationIssue> {
    const additionalIssues: ValidationIssue[] = [];

    for (const rule of this.config.customRules) {
      if (!rule.enabled) continue;

      // Check if rule condition is met
      if (this.evaluateCondition(rule.condition, issues)) {
        additionalIssues.push({
          issueId: `custom-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          type: rule.type,
          severity: rule.severity,
          code: rule.ruleId,
          message: rule.description,
          details: { ruleName: rule.name },
          timestamp: new Date(),
        });
      }
    }

    return additionalIssues;
  }

  /**
   * Evaluate condition
   */
  private evaluateCondition(condition: string, issues: ReadonlyArray<ValidationIssue>): boolean {
    // Simple condition evaluation (in real implementation, would use a proper rule engine)
    if (condition.startsWith('contains:')) {
      const code = condition.substring(9);
      return issues.some(i => i.code === code);
    }
    if (condition.startsWith('count>')) {
      const count = parseInt(condition.substring(6), 10);
      return issues.length > count;
    }
    return false;
  }

  /**
   * Get immediate fail rules
   */
  getImmediateFailRules(): readonly string[] {
    return this.config.immediateFailRules;
  }

  /**
   * Get warning rules
   */
  getWarningRules(): readonly string[] {
    return this.config.warningRules;
  }

  /**
   * Get custom rules
   */
  getCustomRules(): readonly CustomValidationRule[] {
    return this.config.customRules;
  }

  /**
   * Add custom rule
   */
  addCustomRule(rule: CustomValidationRule): void {
    (this.config.customRules as CustomValidationRule[]).push(rule);
  }

  /**
   * Remove custom rule
   */
  removeCustomRule(ruleId: string): boolean {
    const index = (this.config.customRules as CustomValidationRule[]).findIndex(r => r.ruleId === ruleId);
    if (index > -1) {
      (this.config.customRules as CustomValidationRule[]).splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Generate recommendations based on issues
   */
  generateRecommendations(issues: ReadonlyArray<ValidationIssue>): readonly string[] {
    const recommendations: string[] = [];

    const hasFontIssues = issues.some(i => i.type === 'font');
    if (hasFontIssues) {
      recommendations.push('Consider embedding all fonts to ensure consistent rendering.');
    }

    const hasLayoutIssues = issues.some(i => i.type === 'layout');
    if (hasLayoutIssues) {
      recommendations.push('Review document layout settings for consistency.');
    }

    const hasImageIssues = issues.some(i => i.type === 'image');
    if (hasImageIssues) {
      recommendations.push('Check image resolution and compression settings.');
    }

    const hasMetadataIssues = issues.some(i => i.type === 'metadata');
    if (hasMetadataIssues) {
      recommendations.push('Ensure all required metadata fields are properly set.');
    }

    return recommendations;
  }
}
