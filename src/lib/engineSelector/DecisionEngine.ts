/**
 * Decision Engine
 *
 * Makes the final engine selection decision based on scores and rules.
 */

import type {
  SelectionInput,
  SelectionResult,
  RankedEngine,
  SelectionWarning,
  ProfileWeights,
  SelectionContext,
  SelectionConfig,
} from './SelectionTypes';
import type { EngineRegistration } from '../engineCapabilityRegistry/RegistryTypes';
import { DEFAULT_SELECTION_CONFIG } from './SelectionTypes';
import { ScoringEngine } from './ScoringEngine';
import { RuleEngine } from './RuleEngine';
import { ResourceMonitor } from './ResourceMonitor';
import { FallbackPlanner } from './FallbackPlanner';

// ── Decision Engine ─────────────────────────────────────────────

export class DecisionEngine {
  private scoringEngine: ScoringEngine;
  private ruleEngine: RuleEngine;
  private resourceMonitor: ResourceMonitor;
  private fallbackPlanner: FallbackPlanner;
  private config: SelectionConfig;

  constructor(config?: Partial<SelectionConfig>) {
    this.config = { ...DEFAULT_SELECTION_CONFIG, ...config };
    this.scoringEngine = new ScoringEngine();
    this.ruleEngine = new RuleEngine();
    this.resourceMonitor = new ResourceMonitor();
    this.fallbackPlanner = new FallbackPlanner();
  }

  /**
   * Make engine selection decision
   */
  async decide(
    input: SelectionInput,
    availableEngines: readonly EngineRegistration[],
  ): Promise<SelectionResult> {
    const startTime = performance.now();

    // 1. Filter available engines
    const eligibleEngines = this.filterEligibleEngines(availableEngines, input);

    if (eligibleEngines.length === 0) {
      return this.createNoEngineResult(input, startTime);
    }

    // 2. Rank engines by score
    const rankedEngines = this.rankEngines(eligibleEngines, input);

    // 3. Apply rules
    const context: SelectionContext = {
      input,
      rankedEngines,
      systemResources: input.systemResources,
    };
    const ruleResults = this.ruleEngine.evaluate(context);

    // 4. Adjust scores based on rules
    const adjustedEngines = this.adjustScoresByRules(rankedEngines, ruleResults);

    // 5. Sort by adjusted score
    const finalRanking = [...adjustedEngines].sort((a, b) => b.score - a.score);

    // 6. Select best engine
    const selectedEntry = finalRanking[0];

    // 7. Check quality threshold
    const warnings = this.checkQualityThreshold(selectedEntry, input);

    // 8. Create fallback plan (for future use)
    this.fallbackPlanner.createPlan(
      finalRanking.map((r) => r.engine),
      this.config,
    );

    // 9. Build result
    const duration = Math.round(performance.now() - startTime);

    return {
      selectedEngine: selectedEntry.engine,
      selectionReason: selectedEntry.reason,
      selectionScore: selectedEntry.score,
      alternativeEngines: finalRanking.slice(1, 4),
      estimatedConversionTime: this.estimateConversionTime(selectedEntry.engine, input),
      estimatedMemory: this.estimateMemory(selectedEntry.engine, input),
      estimatedCPU: selectedEntry.engine.performance.averageCPUUsage,
      expectedQuality: selectedEntry.engine.performance.averageQualityScore,
      expectedLayoutFidelity: selectedEntry.engine.quality.averageLayoutFidelity,
      expectedSuccessRate: selectedEntry.engine.performance.historicalSuccessRate,
      warnings,
      selectionDurationMs: duration,
    };
  }

