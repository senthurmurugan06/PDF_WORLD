/**
 * Storage Events
 *
 * Event system for storage operations.
 */

import type { StorageEvent, StorageEventType } from './StorageTypes';

// ── Event Emitter ───────────────────────────────────────────────

export type StorageEventListener = (event: StorageEvent) => void;

export class StorageEventEmitter {
  private listeners: Map<StorageEventType, Set<StorageEventListener>> = new Map();
  private allListeners: Set<StorageEventListener> = new Set();
  private eventHistory: StorageEvent[] = [];
  private maxHistorySize = 1000;

  /**
   * Subscribe to event type
   */
  on(type: StorageEventType, listener: StorageEventListener): () => void {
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
  onAny(listener: StorageEventListener): () => void {
    this.allListeners.add(listener);

    return () => {
      this.allListeners.delete(listener);
    };
  }

  /**
   * Emit event
   */
  emit(event: StorageEvent): void {
    // Store in history
    this.eventHistory.push(event);
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }

    // Notify type-specific listeners
    const typeListeners = this.listeners.get(event.type);
    if (typeListeners) {
      for (const listener of typeListeners) {
        try {
          listener(event);
        } catch {
          // Error in listener
        }
      }
    }

    // Notify all-event listeners
    for (const listener of this.allListeners) {
      try {
        listener(event);
      } catch {
        // Error in listener
      }
    }
  }

  /**
   * Get event history
   */
  getHistory(type?: StorageEventType, limit: number = 100): readonly StorageEvent[] {
    let history = this.eventHistory;
    if (type) {
      history = history.filter(e => e.type === type);
    }
    return history.slice(-limit);
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Get listener count
   */
  getListenerCount(type?: StorageEventType): number {
    if (type) {
      return this.listeners.get(type)?.size ?? 0;
    }
    let count = 0;
    for (const listeners of this.listeners.values()) {
      count += listeners.size;
    }
    return count + this.allListeners.size;
  }

  /**
   * Remove all listeners
   */
  removeAllListeners(): void {
    this.listeners.clear();
    this.allListeners.clear();
  }
}

// ── Event Factories ─────────────────────────────────────────────

/**
 * Create file stored event
 */
export function createFileStoredEvent(
  fileId: string,
  jobId: string | null,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'file_stored',
    fileId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create file deleted event
 */
export function createFileDeletedEvent(
  fileId: string,
  jobId: string | null,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'file_deleted',
    fileId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create file moved event
 */
export function createFileMovedEvent(
  fileId: string,
  jobId: string | null,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'file_moved',
    fileId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create file retrieved event
 */
export function createFileRetrievedEvent(
  fileId: string,
  jobId: string | null,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'file_retrieved',
    fileId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create file archived event
 */
export function createFileArchivedEvent(
  fileId: string,
  jobId: string | null,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'file_archived',
    fileId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create download started event
 */
export function createDownloadStartedEvent(
  fileId: string,
  jobId: string | null,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'download_started',
    fileId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create download completed event
 */
export function createDownloadCompletedEvent(
  fileId: string,
  jobId: string | null,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'download_completed',
    fileId,
    jobId,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create cleanup started event
 */
export function createCleanupStartedEvent(
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'cleanup_started',
    fileId: '',
    jobId: null,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create cleanup completed event
 */
export function createCleanupCompletedEvent(
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'cleanup_completed',
    fileId: '',
    jobId: null,
    timestamp: new Date(),
    data,
  };
}

/**
 * Create error occurred event
 */
export function createErrorOccurredEvent(
  fileId: string,
  jobId: string | null,
  error: string,
  data: Record<string, unknown> = {}
): StorageEvent {
  return {
    type: 'error_occurred',
    fileId,
    jobId,
    timestamp: new Date(),
    data: { error, ...data },
  };
}

/**
 * Format storage event
 */
export function formatStorageEvent(event: StorageEvent): string {
  return `[${event.timestamp.toISOString()}] ${event.type}: ${event.fileId || 'N/A'}`;
}
