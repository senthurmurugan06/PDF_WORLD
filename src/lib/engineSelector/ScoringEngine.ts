/**
 * Scoring Engine
 *
 * Calculates weighted scores for engines based on multiple factors.
 */

import type {
  EngineRegistration,
  ProfileWeights,
  ScoringFactor,
  SelectionInput,
  SystemResources,
} from './SelectionTypes';
import { ResourceMonitor } from './ResourceMonitor';

// ── Scoring Engine ──────────────────────────────────────────────

export class ScoringEngine {
  private resourceMonitor: ResourceMonitor;

  constructor(resourceMonitor?: ResourceMonitor) {
    this.resourceMonitor = resourceMonitor || new ResourceMonitor();
  }

  /**
   * Calculate score for an engine
   */
  calculateScore(
    engine: EngineRegistration,
    input: SelectionInput,
    weights: ProfileWeights,
  ): { score: number; factors: readonly ScoringFactor[] } {
    const factors: ScoringFactor[] = [];
    let totalScore = 0;

    // 1. Layout Fidelity Score
    const layoutScore = this.calculateLayoutFidelityScore(engine, input);
    factors.push({
      name: 'Layout Fidelity',
      weight: weights.layoutFidelity,
      value: layoutScore,
      score: layoutScore * weights.layoutFidelity,
      description: `Expected layout fidelity: ${(layoutScore * 100).toFixed(0)}%`,
    });
    totalScore += layoutScore * weights.layoutFidelity;

    // 2. Conversion Accuracy Score
    const accuracyScore = this.calculateAccuracyScore(engine, input);
    factors.push({
      name: 'Conversion Accuracy',
      weight: weights.conversionAccuracy,
      value: accuracyScore,
      score: accuracyScore * weights.conversionAccuracy,
      description: `Expected accuracy: ${(accuracyScore * 100).toFixed(0)}%`,
    });
    totalScore += accuracyScore * weights.conversionAccuracy;

    // 3. Processing Speed Score
    const speedScore = this.calculateSpeedScore(engine, input);
    factors.push({
      name: 'Processing Speed',
      weight: weights.processingSpeed,
      value: speedScore,
      score: speedScore * weights.processingSpeed,
      description: `Speed score: ${(speedScore * 100).toFixed(0)}%`,
    });
    totalScore += speedScore * weights.processingSpeed;

    // 4. Current Load Score
    const loadScore = this.calculateLoadScore(engine, input.systemResources);
    factors.push({
      name: 'Current Load',
      weight: weights.currentLoad,
      value: loadScore,
      score: loadScore * weights.currentLoad,
      description: `Load score: ${(loadScore * 100).toFixed(0)}%`,
    });
    totalScore += loadScore * weights.currentLoad;

    // 5. Engine Health Score
    const healthScore = this.calculateHealthScore(engine);
    factors.push({
      name: 'Engine Health',
      weight: weights.engineHealth,
      value: healthScore,
      score: healthScore * weights.engineHealth,
      description: `Health score: ${(healthScore * 100).toFixed(0)}%`,
    });
    totalScore += healthScore * weights.engineHealth;

    // 6. Memory Usage Score
    const memoryScore = this.calculateMemoryScore(engine, input);
    factors.push({
      name: 'Memory Usage',
      weight: weights.memoryUsage,
      value: memoryScore,
      score: memoryScore * weights.memoryUsage,
      description: `Memory score: ${(memoryScore * 100).toFixed(0)}%`,
    });
    totalScore += memoryScore * weights.memoryUsage;

    // 7. Queue Length Score
    const queueScore = this.calculateQueueScore(engine);
    factors.push({
      name: 'Queue Length',
      weight: weights.queueLength,
      value: queueScore,
      score: queueScore * weights.queueLength,
      description: `Queue score: ${(queueScore * 100).toFixed(0)}%`,
    });
    totalScore += queueScore * weights.queueLength;

    return {
      score: Math.round(totalScore * 1000) / 1000,
      factors,
    };
  }

