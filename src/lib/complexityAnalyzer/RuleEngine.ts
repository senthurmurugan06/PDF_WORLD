/**
 * Rule Engine
 *
 * Evaluates complexity rules against document analysis results.
 */

import type { DocumentAnalysis } from '../analyzers/types';
import type {
  ComplexityRule,
  RuleEvaluationResult,
  RuleCategory,
} from './ComplexityTypes';
import { ALL_COMPLEXITY_RULES } from './ComplexityRules';

interface RuleEngineConfig {
  readonly rules: readonly ComplexityRule[];
  readonly enabledCategories: readonly RuleCategory[];
}

const DEFAULT_CONFIG: RuleEngineConfig = {
  rules: ALL_COMPLEXITY_RULES,
  enabledCategories: [
    'structure', 'content', 'formatting', 'security',
    'media', 'language', 'performance', 'quality',
  ],
};

export class RuleEngine {
  private readonly config: RuleEngineConfig;

  constructor(config?: Partial<RuleEngineConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Evaluate all rules against a document analysis
   */
  evaluate(analysis: DocumentAnalysis): readonly RuleEvaluationResult[] {
    const results: RuleEvaluationResult[] = [];

    for (const rule of this.config.rules) {
      if (!this.config.enabledCategories.includes(rule.category)) {
        continue;
      }

      const result = rule.evaluate(analysis);
      results.push({
        ruleId: rule.id,
        ruleName: rule.name,
        triggered: result.triggered,
        scoreImpact: result.scoreImpact,
        reason: result.reason,
      });
    }

    return results;
  }

  /**
   * Get rules filtered by category
   */
  getRulesByCategory(category: RuleCategory): readonly ComplexityRule[] {
    return this.config.rules.filter((r) => r.category === category);
  }

  /**
   * Get all enabled rules
   */
  getEnabledRules(): readonly ComplexityRule[] {
    return this.config.rules.filter((r) =>
      this.config.enabledCategories.includes(r.category),
    );
  }

  /**
   * Calculate total score impact from triggered rules
   */
  calculateTotalScoreImpact(results: readonly RuleEvaluationResult[]): number {
    return results
      .filter((r) => r.triggered)
      .reduce((sum, r) => sum + r.scoreImpact, 0);
  }

  /**
   * Get triggered rules only
   */
  getTriggeredRules(results: readonly RuleEvaluationResult[]): readonly RuleEvaluationResult[] {
    return results.filter((r) => r.triggered);
  }

  /**
   * Count triggered rules by category
   */
  countByCategory(results: readonly RuleEvaluationResult[]): Record<RuleCategory, number> {
    const counts: Record<RuleCategory, number> = {
      structure: 0,
      content: 0,
      formatting: 0,
      security: 0,
      media: 0,
      language: 0,
      performance: 0,
      quality: 0,
    };

    for (const result of results) {
      if (!result.triggered) continue;
      const rule = this.config.rules.find((r) => r.id === result.ruleId);
      if (rule) {
        counts[rule.category]++;
      }
    }

    return counts;
  }
}
