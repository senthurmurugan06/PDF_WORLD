/**
 * Selection Engine
 *
 * Main orchestrator for engine selection process.
 */

import type {
  SelectionInput,
  SelectionResult,
  SelectionConfig,
  ConversionProfile,
  EngineRegistration,
  RankedEngine,
  EngineHistoricalStats,
  SelectionEventType,
  SelectionEventListener,
} from './SelectionTypes';
import { DEFAULT_SELECTION_CONFIG } from './SelectionTypes';
import { DecisionEngine } from './DecisionEngine';
import { EngineRanking } from './EngineRanking';
import { ProfileManager } from './ProfileManager';
import { ResourceMonitor } from './ResourceMonitor';
import { SelectionEventEmitter, createSelectionEvent } from './SelectionEvents';
import { SelectionLogger } from './SelectionLogger';

// ── Selection Engine ────────────────────────────────────────────

export class SelectionEngine {
  private decisionEngine: DecisionEngine;
  private engineRanking: EngineRanking;
  private profileManager: ProfileManager;
  private resourceMonitor: ResourceMonitor;
  private eventEmitter: SelectionEventEmitter;
  private logger: SelectionLogger;
  private config: SelectionConfig;
  private historicalStats: Map<string, EngineHistoricalStats> = new Map();

  constructor(config?: Partial<SelectionConfig>) {
    this.config = { ...DEFAULT_SELECTION_CONFIG, ...config };
    this.decisionEngine = new DecisionEngine(this.config);
    this.engineRanking = new EngineRanking();
    this.profileManager = new ProfileManager();
    this.resourceMonitor = new ResourceMonitor();
    this.eventEmitter = new SelectionEventEmitter();
    this.logger = new SelectionLogger();
  }

  /**
   * Select the best engine for a document
   */
  async selectEngine(
    input: SelectionInput,
    availableEngines: readonly EngineRegistration[],
  ): Promise<SelectionResult> {
    this.logger.info(`Starting engine selection for ${input.documentAnalysis.fileName}`);
    this.logger.debug(`Operation: ${input.operation}, Profile: ${input.profile}`);

    try {
      // 1. Get system resources
      const resources = input.systemResources || this.resourceMonitor.getSystemResourcesSync();

      // 2. Enrich input with resources
      const enrichedInput: SelectionInput = {
        ...input,
        systemResources: resources,
      };

      // 3. Make decision
      const result = await this.decisionEngine.decide(enrichedInput, availableEngines);

      // 4. Log result
      this.logger.logSelectionResult(result);

      // 5. Log warnings
      if (result.warnings.length > 0) {
        this.logger.logWarnings(result.warnings);
      }

      // 6. Emit event
      this.eventEmitter.emit(
        createSelectionEvent('engine_selected', result.selectedEngine.metadata.engineId, {
          score: result.selectionScore,
          reason: result.selectionReason,
          profile: input.profile,
        }),
      );

      // 7. Update historical stats
      this.updateHistoricalStats(result);

      return result;
    } catch (error) {
      this.logger.error(`Selection failed: ${error}`);
      this.eventEmitter.emit(
        createSelectionEvent('selection_failed', '', { error: String(error) }),
      );
      throw error;
    }
  }

  /**
   * Select engine with default profile
   */
  async selectWithDefaults(
    input: Omit<SelectionInput, 'profile' | 'systemResources'>,
    availableEngines: readonly EngineRegistration[],
    profile: ConversionProfile = 'balanced',
  ): Promise<SelectionResult> {
    const resources = this.resourceMonitor.getSystemResourcesSync();

    return this.selectEngine(
      {
        ...input,
        profile,
        systemResources: resources,
      },
      availableEngines,
    );
  }

  /**
   * Get ranking for all engines
   */
  getRanking(
    input: SelectionInput,
    availableEngines: readonly EngineRegistration[],
  ): readonly RankedEngine[] {
    const weights = this.profileManager.getWeights(input.profile);
    return this.engineRanking.rank(availableEngines, input, weights);
  }

  /**
   * Compare two engines
   */
  compareEngines(
    engineA: EngineRegistration,
    engineB: EngineRegistration,
    input: SelectionInput,
  ): { winner: string; scoreA: number; scoreB: number; difference: number } {
    const weights = this.profileManager.getWeights(input.profile);
    return this.engineRanking.compare(engineA, engineB, input, weights);
  }

  /**
   * Get available profiles
   */
  getAvailableProfiles(): readonly ConversionProfile[] {
    return this.profileManager.getAvailableProfiles();
  }

  /**
   * Get profile description
   */
  getProfileDescription(profile: ConversionProfile): string {
    return this.profileManager.getProfileDescription(profile);
  }

  /**
   * Subscribe to selection events
   */
  on(eventType: SelectionEventType, listener: SelectionEventListener): () => void {
    return this.eventEmitter.on(eventType, listener);
  }

  /**
   * Subscribe to all events
   */
  onAll(listener: SelectionEventListener): () => void {
    return this.eventEmitter.onAll(listener);
  }

  /**
   * Get logger instance
   */
  getLogger(): SelectionLogger {
    return this.logger;
  }

  /**
   * Enable or disable logging
   */
  setLoggingEnabled(enabled: boolean): void {
    this.logger.setEnabled(enabled);
  }

  /**
   * Get historical stats for engine
   */
  getHistoricalStats(engineId: string): EngineHistoricalStats | undefined {
    return this.historicalStats.get(engineId);
  }

  /**
   * Get all historical stats
   */
  getAllHistoricalStats(): readonly EngineHistoricalStats[] {
    return Array.from(this.historicalStats.values());
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<SelectionConfig>): void {
    this.config = { ...this.config, ...config };
    this.decisionEngine = new DecisionEngine(this.config);
  }

  /**
   * Get current configuration
   */
  getConfig(): SelectionConfig {
    return { ...this.config };
  }

  // ── Private Methods ─────────────────────────────────────────────

  private updateHistoricalStats(result: SelectionResult): void {
    const engineId = result.selectedEngine.metadata.engineId;
    const existing = this.historicalStats.get(engineId);

    if (existing) {
      this.historicalStats.set(engineId, {
        ...existing,
        totalJobs: existing.totalJobs + 1,
        successCount: existing.successCount + 1,
        successRate: (existing.successCount + 1) / (existing.totalJobs + 1),
        lastUsed: new Date(),
      });
    } else {
      this.historicalStats.set(engineId, {
        engineId,
        totalJobs: 1,
        successCount: 1,
        failureCount: 0,
        successRate: 1,
        averageProcessingTimeMs: result.estimatedConversionTime,
        averageQualityScore: result.expectedQuality,
        averageSimilarityScore: result.expectedLayoutFidelity,
        retryCount: 0,
        averageMemoryUsageMB: result.estimatedMemory,
        averageCPUUsage: 0.5,
        lastUsed: new Date(),
      });
    }
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultSelectionEngine: SelectionEngine | null = null;

export function getDefaultSelectionEngine(): SelectionEngine {
  if (!defaultSelectionEngine) {
    defaultSelectionEngine = new SelectionEngine();
  }
  return defaultSelectionEngine;
}

export function resetDefaultSelectionEngine(): void {
  defaultSelectionEngine = null;
}
