/**
 * Pipeline State Machine
 *
 * Enforces valid state transitions for conversion pipeline jobs.
 */

import type { PipelineState } from './PipelineTypes';

// ── Transition Rules ────────────────────────────────────────────

interface TransitionRule {
  readonly from: PipelineState;
  readonly to: PipelineState;
  readonly description: string;
}

/**
 * All valid state transitions in the pipeline.
 * Illegal transitions will be rejected.
 */
const TRANSITION_RULES: readonly TransitionRule[] = [
  // Created → Queued
  { from: 'created', to: 'queued', description: 'Job queued for processing' },

  // Queued → Validating
  { from: 'queued', to: 'validating', description: 'Start input validation' },

  // Validating → Analyzing
  { from: 'validating', to: 'analyzing', description: 'Start document analysis' },

  // Validating → Failed (validation failed)
  { from: 'validating', to: 'failed', description: 'Validation failed' },

  // Analyzing → Selecting Engine
  { from: 'analyzing', to: 'selecting_engine', description: 'Start engine selection' },

  // Analyzing → Failed (analysis failed)
  { from: 'analyzing', to: 'failed', description: 'Analysis failed' },

  // Selecting Engine → Waiting for Worker
  { from: 'selecting_engine', to: 'waiting_for_worker', description: 'Wait for worker assignment' },

  // Selecting Engine → Failed (selection failed)
  { from: 'selecting_engine', to: 'failed', description: 'Engine selection failed' },

  // Waiting for Worker → Processing
  { from: 'waiting_for_worker', to: 'processing', description: 'Start conversion processing' },

  // Waiting for Worker → Failed (no worker available)
  { from: 'waiting_for_worker', to: 'failed', description: 'No worker available' },

  // Processing → Validating Output
  { from: 'processing', to: 'validating_output', description: 'Validate conversion output' },

  // Processing → Failed (conversion failed)
  { from: 'processing', to: 'failed', description: 'Conversion failed' },

  // Processing → Timeout (conversion timed out)
  { from: 'processing', to: 'timeout', description: 'Conversion timed out' },

  // Validating Output → Storing
  { from: 'validating_output', to: 'storing', description: 'Store converted output' },

  // Validating Output → Failed (validation failed)
  { from: 'validating_output', to: 'failed', description: 'Output validation failed' },

  // Storing → Generating Link
  { from: 'storing', to: 'generating_link', description: 'Generate download link' },

  // Storing → Failed (storage failed)
  { from: 'storing', to: 'failed', description: 'Storage failed' },

  // Generating Link → Completed
  { from: 'generating_link', to: 'completed', description: 'Job completed' },

  // Generating Link → Failed (link generation failed)
  { from: 'generating_link', to: 'failed', description: 'Download link generation failed' },

  // Terminal states - can be reached from any active state
  { from: 'created', to: 'cancelled', description: 'Job cancelled' },
  { from: 'queued', to: 'cancelled', description: 'Job cancelled' },
  { from: 'validating', to: 'cancelled', description: 'Job cancelled' },
  { from: 'analyzing', to: 'cancelled', description: 'Job cancelled' },
  { from: 'selecting_engine', to: 'cancelled', description: 'Job cancelled' },
  { from: 'waiting_for_worker', to: 'cancelled', description: 'Job cancelled' },
  { from: 'processing', to: 'cancelled', description: 'Job cancelled' },
  { from: 'validating_output', to: 'cancelled', description: 'Job cancelled' },
  { from: 'storing', to: 'cancelled', description: 'Job cancelled' },
  { from: 'generating_link', to: 'cancelled', description: 'Job cancelled' },

  // Pause/Resume support
  { from: 'queued', to: 'paused', description: 'Job paused' },
  { from: 'validating', to: 'paused', description: 'Job paused' },
  { from: 'analyzing', to: 'paused', description: 'Job paused' },
  { from: 'selecting_engine', to: 'paused', description: 'Job paused' },
  { from: 'waiting_for_worker', to: 'paused', description: 'Job paused' },
  { from: 'processing', to: 'paused', description: 'Job paused' },

  { from: 'paused', to: 'queued', description: 'Job resumed to queue' },
  { from: 'paused', to: 'validating', description: 'Job resumed' },
  { from: 'paused', to: 'analyzing', description: 'Job resumed' },
  { from: 'paused', to: 'selecting_engine', description: 'Job resumed' },
  { from: 'paused', to: 'waiting_for_worker', description: 'Job resumed' },
  { from: 'paused', to: 'processing', description: 'Job resumed' },

  // Timeout handling
  { from: 'timeout', to: 'queued', description: 'Retry after timeout' },
  { from: 'timeout', to: 'failed', description: 'Job failed after timeout' },
  { from: 'timeout', to: 'cancelled', description: 'Job cancelled after timeout' },

  // Failed can transition to retry (via queued)
  { from: 'failed', to: 'queued', description: 'Retry failed job' },
  { from: 'failed', to: 'cancelled', description: 'Cancel failed job' },
];

// ── State Machine ───────────────────────────────────────────────

export interface StateTransition {
  readonly from: PipelineState;
  readonly to: PipelineState;
  readonly timestamp: Date;
  readonly reason: string;
}

export class PipelineStateMachine {
  private currentState: PipelineState;
  private readonly transitions: StateTransition[] = [];
  private readonly listeners: Set<(state: PipelineState) => void> = new Set();

  constructor(initialState: PipelineState = 'created') {
    this.currentState = initialState;
  }

  /**
   * Get current state
   */
  getState(): PipelineState {
    return this.currentState;
  }

  /**
   * Get transition history
   */
  getTransitions(): readonly StateTransition[] {
    return this.transitions;
  }

