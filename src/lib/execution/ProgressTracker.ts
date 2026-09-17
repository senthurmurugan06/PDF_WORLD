/**
 * Progress Tracker
 *
 * Tracks execution progress including overall progress, stage progress, and timing.
 */

import type { ExecutionProgress } from './ExecutionTypes';

// ── Progress Tracker ────────────────────────────────────────────

export class ProgressTracker {
  private progress: Map<string, ExecutionProgress> = new Map();
  private progressHistory: Map<string, ExecutionProgress[]> = new Map();

  /**
   * Initialize progress
   */
  initialize(executionId: string, totalBytes: number): void {
    const initialProgress: ExecutionProgress = {
      overall: 0,
      stage: 0,
      stageName: 'initializing',
      currentWorker: null,
      currentEngine: null,
      elapsedTime: 0,
      estimatedRemainingTime: null,
      bytesProcessed: 0,
      totalBytes,
    };

    this.progress.set(executionId, initialProgress);
    this.progressHistory.set(executionId, [initialProgress]);
  }

  /**
   * Update progress
   */
  update(executionId: string, update: Partial<ExecutionProgress>): void {
    const current = this.progress.get(executionId);
    if (!current) return;

    const updated: ExecutionProgress = {
      ...current,
      ...update,
      elapsedTime: Date.now() - (this.getStartTime(executionId) ?? Date.now()),
    };

    // Calculate estimated remaining time
    if (updated.overall > 0 && updated.overall < 100) {
      const elapsed = updated.elapsedTime;
      const remaining = (elapsed / updated.overall) * (100 - updated.overall);
      const finalUpdated: ExecutionProgress = { ...updated, estimatedRemainingTime: remaining };
      this.progress.set(executionId, finalUpdated);

      // Store in history
      const history = this.progressHistory.get(executionId) ?? [];
      history.push(finalUpdated);
      this.progressHistory.set(executionId, history);
      return;
    }

    this.progress.set(executionId, updated);

    // Store in history
    const history = this.progressHistory.get(executionId) ?? [];
    history.push(updated);
    this.progressHistory.set(executionId, history);
  }

  /**
   * Update stage progress
   */
  updateStage(
    executionId: string,
    stage: number,
    stageName: string,
    bytesProcessed?: number
  ): void {
    this.update(executionId, {
      stage,
      stageName,
      overall: Math.min(100, stage * 10), // Simple calculation
      bytesProcessed: bytesProcessed ?? this.progress.get(executionId)?.bytesProcessed ?? 0,
    });
  }

  /**
   * Set worker
   */
  setWorker(executionId: string, workerId: string): void {
    this.update(executionId, { currentWorker: workerId });
  }

  /**
   * Set engine
   */
  setEngine(executionId: string, engineId: string): void {
    this.update(executionId, { currentEngine: engineId });
  }

  /**
   * Get progress
   */
  getProgress(executionId: string): ExecutionProgress | null {
    return this.progress.get(executionId) ?? null;
  }

  /**
   * Get progress history
   */
  getProgressHistory(executionId: string): readonly ExecutionProgress[] {
    return this.progressHistory.get(executionId) ?? [];
  }

  /**
   * Get overall progress
   */
  getOverallProgress(executionId: string): number {
    return this.progress.get(executionId)?.overall ?? 0;
  }

  /**
   * Get stage name
   */
  getStageName(executionId: string): string {
    return this.progress.get(executionId)?.stageName ?? 'unknown';
  }

  /**
   * Mark completed
   */
  markCompleted(executionId: string): void {
    this.update(executionId, {
      overall: 100,
      stage: 100,
      stageName: 'completed',
      estimatedRemainingTime: 0,
    });
  }

  /**
   * Mark failed
   */
  markFailed(executionId: string): void {
    this.update(executionId, {
      stageName: 'failed',
      estimatedRemainingTime: 0,
    });
  }

  /**
   * Clear progress
   */
  clearProgress(executionId: string): void {
    this.progress.delete(executionId);
    this.progressHistory.delete(executionId);
  }

  /**
   * Get start time
   */
  private getStartTime(executionId: string): number | null {
    const history = this.progressHistory.get(executionId);
    if (!history || history.length === 0) return null;
    return Date.now() - history[0].elapsedTime;
  }

  /**
   * Format progress
   */
  formatProgress(executionId: string): string {
    const progress = this.getProgress(executionId);
    if (!progress) return 'No progress data';

    return [
      `Overall: ${progress.overall.toFixed(1)}%`,
      `Stage: ${progress.stageName} (${progress.stage.toFixed(1)}%)`,
      `Worker: ${progress.currentWorker ?? 'N/A'}`,
      `Engine: ${progress.currentEngine ?? 'N/A'}`,
      `Elapsed: ${(progress.elapsedTime / 1000).toFixed(1)}s`,
      `Remaining: ${progress.estimatedRemainingTime ? `${(progress.estimatedRemainingTime / 1000).toFixed(1)}s` : 'N/A'}`,
      `Bytes: ${progress.bytesProcessed}/${progress.totalBytes}`,
    ].join('\n');
  }
}
