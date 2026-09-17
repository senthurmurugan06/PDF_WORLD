/**
 * Fallback Planner
 *
 * Creates fallback plans for engine selection.
 */

import type {
  EngineRegistration,
  FallbackPlan,
  RetryStrategy,
  SelectionConfig,
} from './SelectionTypes';
import { DEFAULT_SELECTION_CONFIG } from './SelectionTypes';

// ── Fallback Planner ────────────────────────────────────────────

export class FallbackPlanner {
  /**
   * Create a fallback plan from ranked engines
   */
  createPlan(
    rankedEngines: readonly EngineRegistration[],
    config: SelectionConfig = DEFAULT_SELECTION_CONFIG,
  ): FallbackPlan {
    // Get engines in order of preference
    const orderedEngines = this.orderEnginesByFallback(rankedEngines, config);

    return {
      primary: orderedEngines[0] || ({} as EngineRegistration),
      secondary: orderedEngines[1] || null,
      tertiary: orderedEngines[2] || null,
      emergency: orderedEngines[3] || null,
      retryStrategy: this.createRetryStrategy(config),
    };
  }

  /**
   * Order engines based on fallback configuration
   */
  private orderEnginesByFallback(
    engines: readonly EngineRegistration[],
    config: SelectionConfig,
  ): readonly EngineRegistration[] {
    // Start with engines in their ranked order
    const ordered = [...engines];

    // Sort by fallback order preference
    ordered.sort((a, b) => {
      const aIndex = config.fallbackOrder.indexOf(a.metadata.engineType as never);
      const bIndex = config.fallbackOrder.indexOf(b.metadata.engineType as never);

      // If both are in fallback order, use their order
      if (aIndex !== -1 && bIndex !== -1) {
        return aIndex - bIndex;
      }

      // If only one is in fallback order, prefer it
      if (aIndex !== -1) return -1;
      if (bIndex !== -1) return 1;

      // Neither is in fallback order, keep original ranking
      return 0;
    });

    return ordered;
  }

  /**
   * Create retry strategy
   */
  private createRetryStrategy(config: SelectionConfig): RetryStrategy {
    return {
      maxRetries: config.retryCount,
      retryDelayMs: 1000,
      backoffMultiplier: 2,
      timeoutMs: config.timeoutMs,
    };
  }

  /**
   * Get next engine in fallback chain
   */
  getNextEngine(
    plan: FallbackPlan,
    currentEngineId: string,
  ): EngineRegistration | null {
    if (plan.primary.metadata.engineId === currentEngineId) {
      return plan.secondary;
    }
    if (plan.secondary?.metadata.engineId === currentEngineId) {
      return plan.tertiary;
    }
    if (plan.tertiary?.metadata.engineId === currentEngineId) {
      return plan.emergency;
    }
    return null;
  }

  /**
   * Check if fallback is available
   */
  hasFallback(plan: FallbackPlan, currentEngineId: string): boolean {
    return this.getNextEngine(plan, currentEngineId) !== null;
  }

  /**
   * Get fallback chain as array
   */
  getChain(plan: FallbackPlan): readonly EngineRegistration[] {
    const chain: EngineRegistration[] = [plan.primary];
    if (plan.secondary) chain.push(plan.secondary);
    if (plan.tertiary) chain.push(plan.tertiary);
    if (plan.emergency) chain.push(plan.emergency);
    return chain;
  }

  /**
   * Get retry delay for attempt
   */
  getRetryDelay(plan: FallbackPlan, attempt: number): number {
    const { retryDelayMs, backoffMultiplier } = plan.retryStrategy;
    return Math.round(retryDelayMs * Math.pow(backoffMultiplier, attempt));
  }

  /**
   * Check if max retries exceeded
   */
  isMaxRetriesExceeded(plan: FallbackPlan, attempts: number): boolean {
    return attempts >= plan.retryStrategy.maxRetries;
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultFallbackPlanner: FallbackPlanner | null = null;

export function getDefaultFallbackPlanner(): FallbackPlanner {
  if (!defaultFallbackPlanner) {
    defaultFallbackPlanner = new FallbackPlanner();
  }
  return defaultFallbackPlanner;
}

export function resetDefaultFallbackPlanner(): void {
  defaultFallbackPlanner = null;
}