  /**
   * Check if a transition is valid
   */
  canTransition(to: PipelineState): boolean {
    return TRANSITION_RULES.some(
      rule => rule.from === this.currentState && rule.to === to,
    );
  }

  /**
   * Attempt to transition to a new state
   * @returns true if transition succeeded
   * @throws Error if transition is invalid
   */
  transition(to: PipelineState, reason: string = ''): boolean {
    if (!this.canTransition(to)) {
      const rule = TRANSITION_RULES.find(
        r => r.from === this.currentState && r.to === to,
      );

      if (!rule) {
        throw new Error(
          `Invalid state transition: ${this.currentState} → ${to}. ` +
          `This transition is not allowed by the pipeline rules.`,
        );
      }
    }

    const from = this.currentState;
    this.currentState = to;

    const transitionRecord: StateTransition = {
      from,
      to,
      timestamp: new Date(),
      reason,
    };

    this.transitions.push(transitionRecord);
    this.notifyListeners();

    return true;
  }

  /**
   * Force transition (skip validation)
   */
  forceTransition(to: PipelineState, reason: string = ''): boolean {
    const from = this.currentState;
    this.currentState = to;

    const transitionRecord: StateTransition = {
      from,
      to,
      timestamp: new Date(),
      reason: `[FORCED] ${reason}`,
    };

    this.transitions.push(transitionRecord);
    this.notifyListeners();

    return true;
  }

  /**
   * Check if state is terminal
   */
  isTerminal(): boolean {
    const terminalStates: PipelineState[] = [
      'completed',
      'failed',
      'cancelled',
    ];
    return terminalStates.includes(this.currentState);
  }

  /**
   * Check if state is active (processing)
   */
  isActive(): boolean {
    const activeStates: PipelineState[] = [
      'validating',
      'analyzing',
      'selecting_engine',
      'waiting_for_worker',
      'processing',
      'validating_output',
      'storing',
      'generating_link',
    ];
    return activeStates.includes(this.currentState);
  }

  /**
   * Check if state can be paused
   */
  canPause(): boolean {
    const pauseableStates: PipelineState[] = [
      'queued',
      'validating',
      'analyzing',
      'selecting_engine',
      'waiting_for_worker',
      'processing',
    ];
    return pauseableStates.includes(this.currentState);
  }

  /**
   * Check if state can be cancelled
   */
  canCancel(): boolean {
    const cancellableStates: PipelineState[] = [
      'created',
      'queued',
      'validating',
      'analyzing',
      'selecting_engine',
      'waiting_for_worker',
      'processing',
      'validating_output',
      'storing',
      'generating_link',
      'paused',
      'timeout',
    ];
    return cancellableStates.includes(this.currentState);
  }

  /**
   * Check if state can be retried
   */
  canRetry(): boolean {
    return this.currentState === 'failed' || this.currentState === 'timeout';
  }

  /**
   * Subscribe to state changes
   */
  onStateChange(listener: (state: PipelineState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Get duration in current state
   */
  getStateDuration(): number {
    const lastTransition = this.transitions[this.transitions.length - 1];
    if (!lastTransition) {
      return Date.now() - (this.transitions[0]?.timestamp.getTime() ?? Date.now());
    }
    return Date.now() - lastTransition.timestamp.getTime();
  }

  /**
   * Get total pipeline duration
   */
  getPipelineDuration(): number {
    const firstTransition = this.transitions[0];
    if (!firstTransition) {
      return 0;
    }
    return Date.now() - firstTransition.timestamp.getTime();
  }

  /**
   * Reset state machine to initial state
   */
  reset(): void {
    this.currentState = 'created';
    this.transitions.length = 0;
    this.notifyListeners();
  }

  /**
   * Get state summary
   */
  getSummary(): {
    currentState: PipelineState;
    isActive: boolean;
    isTerminal: boolean;
    canPause: boolean;
    canCancel: boolean;
    canRetry: boolean;
    transitionCount: number;
    durationMs: number;
  } {
    return {
      currentState: this.currentState,
      isActive: this.isActive(),
      isTerminal: this.isTerminal(),
      canPause: this.canPause(),
      canCancel: this.canCancel(),
      canRetry: this.canRetry(),
      transitionCount: this.transitions.length,
      durationMs: this.getPipelineDuration(),
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this.currentState);
    }
  }
}

// ── Transition Helpers ──────────────────────────────────────────

/**
 * Get all valid transitions from a state
 */
export function getValidTransitions(from: PipelineState): readonly PipelineState[] {
  return TRANSITION_RULES
    .filter(rule => rule.from === from)
    .map(rule => rule.to);
}

/**
 * Get transition description
 */
export function getTransitionDescription(
  from: PipelineState,
  to: PipelineState,
): string | null {
  const rule = TRANSITION_RULES.find(
    r => r.from === from && r.to === to,
  );
  return rule?.description ?? null;
}

/**
 * Check if a transition is allowed
 */
export function isTransitionAllowed(from: PipelineState, to: PipelineState): boolean {
  return TRANSITION_RULES.some(
    rule => rule.from === from && rule.to === to,
  );
}

/**
 * Get state machine diagram (for debugging)
 */
export function getStateDiagram(): string {
  const lines: string[] = ['Pipeline State Diagram:'];
  lines.push('');

  const groupedRules = new Map<PipelineState, TransitionRule[]>();
  for (const rule of TRANSITION_RULES) {
    const existing = groupedRules.get(rule.from) ?? [];
    groupedRules.set(rule.from, [...existing, rule]);
  }

  for (const [from, rules] of groupedRules) {
    lines.push(`${from}:`);
    for (const rule of rules) {
      lines.push(`  → ${rule.to} (${rule.description})`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
