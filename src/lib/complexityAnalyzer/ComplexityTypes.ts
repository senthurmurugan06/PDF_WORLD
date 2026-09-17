/**
 * Complexity Analyzer Types
 *
 * Type definitions for the Document Complexity Analyzer Service.
 * Consumes DocumentAnalyzer output and produces complexity assessments.
 */

import type { DocumentAnalysis, ConversionEngineType } from '../analyzers/types';

// ── Complexity Levels ───────────────────────────────────────────

export type ComplexityLevel =
  | 'very_simple'
  | 'simple'
  | 'medium'
  | 'complex'
  | 'very_complex'
  | 'enterprise';

// ── Resource Estimates ──────────────────────────────────────────

export interface ResourceEstimate {
  readonly memoryMB: number;
  readonly cpuLevel: 'low' | 'medium' | 'high' | 'critical';
  readonly diskMB: number;
  readonly networkRequired: boolean;
  readonly estimatedTimeMs: number;
}

// ── Complexity Rule ─────────────────────────────────────────────

export interface ComplexityRule {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: RuleCategory;
  readonly severity: RuleSeverity;
  readonly weight: number;
  readonly evaluate: (analysis: DocumentAnalysis) => RuleResult;
}

export type RuleCategory =
  | 'structure'
  | 'content'
  | 'formatting'
  | 'security'
  | 'media'
  | 'language'
  | 'performance'
  | 'quality';

export type RuleSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface RuleResult {
  readonly triggered: boolean;
  readonly scoreImpact: number;
  readonly reason: string;
  readonly details?: string;
}

// ── Rule Evaluation Result ──────────────────────────────────────

export interface RuleEvaluationResult {
  readonly ruleId: string;
  readonly ruleName: string;
  readonly triggered: boolean;
  readonly scoreImpact: number;
  readonly reason: string;
}

// ── Complexity Analysis Result ──────────────────────────────────

export interface ComplexityResult {
  readonly complexityLevel: ComplexityLevel;
  readonly complexityScore: number; // 0-100
  readonly estimatedMemory: ResourceEstimate['memoryMB'];
  readonly estimatedCPU: ResourceEstimate['cpuLevel'];
  readonly estimatedConversionTime: ResourceEstimate['estimatedTimeMs'];
  readonly recommendedEngine: ConversionEngineType;
  readonly reasoning: string;
  readonly warnings: readonly ComplexityWarning[];
  readonly factors: readonly ComplexityFactorDetail[];
  readonly rulesTriggered: readonly RuleEvaluationResult[];
  readonly analysisDurationMs: number;
}

// ── Complexity Warning ──────────────────────────────────────────

export interface ComplexityWarning {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code: string;
  readonly message: string;
  readonly recommendation?: string;
}

// ── Complexity Factor Detail ────────────────────────────────────

export interface ComplexityFactorDetail {
  readonly category: RuleCategory;
  readonly name: string;
  readonly score: number; // 0-100 contribution
  readonly weight: number;
  readonly impact: 'low' | 'medium' | 'high';
  readonly description: string;
}

// ── Complexity Logger ───────────────────────────────────────────

export interface ComplexityLogEntry {
  readonly timestamp: Date;
  readonly fileName: string;
  readonly complexityScore: number;
  readonly complexityLevel: ComplexityLevel;
  readonly recommendedEngine: ConversionEngineType;
  readonly detectedFeatures: readonly string[];
  readonly estimatedResources: ResourceEstimate;
  readonly analysisDurationMs: number;
}

// ── Complexity Analyzer Interface ───────────────────────────────

export interface ComplexityAnalyzer {
  analyze(analysis: DocumentAnalysis): ComplexityResult;
}

// ── Complexity Configuration ────────────────────────────────────

export interface ComplexityConfig {
  readonly enableDetailedLogging: boolean;
  readonly customRules: readonly ComplexityRule[];
  readonly scoreAdjustments: Partial<Record<ComplexityLevel, number>>;
  readonly engineOverrides: Partial<Record<ComplexityLevel, ConversionEngineType>>;
}

export const DEFAULT_COMPLEXITY_CONFIG: ComplexityConfig = {
  enableDetailedLogging: false,
  customRules: [],
  scoreAdjustments: {},
  engineOverrides: {},
};

// ── Scoring Thresholds ──────────────────────────────────────────

export const COMPLEXITY_THRESHOLDS: Record<ComplexityLevel, { min: number; max: number }> = {
  very_simple: { min: 0, max: 20 },
  simple: { min: 21, max: 40 },
  medium: { min: 41, max: 60 },
  complex: { min: 61, max: 80 },
  very_complex: { min: 81, max: 90 },
  enterprise: { min: 91, max: 100 },
};

// ── Engine Mapping ──────────────────────────────────────────────

export const DEFAULT_ENGINE_MAP: Record<ComplexityLevel, ConversionEngineType> = {
  very_simple: 'client',
  simple: 'client',
  medium: 'local',
  complex: 'local',
  very_complex: 'cloud',
  enterprise: 'enterprise',
};
