/**
 * Complexity Analyzer
 *
 * Main orchestrator for document complexity analysis.
 * Consumes DocumentAnalyzer output and produces complexity assessments.
 */

import type { DocumentAnalysis } from '../analyzers/types';
import type {
  ComplexityResult,
  ComplexityConfig,
  ComplexityWarning,
} from './ComplexityTypes';
import { DEFAULT_COMPLEXITY_CONFIG, COMPLEXITY_THRESHOLDS } from './ComplexityTypes';
import { RuleEngine } from './RuleEngine';
import {
  calculateComplexityScore,
  determineComplexityLevel,
  calculateFactorDetails,
  generateReasoning,
} from './ComplexityCalculator';
import { estimateResources } from './ResourceEstimator';
import { recommendEngine, generateEngineReasoning } from './RecommendationEngine';
import { ComplexityLogger } from './ComplexityLogger';

export class ComplexityAnalyzerImpl {
  private readonly config: ComplexityConfig;
  private readonly ruleEngine: RuleEngine;
  private readonly logger: ComplexityLogger;

  constructor(config?: Partial<ComplexityConfig>) {
    this.config = { ...DEFAULT_COMPLEXITY_CONFIG, ...config };
    this.ruleEngine = new RuleEngine({
      rules: [...ALL_COMPLEXITY_RULES, ...this.config.customRules],
    });
    this.logger = new ComplexityLogger(this.config.enableDetailedLogging);
  }

  /**
   * Analyze document complexity
   */
  analyze(analysis: DocumentAnalysis): ComplexityResult {
    const startTime = performance.now();

    // 1. Evaluate rules
    const ruleResults = this.ruleEngine.evaluate(analysis);

    // 2. Calculate complexity score
    let score = calculateComplexityScore(ruleResults);

    // 3. Apply score adjustments
    score = this.applyScoreAdjustments(score);

    // 4. Determine complexity level
    const level = determineComplexityLevel(score);

    // 5. Estimate resources
    const resources = estimateResources(analysis, score);

    // 6. Recommend engine
    const engine = recommendEngine(analysis, level, score, this.config);

    // 7. Generate reasoning
    const baseReasoning = generateReasoning(ruleResults, score, level);
    const engineReasoning = generateEngineReasoning(analysis, level, engine);
    const reasoning = `${baseReasoning} ${engineReasoning}`;

    // 8. Generate warnings
    const warnings = this.generateWarnings(analysis, level, resources);

    // 9. Calculate factor details
    const factors = calculateFactorDetails(ruleResults);

    // 10. Get detected features
    const detectedFeatures = this.getDetectedFeatures(analysis);

    const duration = Math.round(performance.now() - startTime);

    const result: ComplexityResult = {
      complexityLevel: level,
      complexityScore: score,
      estimatedMemory: resources.memoryMB,
      estimatedCPU: resources.cpuLevel,
      estimatedConversionTime: resources.estimatedTimeMs,
      recommendedEngine: engine,
      reasoning,
      warnings,
      factors,
      rulesTriggered: ruleResults.filter((r) => r.triggered),
      analysisDurationMs: duration,
    };

    // Log result
    this.logger.log(analysis.fileName, result, detectedFeatures);

    return result;
  }

  /**
   * Apply score adjustments from config
   */
  private applyScoreAdjustments(score: number): number {
    let adjusted = score;

    for (const [level, adjustment] of Object.entries(this.config.scoreAdjustments)) {
      const range = COMPLEXITY_THRESHOLDS[level as keyof typeof COMPLEXITY_THRESHOLDS];
      if (range && score >= range.min && score <= range.max) {
        adjusted += adjustment;
        break;
      }
    }

    return Math.min(Math.max(adjusted, 0), 100);
  }

  /**
   * Generate warnings based on analysis
   */
  private generateWarnings(
    analysis: DocumentAnalysis,
    level: string,
    resources: ReturnType<typeof estimateResources>,
  ): readonly ComplexityWarning[] {
    const warnings: ComplexityWarning[] = [];

    if (analysis.features.encrypted || analysis.features.passwordProtected) {
      warnings.push({
        severity: 'warning',
        code: 'ENCRYPTED_DOCUMENT',
        message: 'Document is encrypted or password-protected',
        recommendation: 'Provide password for conversion',
      });
    }

    if (analysis.features.scanned || analysis.features.hasOcrRequired) {
      warnings.push({
        severity: 'info',
        code: 'OCR_REQUIRED',
        message: 'Document contains scanned content requiring OCR',
        recommendation: 'OCR processing will be applied',
      });
    }

    if (analysis.fileSize > 100 * 1024 * 1024) {
      warnings.push({
        severity: 'warning',
        code: 'LARGE_FILE',
        message: 'Document exceeds 100MB',
        recommendation: 'Consider splitting the document',
      });
    }

    if (resources.memoryMB > 1024) {
      warnings.push({
        severity: 'warning',
        code: 'HIGH_MEMORY',
        message: `Estimated memory usage: ${resources.memoryMB}MB`,
        recommendation: 'Ensure sufficient system resources',
      });
    }

    if (level === 'enterprise') {
      warnings.push({
        severity: 'error',
        code: 'ENTERPRISE_COMPLEXITY',
        message: 'Document has enterprise-level complexity',
        recommendation: 'Enterprise engine recommended',
      });
    }

    return warnings;
  }

  /**
   * Get list of detected features
   */
  private getDetectedFeatures(analysis: DocumentAnalysis): readonly string[] {
    const features: string[] = [];

    if (analysis.features.scanned) features.push('scanned');
    if (analysis.features.encrypted) features.push('encrypted');
    if (analysis.features.hasDigitalSignature) features.push('digital_signature');
    if (analysis.features.hasForms) features.push('forms');
    if (analysis.features.hasOcrRequired) features.push('ocr_required');
    if (analysis.features.hasEmbeddedFonts) features.push('embedded_fonts');
    if (analysis.features.hasImages) features.push('images');
    if (analysis.features.hasTables) features.push('tables');
    if (analysis.features.hasCharts) features.push('charts');
    if (analysis.features.hasShapes) features.push('shapes');
    if (analysis.features.hasHyperlinks) features.push('hyperlinks');
    if (analysis.features.hasHeaders) features.push('headers');
    if (analysis.features.hasFooters) features.push('footers');
    if (analysis.features.hasWatermarks) features.push('watermarks');
    if (analysis.features.hasBookmarks) features.push('bookmarks');
    if (analysis.features.hasComments) features.push('comments');
    if (analysis.features.hasAttachments) features.push('attachments');

    return features;
  }
}

// Re-import for export
import { ALL_COMPLEXITY_RULES } from './ComplexityRules';

/**
 * Create a new ComplexityAnalyzer instance
 */
export function createComplexityAnalyzer(
  config?: Partial<ComplexityConfig>,
): ComplexityAnalyzerImpl {
  return new ComplexityAnalyzerImpl(config);
}
