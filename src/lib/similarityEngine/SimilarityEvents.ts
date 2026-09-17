/**
 * Similarity Events
 *
 * Event system for comparison lifecycle events.
 */

import type { ComparisonResult, QualityGrade } from './SimilarityTypes';

// ── Similarity Event Types ──────────────────────────────────────

export const SimilarityEventType = {
  STARTED: 'comparison.started',
  COMPLETED: 'comparison.completed',
  SIMILARITY_CALCULATED: 'similarity.calculated',
  SIMILARITY_BELOW_THRESHOLD: 'similarity.below_threshold',
  ENGINE_RECOMMENDATION: 'engine.recommendation',
} as const;

export type SimilarityEventType = typeof SimilarityEventType[keyof typeof SimilarityEventType];

export interface SimilarityEvent {
  readonly type: SimilarityEventType;
  readonly comparisonId: string;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

export type SimilarityEventHandler = (event: SimilarityEvent) => void;

// ── Similarity Event Publisher ──────────────────────────────────

export class SimilarityEventPublisher {
  private handlers: Map<SimilarityEventType, SimilarityEventHandler[]> = new Map();

  /**
   * Subscribe to similarity event
   */
  subscribe(type: SimilarityEventType, handler: SimilarityEventHandler): () => void {
    const handlers = this.handlers.get(type) ?? [];
    handlers.push(handler);
    this.handlers.set(type, handlers);

    return () => {
      const currentHandlers = this.handlers.get(type) ?? [];
      const index = currentHandlers.indexOf(handler);
      if (index > -1) {
        currentHandlers.splice(index, 1);
        this.handlers.set(type, currentHandlers);
      }
    };
  }

  /**
   * Unsubscribe from similarity event
   */
  unsubscribe(type: SimilarityEventType, handler: SimilarityEventHandler): void {
    const handlers = this.handlers.get(type) ?? [];
    const index = handlers.indexOf(handler);
    if (index > -1) {
      handlers.splice(index, 1);
      this.handlers.set(type, handlers);
    }
  }

  /**
   * Publish similarity event
   */
  publish(event: SimilarityEvent): void {
    const handlers = this.handlers.get(event.type) ?? [];
    for (const handler of handlers) {
      try {
        handler(event);
      } catch (error) {
        console.error(`Error in similarity event handler: ${error}`);
      }
    }
  }

  /**
   * Publish comparison started event
   */
  publishStarted(comparisonId: string, originalFileId: string, convertedFileId: string): void {
    this.publish({
      type: SimilarityEventType.STARTED,
      comparisonId,
      timestamp: new Date(),
      data: { originalFileId, convertedFileId },
    });
  }

  /**
   * Publish comparison completed event
   */
  publishCompleted(result: ComparisonResult): void {
    this.publish({
      type: SimilarityEventType.COMPLETED,
      comparisonId: result.comparisonId,
      timestamp: new Date(),
      data: {
        status: result.status,
        overallSimilarity: result.overallSimilarity,
        qualityGrade: result.qualityGrade,
      },
    });
  }

  /**
   * Publish similarity calculated event
   */
  publishSimilarityCalculated(comparisonId: string, similarity: number, grade: QualityGrade): void {
    this.publish({
      type: SimilarityEventType.SIMILARITY_CALCULATED,
      comparisonId,
      timestamp: new Date(),
      data: { similarity, grade },
    });
  }

  /**
   * Publish similarity below threshold event
   */
  publishSimilarityBelowThreshold(comparisonId: string, similarity: number, threshold: number): void {
    this.publish({
      type: SimilarityEventType.SIMILARITY_BELOW_THRESHOLD,
      comparisonId,
      timestamp: new Date(),
      data: { similarity, threshold },
    });
  }

  /**
   * Publish engine recommendation event
   */
  publishEngineRecommendation(comparisonId: string, engine: string, reason: string): void {
    this.publish({
      type: SimilarityEventType.ENGINE_RECOMMENDATION,
      comparisonId,
      timestamp: new Date(),
      data: { engine, reason },
    });
  }

  /**
   * Clear all handlers
   */
  clearAll(): void {
    this.handlers.clear();
  }
}
