// ============================================================
// Feature Events
// Event system for Feature Detection Engine
// ============================================================

import type {
  OfficeDocumentType,
  EngineRecommendation,
  DetectedFeature,
  ComplexityLevel,
} from "./FeatureTypes"

export interface FeatureEvent {
  readonly type: string
  readonly timestamp: Date
  readonly documentType: OfficeDocumentType
  readonly data: Record<string, unknown>
}

export interface DocumentAnalyzedEvent extends FeatureEvent {
  readonly type: "DocumentAnalyzed"
  readonly data: {
    readonly fileName: string
    readonly fileSize: number
    readonly documentType: OfficeDocumentType
    readonly analysisTime: number
    readonly featureCount: number
  }
}

export interface FeaturesDetectedEvent extends FeatureEvent {
  readonly type: "FeaturesDetected"
  readonly data: {
    readonly features: readonly DetectedFeature[]
    readonly supportedCount: number
    readonly unsupportedCount: number
  }
}

export interface ComplexityCalculatedEvent extends FeatureEvent {
  readonly type: "ComplexityCalculated"
  readonly data: {
    readonly level: ComplexityLevel
    readonly score: number
    readonly estimatedMemoryMB: number
    readonly estimatedRuntimeMs: number
  }
}

export interface EngineRecommendedEvent extends FeatureEvent {
  readonly type: "EngineRecommended"
  readonly data: {
    readonly engine: EngineRecommendation
    readonly confidence: number
    readonly reason: string
  }
}

export interface UnsupportedFeaturesDetectedEvent extends FeatureEvent {
  readonly type: "UnsupportedFeaturesDetected"
  readonly data: {
    readonly features: readonly string[]
    readonly severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
    readonly impact: string
  }
}

export type FeatureEventData =
  | DocumentAnalyzedEvent
  | FeaturesDetectedEvent
  | ComplexityCalculatedEvent
  | EngineRecommendedEvent
  | UnsupportedFeaturesDetectedEvent

export type FeatureEventHandler = (event: FeatureEventData) => void

export class FeatureEventEmitter {
  private readonly handlers: Map<string, Set<FeatureEventHandler>> = new Map()

  /**
   * Subscribe to an event
   */
  on(event: string, handler: FeatureEventHandler): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set())
    }
    this.handlers.get(event)!.add(handler)

    return () => {
      this.handlers.get(event)?.delete(handler)
    }
  }

  /**
   * Subscribe to all events
   */
  onAll(handler: FeatureEventHandler): () => void {
    const unsubscribes: Array<() => void> = []
    const events = [
      "DocumentAnalyzed",
      "FeaturesDetected",
      "ComplexityCalculated",
      "EngineRecommended",
      "UnsupportedFeaturesDetected",
    ]
    for (const event of events) {
      unsubscribes.push(this.on(event, handler))
    }
    return () => {
      for (const unsub of unsubscribes) unsub()
    }
  }

  /**
   * Emit an event
   */
  emit(event: FeatureEventData): void {
    const handlers = this.handlers.get(event.type)
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(event)
        } catch {
          // Swallow errors in event handlers
        }
      }
    }
  }

  /**
   * Remove all handlers
   */
  clear(): void {
    this.handlers.clear()
  }

  /**
   * Get handler count for an event
   */
  handlerCount(event: string): number {
    return this.handlers.get(event)?.size || 0
  }
}