  /**
   * Filter eligible engines
   */
  private filterEligibleEngines(
    engines: readonly EngineRegistration[],
    input: SelectionInput,
  ): readonly EngineRegistration[] {
    return engines.filter((engine) => {
      // Must be enabled and healthy
      if (!engine.metadata.enabled) return false;
      if (engine.health.status === 'disabled' || engine.health.status === 'unavailable') {
        return false;
      }

      // Must support the operation
      if (!engine.capabilities.supportedOperations.includes(input.operation)) {
        return false;
      }

      // Must support the file format
      const fileFormat = input.documentAnalysis.fileType as string;
      if (!engine.capabilities.supportedFormats.includes(fileFormat as never)) {
        return false;
      }

      // Check file size limit
      if (input.documentAnalysis.fileSize > engine.capabilities.maximumFileSize) {
        return false;
      }

      // Check page count limit
      if (input.documentAnalysis.metadata.pageCount > engine.capabilities.maximumPages) {
        return false;
      }

      // Check user exclusions
      if (input.userPreferences?.excludedEngines?.includes(engine.metadata.engineId)) {
        return false;
      }

      // Check offline requirement
      if (input.userPreferences?.preferOffline && engine.capabilities.requiresInternet) {
        return false;
      }

      return true;
    });
  }

  /**
   * Rank engines by score
   */
  private rankEngines(
    engines: readonly EngineRegistration[],
    input: SelectionInput,
  ): readonly RankedEngine[] {
    const weights = this.getWeightsForProfile(input.profile);

    return engines.map((engine) => {
      const { score, factors } = this.scoringEngine.calculateScore(engine, input, weights);

      // Check for user preferred engines
      let adjustedScore = score;
      if (input.userPreferences?.preferredEngines?.includes(engine.metadata.engineId)) {
        adjustedScore += 0.1;
      }

      return {
        engine,
        score: Math.min(adjustedScore, 1),
        reason: this.generateReason(engine, input, factors),
        factors,
      };
    });
  }

  /**
   * Adjust scores based on rule results
   */
  private adjustScoresByRules(
    rankedEngines: readonly RankedEngine[],
    ruleResults: readonly { action: string; targetEngineId?: string; scoreAdjustment?: number; reason: string }[],
  ): readonly RankedEngine[] {
    return rankedEngines.map((ranked) => {
      let adjustment = 0;
      let reason = ranked.reason;

      for (const rule of ruleResults) {
        if (rule.targetEngineId === ranked.engine.metadata.engineId) {
          if (rule.action === 'boost' && rule.scoreAdjustment) {
            adjustment += rule.scoreAdjustment;
            reason = rule.reason;
          } else if (rule.action === 'penalize' && rule.scoreAdjustment) {
            adjustment += rule.scoreAdjustment;
            reason = rule.reason;
          }
        }
      }

      return {
        ...ranked,
        score: Math.min(Math.max(ranked.score + adjustment, 0), 1),
        reason,
      };
    });
  }

  /**
   * Check quality threshold
   */
  private checkQualityThreshold(
    selected: RankedEngine,
    _input: SelectionInput,
  ): readonly SelectionWarning[] {
    const warnings: SelectionWarning[] = [];

    if (selected.score < this.config.qualityThreshold) {
      warnings.push({
        severity: 'warning',
        code: 'LOW_SCORE',
        message: `Selected engine score (${(selected.score * 100).toFixed(1)}%) below threshold (${(this.config.qualityThreshold * 100).toFixed(1)}%)`,
        engineId: selected.engine.metadata.engineId,
      });
    }

    if (selected.engine.health.status === 'degraded') {
      warnings.push({
        severity: 'warning',
        code: 'DEGRADED_ENGINE',
        message: 'Selected engine is in degraded state',
        engineId: selected.engine.metadata.engineId,
      });
    }

    return warnings;
  }

  /**
   * Estimate conversion time
   */
  private estimateConversionTime(
    engine: EngineRegistration,
    input: SelectionInput,
  ): number {
    let baseTime = engine.performance.averageProcessingTimeMs;

    // Adjust for document complexity
    const complexityMultiplier = 1 + (input.complexityResult.complexityScore / 100);
    baseTime *= complexityMultiplier;

    // Adjust for page count
    const pageMultiplier = input.documentAnalysis.metadata.pageCount / 10;
    baseTime *= Math.max(pageMultiplier, 1);

    return Math.round(baseTime);
  }