  /**
   * Calculate layout fidelity score
   */
  private calculateLayoutFidelityScore(
    engine: EngineRegistration,
    input: SelectionInput,
  ): number {
    let score = engine.quality.averageLayoutFidelity;

    // Boost for complex documents if engine supports features
    if (input.complexityResult.complexityScore > 60) {
      if (engine.capabilities.supportsTables) score += 0.05;
      if (engine.capabilities.supportsCharts) score += 0.05;
      if (engine.capabilities.supportsSmartArt) score += 0.05;
      if (engine.capabilities.supportsEmbeddedFonts) score += 0.05;
    }

    // Penalty for scanned documents if no OCR
    if (input.documentAnalysis.features.scanned && !engine.capabilities.supportsOCR) {
      score -= 0.2;
    }

    return Math.min(Math.max(score, 0), 1);
  }

  /**
   * Calculate accuracy score
   */
  private calculateAccuracyScore(
    engine: EngineRegistration,
    input: SelectionInput,
  ): number {
    let score = engine.performance.averageQualityScore;

    // Boost for specific features
    if (input.documentAnalysis.features.hasTables && engine.capabilities.supportsTables) {
      score += 0.1;
    }
    if (input.documentAnalysis.features.hasForms && engine.capabilities.supportsForms) {
      score += 0.1;
    }

    // Consider historical success rate
    score = score * 0.7 + engine.performance.historicalSuccessRate * 0.3;

    return Math.min(Math.max(score, 0), 1);
  }

  /**
   * Calculate speed score
   */
  private calculateSpeedScore(
    engine: EngineRegistration,
    input: SelectionInput,
  ): number {
    // Normalize processing time (lower is better)
    const maxTime = 30000; // 30 seconds baseline
    const normalizedTime = Math.min(engine.performance.averageProcessingTimeMs / maxTime, 1);
    let score = 1 - normalizedTime;

    // Adjust for document complexity
    if (input.complexityResult.complexityScore > 70) {
      // Complex documents take longer, reduce speed expectations
      score *= 0.8;
    }

    return Math.min(Math.max(score, 0), 1);
  }

  /**
   * Calculate load score
   */
  private calculateLoadScore(
    engine: EngineRegistration,
    resources: SystemResources,
  ): number {
    return 1 - this.resourceMonitor.calculateEngineLoad(engine, resources);
  }

  /**
   * Calculate health score
   */
  private calculateHealthScore(engine: EngineRegistration): number {
    const statusScores: Record<string, number> = {
      healthy: 1,
      busy: 0.8,
      degraded: 0.5,
      maintenance: 0.2,
      unavailable: 0,
      disabled: 0,
    };

    return statusScores[engine.health.status] || 0;
  }

  /**
   * Calculate memory score
   */
  private calculateMemoryScore(
    _engine: EngineRegistration,
    input: SelectionInput,
  ): number {
    const requiredMemory = this.resourceMonitor.estimateMemoryRequirement(
      input.documentAnalysis.fileSize,
      input.documentAnalysis.metadata.pageCount,
      input.documentAnalysis.features.hasImages,
      input.documentAnalysis.features.hasTables,
    );

    const availableMemory = input.systemResources.availableMemoryMB;
    const ratio = requiredMemory / Math.max(availableMemory, 1);

    // Score decreases as required memory increases relative to available
    return Math.min(Math.max(1 - ratio, 0), 1);
  }

  /**
   * Calculate queue score
   */
  private calculateQueueScore(engine: EngineRegistration): number {
    const maxQueue = 10; // Baseline max queue
    const queueRatio = engine.performance.queueLength / maxQueue;
    return Math.min(Math.max(1 - queueRatio, 0), 1);
  }

  /**
   * Calculate composite score with custom adjustments
   */
  calculateAdjustedScore(
    baseScore: number,
    adjustments: readonly { factor: string; adjustment: number; reason: string }[],
  ): { score: number; totalAdjustment: number } {
    let totalAdjustment = 0;

    for (const adj of adjustments) {
      totalAdjustment += adj.adjustment;
    }

    const finalScore = Math.min(Math.max(baseScore + totalAdjustment, 0), 1);

    return {
      score: Math.round(finalScore * 1000) / 1000,
      totalAdjustment,
    };
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultScoringEngine: ScoringEngine | null = null;

export function getDefaultScoringEngine(): ScoringEngine {
  if (!defaultScoringEngine) {
    defaultScoringEngine = new ScoringEngine();
  }
  return defaultScoringEngine;
}

export function resetDefaultScoringEngine(): void {
  defaultScoringEngine = null;
}
