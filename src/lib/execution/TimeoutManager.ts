/**
 * Timeout Manager
 *
 * Manages execution timeouts including worker, execution, stage, and storage timeouts.
 */

import type { TimeoutConfiguration, TimeoutEntry } from './ExecutionTypes';

// ── Timeout Manager ─────────────────────────────────────────────

export class TimeoutManager {
  private timeouts: Map<string, TimeoutEntry[]> = new Map();
  private timeoutTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private config: TimeoutConfiguration;

  constructor(config?: Partial<TimeoutConfiguration>) {
    this.config = {
      workerTimeoutMs: config?.workerTimeoutMs ?? 60000, // 1 minute
      executionTimeoutMs: config?.executionTimeoutMs ?? 300000, // 5 minutes
      stageTimeoutMs: config?.stageTimeoutMs ?? 120000, // 2 minutes
      storageTimeoutMs: config?.storageTimeoutMs ?? 60000, // 1 minute
      validationTimeoutMs: config?.validationTimeoutMs ?? 60000, // 1 minute
    };
  }

  /**
   * Start timeout
   */
  startTimeout(
    executionId: string,
    timeoutType: string,
    timeoutMs: number,
    onTimeout: () => void
  ): TimeoutEntry {
    const now = new Date();
    const entry: TimeoutEntry = {
      executionId,
      timeoutType,
      timeoutMs,
      startedAt: now,
      expiresAt: new Date(now.getTime() + timeoutMs),
    };

    // Store entry
    const entries = this.timeouts.get(executionId) ?? [];
    entries.push(entry);
    this.timeouts.set(executionId, entries);

    // Start timer
    const timerKey = `${executionId}-${timeoutType}`;
    const timer = setTimeout(() => {
      this.timeoutTimers.delete(timerKey);
      onTimeout();
    }, timeoutMs);

    this.timeoutTimers.set(timerKey, timer);

    return entry;
  }

  /**
   * Cancel timeout
   */
  cancelTimeout(executionId: string, timeoutType: string): boolean {
    const timerKey = `${executionId}-${timeoutType}`;
    const timer = this.timeoutTimers.get(timerKey);
    if (!timer) return false;

    clearTimeout(timer);
    this.timeoutTimers.delete(timerKey);
    return true;
  }

  /**
   * Cancel all timeouts
   */
  cancelAllTimeouts(executionId: string): number {
    let cancelledCount = 0;
    const entries = this.timeouts.get(executionId) ?? [];

    for (const entry of entries) {
      if (this.cancelTimeout(executionId, entry.timeoutType)) {
        cancelledCount++;
      }
    }

    return cancelledCount;
  }

  /**
   * Check if timed out
   */
  isTimedOut(executionId: string, timeoutType: string): boolean {
    const entries = this.timeouts.get(executionId) ?? [];
    const entry = entries.find(e => e.timeoutType === timeoutType);
    if (!entry) return false;
    return new Date() > entry.expiresAt;
  }

  /**
   * Get timeout entry
   */
  getTimeoutEntry(executionId: string, timeoutType: string): TimeoutEntry | null {
    const entries = this.timeouts.get(executionId) ?? [];
    return entries.find(e => e.timeoutType === timeoutType) ?? null;
  }

  /**
   * Get all timeouts
   */
  getTimeouts(executionId: string): readonly TimeoutEntry[] {
    return this.timeouts.get(executionId) ?? [];
  }

  /**
   * Get remaining time
   */
  getRemainingTime(executionId: string, timeoutType: string): number {
    const entry = this.getTimeoutEntry(executionId, timeoutType);
    if (!entry) return Infinity;
    return Math.max(0, entry.expiresAt.getTime() - Date.now());
  }

  /**
   * Clear timeouts
   */
  clearTimeouts(executionId: string): void {
    this.cancelAllTimeouts(executionId);
    this.timeouts.delete(executionId);
  }

  /**
   * Clear all timeouts
   */
  clearAllTimeouts(): void {
    for (const timer of this.timeoutTimers.values()) {
      clearTimeout(timer);
    }
    this.timeoutTimers.clear();
    this.timeouts.clear();
  }

  /**
   * Get configuration
   */
  getConfiguration(): TimeoutConfiguration {
    return { ...this.config };
  }

  /**
   * Get timeout statistics
   */
  getTimeoutStatistics(): {
    totalTimeouts: number;
    timeoutsByType: Record<string, number>;
    activeTimeouts: number;
  } {
    let totalTimeouts = 0;
    const timeoutsByType: Record<string, number> = {};
    let activeTimeouts = 0;

    for (const entries of this.timeouts.values()) {
      for (const entry of entries) {
        totalTimeouts++;
        timeoutsByType[entry.timeoutType] = (timeoutsByType[entry.timeoutType] ?? 0) + 1;
        if (new Date() <= entry.expiresAt) {
          activeTimeouts++;
        }
      }
    }

    return {
      totalTimeouts,
      timeoutsByType,
      activeTimeouts,
    };
  }

  /**
   * Format timeout entry
   */
  formatTimeoutEntry(entry: TimeoutEntry): string {
    const remaining = Math.max(0, entry.expiresAt.getTime() - Date.now());
    return [
      `Type: ${entry.timeoutType}`,
      `Timeout: ${entry.timeoutMs}ms`,
      `Started: ${entry.startedAt.toISOString()}`,
      `Expires: ${entry.expiresAt.toISOString()}`,
      `Remaining: ${remaining}ms`,
    ].join('\n');
  }
}
