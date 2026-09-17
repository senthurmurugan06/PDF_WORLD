/**
 * Engine Events
 *
 * Event system for publishing and subscribing to registry changes.
 */

import type {
  RegistryEvent,
  RegistryEventType,
  RegistryEventListener,
} from './RegistryTypes';

// ── Event Emitter ───────────────────────────────────────────────

export class EngineEventEmitter {
  private listeners: Map<RegistryEventType, Set<RegistryEventListener>> = new Map();
  private allListeners: Set<RegistryEventListener> = new Set();

  /**
   * Subscribe to a specific event type
   */
  on(type: RegistryEventType, listener: RegistryEventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);

    // Return unsubscribe function
    return () => {
      this.listeners.get(type)?.delete(listener);
    };
  }

  /**
   * Subscribe to all events
   */
  onAll(listener: RegistryEventListener): () => void {
    this.allListeners.add(listener);

    // Return unsubscribe function
    return () => {
      this.allListeners.delete(listener);
    };
  }

  /**
   * Unsubscribe from a specific event type
   */
  off(type: RegistryEventType, listener: RegistryEventListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  /**
   * Unsubscribe from all events
   */
  offAll(): void {
    this.listeners.clear();
    this.allListeners.clear();
  }

  /**
   * Emit an event
   */
  emit(event: RegistryEvent): void {
    // Notify type-specific listeners
    const typeListeners = this.listeners.get(event.type);
    if (typeListeners) {
      for (const listener of typeListeners) {
        try {
          listener(event);
        } catch (error) {
          console.error(`[EngineEvents] Error in listener for ${event.type}:`, error);
        }
      }
    }

    // Notify all-event listeners
    for (const listener of this.allListeners) {
      try {
        listener(event);
      } catch (error) {
        console.error(`[EngineEvents] Error in all-event listener:`, error);
      }
    }
  }

  /**
   * Get listener count for a specific event type
   */
  getListenerCount(type: RegistryEventType): number {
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
   * Remove all listeners
   */
  clear(): void {
    this.listeners.clear();
    this.allListeners.clear();
  }
}

// ── Event Factory ───────────────────────────────────────────────

export function createRegistryEvent(
  type: RegistryEventType,
  engineId: string,
  data?: Record<string, unknown>,
): RegistryEvent {
  return {
    type,
    engineId,
    timestamp: new Date(),
    data,
  };
}

// ── Event Types ─────────────────────────────────────────────────

export const REGISTRY_EVENTS = {
  ENGINE_REGISTERED: 'engine_registered' as const,
  ENGINE_UPDATED: 'engine_updated' as const,
  ENGINE_DISABLED: 'engine_disabled' as const,
  ENGINE_ENABLED: 'engine_enabled' as const,
  HEALTH_CHANGED: 'health_changed' as const,
  CAPABILITIES_CHANGED: 'capabilities_changed' as const,
} as const;

// ── Event Descriptions ──────────────────────────────────────────

export const EVENT_DESCRIPTIONS: Record<RegistryEventType, string> = {
  engine_registered: 'A new engine has been registered',
  engine_updated: 'Engine configuration has been updated',
  engine_disabled: 'Engine has been disabled',
  engine_enabled: 'Engine has been enabled',
  health_changed: 'Engine health status has changed',
  capabilities_changed: 'Engine capabilities have changed',
};

// ── Default Event Emitter Instance ──────────────────────────────

let defaultEmitter: EngineEventEmitter | null = null;

export function getDefaultEventEmitter(): EngineEventEmitter {
  if (!defaultEmitter) {
    defaultEmitter = new EngineEventEmitter();
  }
  return defaultEmitter;
}

export function resetDefaultEventEmitter(): void {
  if (defaultEmitter) {
    defaultEmitter.clear();
    defaultEmitter = null;
  }
}
