/**
 * Selection Events
 *
 * Event system for publishing and subscribing to selection events.
 */

import type {
  SelectionEvent,
  SelectionEventType,
  SelectionEventListener,
} from './SelectionTypes';

// ── Event Emitter ───────────────────────────────────────────────

export class SelectionEventEmitter {
  private listeners: Map<SelectionEventType, Set<SelectionEventListener>> = new Map();
  private allListeners: Set<SelectionEventListener> = new Set();

  /**
   * Subscribe to a specific event type
   */
  on(type: SelectionEventType, listener: SelectionEventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);

    return () => {
      this.listeners.get(type)?.delete(listener);
    };
  }

  /**
   * Subscribe to all events
   */
  onAll(listener: SelectionEventListener): () => void {
    this.allListeners.add(listener);

    return () => {
      this.allListeners.delete(listener);
    };
  }

  /**
   * Emit an event
   */
  emit(event: SelectionEvent): void {
    // Notify type-specific listeners
    const typeListeners = this.listeners.get(event.type);
    if (typeListeners) {
      for (const listener of typeListeners) {
        try {
          listener(event);
        } catch (error) {
          console.error(`[SelectionEvents] Error in listener for ${event.type}:`, error);
        }
      }
    }

    // Notify all-event listeners
    for (const listener of this.allListeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('[SelectionEvents] Error in all-event listener:', error);
      }
    }
  }

  /**
   * Get listener count
   */
  getListenerCount(type: SelectionEventType): number {
    return this.listeners.get(type)?.size || 0;
  }

  /**
   * Get total listener count
   */
  getTotalListenerCount(): number {
    let count = 0;
    for (const listeners of this.listeners.values()) {
      count += listeners.size;
    }
    count += this.allListeners.size;
    return count;
  }

  /**
   * Clear all listeners
   */
  clear(): void {
    this.listeners.clear();
    this.allListeners.clear();
  }
}

// ── Event Factory ───────────────────────────────────────────────

export function createSelectionEvent(
  type: SelectionEventType,
  engineId: string,
  data?: Record<string, unknown>,
): SelectionEvent {
  return {
    type,
    engineId,
    timestamp: new Date(),
    data,
  };
}

// ── Event Types ─────────────────────────────────────────────────

export const SELECTION_EVENTS = {
  ENGINE_SELECTED: 'engine_selected' as const,
  ENGINE_REJECTED: 'engine_rejected' as const,
  FALLBACK_STARTED: 'fallback_started' as const,
  FALLBACK_COMPLETED: 'fallback_completed' as const,
  SELECTION_FAILED: 'selection_failed' as const,
  QUALITY_THRESHOLD_EXCEEDED: 'quality_threshold_exceeded' as const,
} as const;

// ── Event Descriptions ──────────────────────────────────────────

export const EVENT_DESCRIPTIONS: Record<SelectionEventType, string> = {
  engine_selected: 'Engine selected for conversion',
  engine_rejected: 'Engine rejected during selection',
  fallback_started: 'Fallback to next engine started',
  fallback_completed: 'Fallback completed successfully',
  selection_failed: 'Selection process failed',
  quality_threshold_exceeded: 'Quality threshold not met',
};
