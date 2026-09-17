/**
 * Cancellation Manager
 *
 * Handles execution cancellation including graceful and immediate cancellation.
 */

import type { CancellationToken } from './ExecutionTypes';

// ── Cancellation Manager ────────────────────────────────────────

export class CancellationManager {
  private cancellationTokens: Map<string, CancellationToken> = new Map();
  private cancellationCallbacks: Map<string, Array<() => void>> = new Map();

  /**
   * Create cancellation token
   */
  createToken(executionId: string): CancellationToken {
    const token: CancellationToken = {
      isCancelled: false,
      reason: null,
      cancelledAt: null,
      cancelledBy: null,
    };

    this.cancellationTokens.set(executionId, token);
    return token;
  }

  /**
   * Cancel execution
   */
  cancel(executionId: string, reason: string, cancelledBy: string): CancellationToken | null {
    const existingToken = this.cancellationTokens.get(executionId);
    if (!existingToken || existingToken.isCancelled) return null;

    const cancelledToken: CancellationToken = {
      isCancelled: true,
      reason,
      cancelledAt: new Date(),
      cancelledBy,
    };

    this.cancellationTokens.set(executionId, cancelledToken);

    // Trigger callbacks
    const callbacks = this.cancellationCallbacks.get(executionId) ?? [];
    for (const callback of callbacks) {
      try {
        callback();
      } catch {
        // Error in callback
      }
    }

    return cancelledToken;
  }

  /**
   * Get token
   */
  getToken(executionId: string): CancellationToken | null {
    return this.cancellationTokens.get(executionId) ?? null;
  }

  /**
   * Check if cancelled
   */
  isCancelled(executionId: string): boolean {
    const token = this.cancellationTokens.get(executionId);
    return token?.isCancelled ?? false;
  }

  /**
   * Register cancellation callback
   */
  onCancellation(executionId: string, callback: () => void): () => void {
    const callbacks = this.cancellationCallbacks.get(executionId) ?? [];
    callbacks.push(callback);
    this.cancellationCallbacks.set(executionId, callbacks);

    return () => {
      const currentCallbacks = this.cancellationCallbacks.get(executionId) ?? [];
      const index = currentCallbacks.indexOf(callback);
      if (index > -1) {
        currentCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Clear token
   */
  clearToken(executionId: string): void {
    this.cancellationTokens.delete(executionId);
    this.cancellationCallbacks.delete(executionId);
  }

  /**
   * Clear all tokens
   */
  clearAllTokens(): void {
    this.cancellationTokens.clear();
    this.cancellationCallbacks.clear();
  }

  /**
   * Get cancellation count
   */
  getCancellationCount(): number {
    let count = 0;
    for (const token of this.cancellationTokens.values()) {
      if (token.isCancelled) count++;
    }
    return count;
  }

  /**
   * Get cancelled executions
   */
  getCancelledExecutions(): readonly string[] {
    const cancelled: string[] = [];
    for (const [executionId, token] of this.cancellationTokens.entries()) {
      if (token.isCancelled) {
        cancelled.push(executionId);
      }
    }
    return cancelled;
  }

  /**
   * Format cancellation token
   */
  formatToken(token: CancellationToken): string {
    if (!token.isCancelled) return 'Not cancelled';
    return [
      `Cancelled at: ${token.cancelledAt?.toISOString() ?? 'N/A'}`,
      `Reason: ${token.reason ?? 'N/A'}`,
      `By: ${token.cancelledBy ?? 'N/A'}`,
    ].join('\n');
  }
}