  /**
   * Estimate memory usage
   */
  private estimateMemory(
    _engine: EngineRegistration,
    input: SelectionInput,
  ): number {
    return this.resourceMonitor.estimateMemoryRequirement(
      input.documentAnalysis.fileSize,
      input.documentAnalysis.metadata.pageCount,
      input.documentAnalysis.features.hasImages,
      input.documentAnalysis.features.hasTables,
    );
  }

  /**
   * Generate selection reason
   */
  private generateReason(
    engine: EngineRegistration,
    _input: SelectionInput,
    factors: readonly { name: string; score: number }[],
  ): string {
    const topFactor = [...factors].sort((a, b) => b.score - a.score)[0];
    return `Selected ${engine.metadata.engineName}: ${topFactor.name} scored ${(topFactor.score * 100).toFixed(0)}%`;
  }

  /**
   * Create result when no engine is available
   */
  private createNoEngineResult(
    _input: SelectionInput,
    startTime: number,
  ): SelectionResult {
    // Return a placeholder - in production, this would throw or handle differently
    return {
      selectedEngine: {} as EngineRegistration,
      selectionReason: 'No eligible engine found',
      selectionScore: 0,
      alternativeEngines: [],
      estimatedConversionTime: 0,
      estimatedMemory: 0,
      estimatedCPU: 'low',
      expectedQuality: 0,
      expectedLayoutFidelity: 0,
      expectedSuccessRate: 0,
      warnings: [{
        severity: 'error',
        code: 'NO_ENGINE',
        message: 'No eligible engine found for this document and operation',
      }],
      selectionDurationMs: Math.round(performance.now() - startTime),
    };
  }

  /**
   * Get weights for profile
   */
  private getWeightsForProfile(profile: string): ProfileWeights {
    const profiles: Record<string, ProfileWeights> = {
      fast: { layoutFidelity: 0.15, conversionAccuracy: 0.15, processingSpeed: 0.45, currentLoad: 0.1, engineHealth: 0.05, memoryUsage: 0.05, queueLength: 0.05 },
      balanced: { layoutFidelity: 0.3, conversionAccuracy: 0.25, processingSpeed: 0.2, currentLoad: 0.1, engineHealth: 0.05, memoryUsage: 0.05, queueLength: 0.05 },
      high_quality: { layoutFidelity: 0.45, conversionAccuracy: 0.3, processingSpeed: 0.05, currentLoad: 0.1, engineHealth: 0.05, memoryUsage: 0.0, queueLength: 0.05 },
      enterprise: { layoutFidelity: 0.4, conversionAccuracy: 0.3, processingSpeed: 0.1, currentLoad: 0.05, engineHealth: 0.05, memoryUsage: 0.05, queueLength: 0.05 },
      lossless: { layoutFidelity: 0.5, conversionAccuracy: 0.35, processingSpeed: 0.0, currentLoad: 0.05, engineHealth: 0.05, memoryUsage: 0.0, queueLength: 0.05 },
      custom: { layoutFidelity: 0.3, conversionAccuracy: 0.25, processingSpeed: 0.2, currentLoad: 0.1, engineHealth: 0.05, memoryUsage: 0.05, queueLength: 0.05 },
    };
    return profiles[profile] || profiles.balanced;
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultDecisionEngine: DecisionEngine | null = null;

export function getDefaultDecisionEngine(): DecisionEngine {
  if (!defaultDecisionEngine) {
    defaultDecisionEngine = new DecisionEngine();
  }
  return defaultDecisionEngine;
}

export function resetDefaultDecisionEngine(): void {
  defaultDecisionEngine = null;
}
