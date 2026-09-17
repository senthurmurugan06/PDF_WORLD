/**
 * Engine Selector
 *
 * Public API for the Intelligent Engine Selector subsystem.
 */

import type {
  SelectionInput,
  SelectionResult,
  SelectionConfig,
  ConversionProfile,
  RankedEngine,
  EngineRegistration,
  UserPreferences,
  EngineHistoricalStats,
  SelectionEventType,
  SelectionEventListener,
  SupportedOperation,
} from './SelectionTypes';
import { SelectionEngine, getDefaultSelectionEngine } from './SelectionEngine';
import type { DocumentAnalysis } from '../analyzers/types';
import type { ComplexityResult } from '../complexityAnalyzer/ComplexityTypes';

// ── Engine Selector ─────────────────────────────────────────────

export class EngineSelector {
  private selectionEngine: SelectionEngine;

  constructor(selectionEngine?: SelectionEngine) {
    this.selectionEngine = selectionEngine || getDefaultSelectionEngine();
  }

  /**
   * Select the best engine for a document
   */
  async select(
    documentAnalysis: DocumentAnalysis,
    complexityResult: ComplexityResult,
    operation: SupportedOperation,
    profile: ConversionProfile = 'balanced',
    availableEngines: readonly EngineRegistration[],
    userPreferences?: UserPreferences,
  ): Promise<SelectionResult> {
    const input: SelectionInput = {
      documentAnalysis,
      complexityResult,
      operation,
      profile,
      systemResources: {
        availableMemoryMB: 2048,
        totalMemoryMB: 4096,
        cpuUsage: 0.3,
        activeJobs: 0,
        maxConcurrentJobs: 4,
        timestamp: new Date(),
      },
      userPreferences,
    };

    return this.selectionEngine.selectEngine(input, availableEngines);
  }

  /**
   * Select with full input
   */
  async selectWithInput(
    input: SelectionInput,
    availableEngines: readonly EngineRegistration[],
  ): Promise<SelectionResult> {
    return this.selectionEngine.selectEngine(input, availableEngines);
  }

  /**
   * Get engine ranking
   */
  getRanking(
    documentAnalysis: DocumentAnalysis,
    complexityResult: ComplexityResult,
    operation: SupportedOperation,
    profile: ConversionProfile,
    availableEngines: readonly EngineRegistration[],
  ): readonly RankedEngine[] {
    const input: SelectionInput = {
      documentAnalysis,
      complexityResult,
      operation,
      profile,
      systemResources: {
        availableMemoryMB: 2048,
        totalMemoryMB: 4096,
        cpuUsage: 0.3,
        activeJobs: 0,
        maxConcurrentJobs: 4,
        timestamp: new Date(),
      },
    };

    return this.selectionEngine.getRanking(input, availableEngines);
  }

  /**
   * Compare two engines
   */
  compare(
    engineA: EngineRegistration,
    engineB: EngineRegistration,
    documentAnalysis: DocumentAnalysis,
    complexityResult: ComplexityResult,
    operation: SupportedOperation,
    profile: ConversionProfile = 'balanced',
  ): { winner: string; scoreA: number; scoreB: number; difference: number } {
    const input: SelectionInput = {
      documentAnalysis,
      complexityResult,
      operation,
      profile,
      systemResources: {
        availableMemoryMB: 2048,
        totalMemoryMB: 4096,
        cpuUsage: 0.3,
        activeJobs: 0,
        maxConcurrentJobs: 4,
        timestamp: new Date(),
      },
    };

    return this.selectionEngine.compareEngines(engineA, engineB, input);
  }

  /**
   * Get available profiles
   */
  getProfiles(): readonly ConversionProfile[] {
    return this.selectionEngine.getAvailableProfiles();
  }

  /**
   * Get profile description
   */
  getProfileDescription(profile: ConversionProfile): string {
    return this.selectionEngine.getProfileDescription(profile);
  }

  /**
   * Subscribe to events
   */
  on(eventType: SelectionEventType, listener: SelectionEventListener): () => void {
    return this.selectionEngine.on(eventType, listener);
  }

  /**
   * Get historical stats
   */
  getHistoricalStats(engineId: string): EngineHistoricalStats | undefined {
    return this.selectionEngine.getHistoricalStats(engineId);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<SelectionConfig>): void {
    this.selectionEngine.updateConfig(config);
  }

  /**
   * Get configuration
   */
  getConfig(): SelectionConfig {
    return this.selectionEngine.getConfig();
  }

  /**
   * Enable logging
   */
  setLoggingEnabled(enabled: boolean): void {
    this.selectionEngine.setLoggingEnabled(enabled);
  }
}

// ── Quick Start Functions ───────────────────────────────────────

let defaultSelector: EngineSelector | null = null;

export function getDefaultSelector(): EngineSelector {
  if (!defaultSelector) {
    defaultSelector = new EngineSelector();
  }
  return defaultSelector;
}

export function resetDefaultSelector(): void {
  defaultSelector = null;
}

/**
 * Quick select function
 */
export async function selectEngine(
  documentAnalysis: DocumentAnalysis,
  complexityResult: ComplexityResult,
  operation: SupportedOperation,
  availableEngines: readonly EngineRegistration[],
  profile: ConversionProfile = 'balanced',
): Promise<SelectionResult> {
  const selector = getDefaultSelector();
  return selector.select(
    documentAnalysis,
    complexityResult,
    operation,
    profile,
    availableEngines,
  );
}
