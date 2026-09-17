// ============================================================
// Routing Strategy
// Strategy pattern for different routing modes
// ============================================================

import type {
  DocumentContext,
  EngineContext,
  EngineScore,
  RoutingConfig,
  RoutingStrategy,
} from './RoutingTypes'
import { EngineScorer } from './EngineScorer'

export class AutomaticStrategy implements RoutingStrategy {
  readonly name = 'automatic'
  readonly description = 'Automatic routing based on document analysis and engine capabilities'

  selectEngine(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[] {
    const scorer = new EngineScorer(config.weights)
    return scorer.calculateAllScores(documentContext, engineContexts, config)
  }
}

export class QualityPriorityStrategy implements RoutingStrategy {
  readonly name = 'quality_priority'
  readonly description = 'Prioritize output quality over speed'

  selectEngine(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[] {
    const qualityWeights = {
      ...config.weights,
      similarity: 0.45,
      performance: 0.05,
      benchmark: 0.15,
    }
    const scorer = new EngineScorer(qualityWeights)
    return scorer.calculateAllScores(documentContext, engineContexts, config)
  }
}

export class SpeedPriorityStrategy implements RoutingStrategy {
  readonly name = 'speed_priority'
  readonly description = 'Prioritize conversion speed over quality'

  selectEngine(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[] {
    const speedWeights = {
      ...config.weights,
      similarity: 0.10,
      performance: 0.40,
      load: 0.15,
    }
    const scorer = new EngineScorer(speedWeights)
    return scorer.calculateAllScores(documentContext, engineContexts, config)
  }
}

export class OfflineOnlyStrategy implements RoutingStrategy {
  readonly name = 'offline_only'
  readonly description = 'Only use local engines (Browser)'

  selectEngine(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[] {
    const offlineEngineContexts = engineContexts.filter(e => e.engineType === 'browser')

    if (offlineEngineContexts.length === 0) {
      return []
    }

    const offlineWeights = {
      ...config.weights,
      availability: 0.40,
      capability: 0.30,
      similarity: 0.15,
      performance: 0.10,
      benchmark: 0.05,
      load: 0.00,
    }
    const scorer = new EngineScorer(offlineWeights)
    return scorer.calculateAllScores(documentContext, offlineEngineContexts, config)
  }
}

export class EnterpriseQualityStrategy implements RoutingStrategy {
  readonly name = 'enterprise_quality'
  readonly description = 'Enterprise-grade quality with fallback'

  selectEngine(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[] {
    const enterpriseWeights = {
      ...config.weights,
      similarity: 0.50,
      benchmark: 0.20,
      capability: 0.15,
      availability: 0.10,
      performance: 0.05,
      load: 0.00,
    }
    const scorer = new EngineScorer(enterpriseWeights)
    return scorer.calculateAllScores(documentContext, engineContexts, config)
  }
}

export class ManualOverrideStrategy implements RoutingStrategy {
  readonly name = 'manual_override'
  readonly description = 'Use the preferred engine specified in config'

  selectEngine(
    documentContext: DocumentContext,
    engineContexts: readonly EngineContext[],
    config: RoutingConfig
  ): EngineScore[] {
    const preferredEngine = config.defaultEngine
    const preferredContext = engineContexts.find(e => e.engineType === preferredEngine)

    if (!preferredContext) {
      // Fall back to any available engine
      const scorer = new EngineScorer(config.weights)
      return scorer.calculateAllScores(documentContext, engineContexts, config)
    }

    const scorer = new EngineScorer(config.weights)
    const allScores = scorer.calculateAllScores(documentContext, engineContexts, config)

    // Boost the preferred engine score
    return allScores.map(score => {
      if (score.engineType === preferredEngine) {
        return {
          ...score,
          totalScore: score.totalScore * 1.5,
          confidence: Math.min(1, score.confidence * 1.2),
          reasons: [...score.reasons, 'Manual override: preferred engine'],
        }
      }
      return score
    }).sort((a, b) => b.totalScore - a.totalScore)
  }
}

export function createRoutingStrategy(mode: string): RoutingStrategy {
  switch (mode) {
    case 'quality_priority':
      return new QualityPriorityStrategy()
    case 'speed_priority':
      return new SpeedPriorityStrategy()
    case 'offline_only':
      return new OfflineOnlyStrategy()
    case 'enterprise_quality':
      return new EnterpriseQualityStrategy()
    case 'manual_override':
      return new ManualOverrideStrategy()
    case 'automatic':
    default:
      return new AutomaticStrategy()
  }
}
