// ============================================================
// Routing Events
// Event system for the Intelligent Auto-Routing Engine
// ============================================================

import type {
  RoutingEvent,
  RoutingEventType,
  EngineScore,
} from './RoutingTypes'

export type RoutingEventHandler = (event: RoutingEvent) => void

export class RoutingEventEmitter {
  private handlers = new Map<RoutingEventType, Set<RoutingEventHandler>>()
  private allHandlers: Set<RoutingEventHandler> = new Set()

  on(event: RoutingEventType, handler: RoutingEventHandler): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set())
    }
    this.handlers.get(event)!.add(handler)

    return () => {
      this.handlers.get(event)?.delete(handler)
    }
  }

  onAll(handler: RoutingEventHandler): () => void {
    this.allHandlers.add(handler)
    return () => {
      this.allHandlers.delete(handler)
    }
  }

  emit(event: RoutingEvent): void {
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

    for (const handler of this.allHandlers) {
      try {
        handler(event)
      } catch {
        // Swallow errors in event handlers
      }
    }
  }

  clear(): void {
    this.handlers.clear()
    this.allHandlers.clear()
  }

  handlerCount(event: RoutingEventType): number {
    return this.handlers.get(event)?.size || 0
  }

  totalHandlerCount(): number {
    let count = 0
    for (const handlers of this.handlers.values()) {
      count += handlers.size
    }
    count += this.allHandlers.size
    return count
  }

  emitRoutingStarted(requestId: string, documentType: string, operation: string): void {
    this.emit({
      type: 'RoutingStarted',
      requestId,
      timestamp: new Date(),
      data: { documentType, operation },
    })
  }

  emitRoutingCompleted(
    requestId: string,
    selectedEngine: string,
    confidence: number,
    processingTimeMs: number
  ): void {
    this.emit({
      type: 'RoutingCompleted',
      requestId,
      timestamp: new Date(),
      data: { selectedEngine, confidence, processingTimeMs },
    })
  }

  emitEngineSelected(
    requestId: string,
    engineId: string,
    engineType: string,
    score: number,
    reasons: readonly string[]
  ): void {
    this.emit({
      type: 'EngineSelected',
      requestId,
      timestamp: new Date(),
      data: { engineId, engineType, score, reasons },
    })
  }

  emitFallbackTriggered(
    requestId: string,
    fromEngine: string,
    toEngine: string,
    reason: string
  ): void {
    this.emit({
      type: 'FallbackTriggered',
      requestId,
      timestamp: new Date(),
      data: { fromEngine, toEngine, reason },
    })
  }

  emitRoutingFailed(requestId: string, error: string, engineScores: readonly EngineScore[]): void {
    this.emit({
      type: 'RoutingFailed',
      requestId,
      timestamp: new Date(),
      data: { error, engineScores },
    })
  }

  emitScoreCalculated(
    requestId: string,
    engineId: string,
    totalScore: number,
    breakdown: Record<string, number>
  ): void {
    this.emit({
      type: 'ScoreCalculated',
      requestId,
      timestamp: new Date(),
      data: { engineId, totalScore, breakdown },
    })
  }

  emitRuleApplied(requestId: string, ruleId: string, ruleName: string, engine: string): void {
    this.emit({
      type: 'RuleApplied',
      requestId,
      timestamp: new Date(),
      data: { ruleId, ruleName, engine },
    })
  }
}

export const routingEventEmitter = new RoutingEventEmitter()
