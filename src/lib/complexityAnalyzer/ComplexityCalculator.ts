/**
 * Complexity Calculator
 *
 * Calculates document complexity score and level based on rule evaluation results.
 */

import type {
  ComplexityLevel,
  ComplexityFactorDetail,
  RuleEvaluationResult,
  RuleCategory,
} from './ComplexityTypes';
import { COMPLEXITY_THRESHOLDS } from './ComplexityTypes';
import { ALL_COMPLEXITY_RULES } from './ComplexityRules';

/**
 * Calculate complexity score from rule evaluation results
 */
export function calculateComplexityScore(
  results: readonly RuleEvaluationResult[],
): number {
  const baseScore = 10; // Every document starts at 10
  const ruleImpact = results
    .filter((r) => r.triggered)
    .reduce((sum, r) => sum + r.scoreImpact, 0);

  return Math.min(Math.max(baseScore + ruleImpact, 0), 100);
}

/**
 * Determine complexity level from score
 */
export function determineComplexityLevel(score: number): ComplexityLevel {
  for (const [level, range] of Object.entries(COMPLEXITY_THRESHOLDS)) {
    if (score >= range.min && score <= range.max) {
      return level as ComplexityLevel;
    }
  }
  return 'enterprise';
}

/**
 * Calculate factor details from rule results
 */
export function calculateFactorDetails(
  results: readonly RuleEvaluationResult[],
): readonly ComplexityFactorDetail[] {
  const factors: ComplexityFactorDetail[] = [];
  const categoryScores: Map<RuleCategory, number> = new Map();

  // Aggregate scores by category
  for (const result of results) {
    if (!result.triggered) continue;
    const rule = ALL_COMPLEXITY_RULES.find((r) => r.id === result.ruleId);
    if (!rule) continue;

    const current = categoryScores.get(rule.category) || 0;
    categoryScores.set(rule.category, current + result.scoreImpact);
  }

  // Create factor details
  for (const [category, score] of categoryScores) {
    if (score === 0) continue;

    factors.push({
      category,
      name: formatCategoryName(category),
      score: Math.min(score, 100),
      weight: getWeightForCategory(category),
      impact: getImpactLevel(score),
      description: `${score} points from ${category} rules`,
    });
  }

  return factors.sort((a, b) => b.score - a.score);
}

/**
 * Generate reasoning string from results
 */
export function generateReasoning(
  results: readonly RuleEvaluationResult[],
  score: number,
  level: ComplexityLevel,
): string {
  const triggered = results.filter((r) => r.triggered);

  if (triggered.length === 0) {
    return `Document has low complexity (${score}/100). No significant complexity factors detected.`;
  }

  const topFactors = triggered
    .sort((a, b) => b.scoreImpact - a.scoreImpact)
    .slice(0, 3)
    .map((r) => r.reason);

  return `Complexity score ${score}/100 (${level}). Key factors: ${topFactors.join('; ')}.`;
}

// ── Helper Functions ────────────────────────────────────────────

function formatCategoryName(category: RuleCategory): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function getWeightForCategory(category: RuleCategory): number {
  const weights: Record<RuleCategory, number> = {
    structure: 0.2,
    content: 0.2,
    formatting: 0.1,
    security: 0.15,
    media: 0.1,
    language: 0.1,
    performance: 0.1,
    quality: 0.05,
  };
  return weights[category] || 0.1;
}

function getImpactLevel(score: number): 'low' | 'medium' | 'high' {
  if (score >= 15) return 'high';
  if (score >= 8) return 'medium';
  return 'low';
}
