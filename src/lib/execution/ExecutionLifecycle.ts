/**
 * Execution Lifecycle
 *
 * State machine for managing execution lifecycle transitions.
 */

import type { ExecutionState, StateEntry } from './ExecutionTypes';
import { isTerminalState } from './ExecutionTypes';

// ── Valid Transitions ───────────────────────────────────────────

const VALID_TRANSITIONS: Record<ExecutionState, readonly ExecutionState[]> = {
  created: ['waiting', 'cancelled'],
  waiting: ['allocating_worker', 'cancelled'],
  allocating_worker: ['preparing', 'failed', 'cancelled', 'timeout'],
  preparing: ['executing', 'failed', 'cancelled', 'timeout'],
  executing: ['uploading_output', 'failed', 'paused', 'cancelled', 'timeout', 'retrying'],
  uploading_output: ['validating', 'failed', 'cancelled', 'timeout'],
  validating: ['completed', 'failed', 'cancelled', 'timeout'],
  completed: [],
  failed: ['retrying', 'cancelled'],
  retrying: ['waiting', 'failed', 'cancelled'],
  paused: ['executing', 'cancelled'],
  cancelled: [],
  timeout: ['retrying', 'cancelled'],
};

// ── Execution Lifecycle ─────────────────────────────────────────

export class ExecutionLifecycle {
  private stateHistory: Map<string, StateEntry[]> = new Map();

  /**
   * Check if transition is valid
   */
  isValidTransition(from: ExecutionState, to: ExecutionState): boolean {
    const validTransitions = VALID_TRANSITIONS[from];
    return validTransitions.includes(to);
  }

  /**
   * Get valid next states
   */
  getValidNextStates(currentState: ExecutionState): readonly ExecutionState[] {
    return VALID_TRANSITIONS[currentState];
  }

  /**
   * Record state transition
   */
  recordTransition(
    executionId: string,
    _fromState: ExecutionState | null,
    toState: ExecutionState,
    reason: string | null,
    changedBy: string | null
  ): StateEntry {
    const entry: StateEntry = {
      state: toState,
      timestamp: new Date(),
      reason,
      changedBy,
    };

    const history = this.stateHistory.get(executionId) ?? [];
    history.push(entry);
    this.stateHistory.set(executionId, history);

    return entry;
  }

  /**
   * Get state history
   */
  getStateHistory(executionId: string): readonly StateEntry[] {
    return this.stateHistory.get(executionId) ?? [];
  }

  /**
   * Get last state
   */
  getLastState(executionId: string): StateEntry | null {
    const history = this.stateHistory.get(executionId);
    if (!history || history.length === 0) return null;
    return history[history.length - 1];
  }

  /**
   * Check if execution is in terminal state
   */
  isTerminal(executionId: string): boolean {
    const lastState = this.getLastState(executionId);
    return lastState ? isTerminalState(lastState.state) : false;
  }

  /**
   * Get transition duration
   */
  getTransitionDuration(executionId: string, fromState: ExecutionState, toState: ExecutionState): number | null {
    const history = this.stateHistory.get(executionId) ?? [];
    const fromEntry = history.find(e => e.state === fromState);
    const toEntry = history.find(e => e.state === toState);

    if (!fromEntry || !toEntry) return null;
    return toEntry.timestamp.getTime() - fromEntry.timestamp.getTime();
  }

  /**
   * Get total duration
   */
  getTotalDuration(executionId: string): number | null {
    const history = this.stateHistory.get(executionId) ?? [];
    if (history.length < 2) return null;
    return history[history.length - 1].timestamp.getTime() - history[0].timestamp.getTime();
  }

  /**
   * Clear execution history
   */
  clearHistory(executionId: string): void {
    this.stateHistory.delete(executionId);
  }

  /**
   * Clear all history
   */
  clearAllHistory(): void {
    this.stateHistory.clear();
  }
}
