// ============================================================
// Routing Configuration
// Configurable settings for the Intelligent Auto-Routing Engine
// ============================================================

import type {
  RoutingConfig,
  RoutingMode,
  RoutingWeights,
  EnginePriorityConfig,
} from './RoutingTypes'


export const DEFAULT_ROUTING_WEIGHTS: RoutingWeights = {
  capability: 0.25,
  similarity: 0.30,
  performance: 0.15,
  availability: 0.15,
  benchmark: 0.10,
  load: 0.05,
}

export const DEFAULT_ENGINE_PRIORITIES: readonly EnginePriorityConfig[] = [
  { engineType: 'libreoffice', priority: 1, weight: 1.0 },
  { engineType: 'browser', priority: 2, weight: 0.9 },
  { engineType: 'microsoft', priority: 3, weight: 1.1 },
  { engineType: 'onlyoffice', priority: 4, weight: 0.95 },
  { engineType: 'cloud', priority: 5, weight: 0.85 },
]

export const DEFAULT_ROUTING_CONFIG: RoutingConfig = {
  mode: 'automatic',
  defaultEngine: 'libreoffice',
  fallbackEngine: 'browser',
  similarityThreshold: 0.85,
  maximumRuntimeMs: 60000,
  minimumConfidence: 0.7,
  enableBenchmarking: true,
  enableFallback: true,
  maxRetries: 2,
  weights: DEFAULT_ROUTING_WEIGHTS,
  enginePriorities: DEFAULT_ENGINE_PRIORITIES,
}

export function createRoutingConfig(
  overrides: Partial<RoutingConfig> = {}
): RoutingConfig {
  return {
    ...DEFAULT_ROUTING_CONFIG,
    ...overrides,
    weights: overrides.weights
      ? { ...DEFAULT_ROUTING_WEIGHTS, ...overrides.weights }
      : DEFAULT_ROUTING_WEIGHTS,
    enginePriorities: overrides.enginePriorities || DEFAULT_ENGINE_PRIORITIES,
  }
}

export function getModeConfig(mode: RoutingMode): Partial<RoutingConfig> {
  switch (mode) {
    case 'quality_priority':
      return {
        mode,
        similarityThreshold: 0.95,
        minimumConfidence: 0.8,
        weights: {
          ...DEFAULT_ROUTING_WEIGHTS,
          similarity: 0.45,
          performance: 0.05,
        },
      }

    case 'speed_priority':
      return {
        mode,
        similarityThreshold: 0.75,
        maximumRuntimeMs: 30000,
        weights: {
          ...DEFAULT_ROUTING_WEIGHTS,
          similarity: 0.10,
          performance: 0.40,
        },
      }

    case 'offline_only':
      return {
        mode,
        defaultEngine: 'browser',
        fallbackEngine: 'browser',
        weights: {
          ...DEFAULT_ROUTING_WEIGHTS,
          availability: 0.40,
        },
      }

    case 'enterprise_quality':
      return {
        mode,
        defaultEngine: 'libreoffice',
        fallbackEngine: 'microsoft',
        similarityThreshold: 0.98,
        minimumConfidence: 0.9,
        weights: {
          ...DEFAULT_ROUTING_WEIGHTS,
          similarity: 0.50,
          benchmark: 0.20,
        },
      }

    case 'manual_override':
      return {
        mode,
        minimumConfidence: 1.0,
      }

    case 'automatic':
    default:
      return { mode: 'automatic' }
  }
}

export function mergeRoutingConfig(
  base: RoutingConfig,
  overrides: Partial<Omit<RoutingConfig, 'weights'>> & { weights?: Partial<RoutingWeights> }
): RoutingConfig {
  return {
    ...base,
    ...overrides,
    weights: overrides.weights
      ? { ...base.weights, ...overrides.weights }
      : base.weights,
    enginePriorities: overrides.enginePriorities || base.enginePriorities,
  }
}
