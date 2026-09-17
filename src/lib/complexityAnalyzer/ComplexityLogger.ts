/**
 * Complexity Logger
 *
 * Logs complexity analysis results for debugging and monitoring.
 */

import type {
  ComplexityResult,
  ComplexityLogEntry,
  ComplexityLevel,
} from './ComplexityTypes';
import type { ConversionEngineType } from '../analyzers/types';

export class ComplexityLogger {
  private readonly enabled: boolean;
  private readonly logs: ComplexityLogEntry[] = [];

  constructor(enabled = false) {
    this.enabled = enabled;
  }

  /**
   * Log a complexity analysis result
   */
  log(
    fileName: string,
    result: ComplexityResult,
    detectedFeatures: readonly string[],
  ): void {
    const entry: ComplexityLogEntry = {
      timestamp: new Date(),
      fileName,
      complexityScore: result.complexityScore,
      complexityLevel: result.complexityLevel,
      recommendedEngine: result.recommendedEngine,
      detectedFeatures,
      estimatedResources: {
        memoryMB: result.estimatedMemory,
        cpuLevel: result.estimatedCPU,
        diskMB: 0,
        networkRequired: false,
        estimatedTimeMs: result.estimatedConversionTime,
      },
      analysisDurationMs: result.analysisDurationMs,
    };

    this.logs.push(entry);

    if (this.enabled) {
      this.consoleLog(entry);
    }
  }

  /**
   * Get all logged entries
   */
  getLogs(): readonly ComplexityLogEntry[] {
    return this.logs;
  }

  /**
   * Get logs for a specific file
   */
  getLogsForFile(fileName: string): readonly ComplexityLogEntry[] {
    return this.logs.filter((l) => l.fileName === fileName);
  }

  /**
   * Clear all logs
   */
  clear(): void {
    this.logs.length = 0;
  }

  /**
   * Get summary statistics
   */
  getSummary(): {
    totalAnalyses: number;
    averageScore: number;
    levelDistribution: Record<ComplexityLevel, number>;
    engineDistribution: Record<ConversionEngineType, number>;
  } {
    const total = this.logs.length;
    if (total === 0) {
      return {
        totalAnalyses: 0,
        averageScore: 0,
        levelDistribution: {
          very_simple: 0,
          simple: 0,
          medium: 0,
          complex: 0,
          very_complex: 0,
          enterprise: 0,
        },
        engineDistribution: {
          client: 0,
          local: 0,
          cloud: 0,
          enterprise: 0,
        },
      };
    }

    const avgScore = this.logs.reduce((sum, l) => sum + l.complexityScore, 0) / total;

    const levelDist: Record<ComplexityLevel, number> = {
      very_simple: 0,
      simple: 0,
      medium: 0,
      complex: 0,
      very_complex: 0,
      enterprise: 0,
    };

    const engineDist: Record<ConversionEngineType, number> = {
      client: 0,
      local: 0,
      cloud: 0,
      enterprise: 0,
    };

    for (const log of this.logs) {
      levelDist[log.complexityLevel]++;
      engineDist[log.recommendedEngine]++;
    }

    return {
      totalAnalyses: total,
      averageScore: Math.round(avgScore * 10) / 10,
      levelDistribution: levelDist,
      engineDistribution: engineDist,
    };
  }

  private consoleLog(entry: ComplexityLogEntry): void {
    console.log(`[ComplexityAnalyzer] ${entry.fileName}:`, {
      score: entry.complexityScore,
      level: entry.complexityLevel,
      engine: entry.recommendedEngine,
      features: entry.detectedFeatures.length,
      duration: `${entry.analysisDurationMs}ms`,
    });
  }
}
