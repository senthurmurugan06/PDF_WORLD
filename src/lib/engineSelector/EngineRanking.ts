/**
 * Engine Ranking
 *
 * Ranks engines based on multiple criteria.
 */

import type {
  EngineRegistration,
  RankedEngine,
  SelectionInput,
  ProfileWeights,
  ScoringFactor,
} from './SelectionTypes';
import { ScoringEngine } from './ScoringEngine';

// ── Engine Ranking ──────────────────────────────────────────────

export class EngineRanking {
  private scoringEngine: ScoringEngine;

  constructor() {
    this.scoringEngine = new ScoringEngine();
  }

  /**
   * Rank engines for a given input
   */
  rank(
    engines: readonly EngineRegistration[],
    input: SelectionInput,
    weights: ProfileWeights,
  ): readonly RankedEngine[] {
    return engines
      .map((engine) => this.scoreEngine(engine, input, weights))
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Score a single engine
   */
  scoreEngine(
    engine: EngineRegistration,
    input: SelectionInput,
    weights: ProfileWeights,
  ): RankedEngine {
    const { score, factors } = this.scoringEngine.calculateScore(engine, input, weights);

    return {
      engine,
      score,
      reason: this.generateReason(engine, score, factors),
      factors,
    };
  }

  /**
   * Get top N engines
   */
  getTopN(
    engines: readonly EngineRegistration[],
    input: SelectionInput,
    weights: ProfileWeights,
    n: number,
  ): readonly RankedEngine[] {
    return this.rank(engines, input, weights).slice(0, n);
  }

  /**
   * Get engine by ID from ranking
   */
  getEngineFromRanking(
    ranking: readonly RankedEngine[],
    engineId: string,
  ): RankedEngine | undefined {
    return ranking.find((r) => r.engine.metadata.engineId === engineId);
  }

  /**
   * Get ranking position of engine
   */
  getPosition(
    ranking: readonly RankedEngine[],
    engineId: string,
  ): number {
    const index = ranking.findIndex((r) => r.engine.metadata.engineId === engineId);
    return index === -1 ? -1 : index + 1;
  }

  /**
   * Compare two engines
   */
  compare(
    engineA: EngineRegistration,
    engineB: EngineRegistration,
    input: SelectionInput,
    weights: ProfileWeights,
  ): { winner: string; scoreA: number; scoreB: number; difference: number } {
    const scoreA = this.scoringEngine.calculateScore(engineA, input, weights).score;
    const scoreB = this.scoringEngine.calculateScore(engineB, input, weights).score;

    return {
      winner: scoreA >= scoreB ? engineA.metadata.engineId : engineB.metadata.engineId,
      scoreA,
      scoreB,
      difference: Math.abs(scoreA - scoreB),
    };
  }

  /**
   * Get score breakdown for engine
   */
  getScoreBreakdown(
    engine: EngineRegistration,
    input: SelectionInput,
    weights: ProfileWeights,
  ): {
    totalScore: number;
    factors: readonly ScoringFactor[];
    strengths: readonly string[];
    weaknesses: readonly string[];
  } {
    const { score, factors } = this.scoringEngine.calculateScore(engine, input, weights);

    const strengths = factors
      .filter((f) => f.score > 0.7)
      .map((f) => f.name);

    const weaknesses = factors
      .filter((f) => f.score < 0.3)
      .map((f) => f.name);

    return {
      totalScore: score,
      factors,
      strengths,
      weaknesses,
    };
  }

  /**
   * Generate selection reason
   */
  private generateReason(
    _engine: EngineRegistration,
    score: number,
    factors: readonly ScoringFactor[],
  ): string {
    const topFactors = [...factors]
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map((f) => f.name);

    return `Score ${(score * 100).toFixed(1)}% - Strong in ${topFactors.join(' and ')}`;
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultEngineRanking: EngineRanking | null = null;

export function getDefaultEngineRanking(): EngineRanking {
  if (!defaultEngineRanking) {
    defaultEngineRanking = new EngineRanking();
  }
  return defaultEngineRanking;
}

export function resetDefaultEngineRanking(): void {
  defaultEngineRanking = null;
}
