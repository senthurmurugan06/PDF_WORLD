/**
 * Progress Tracker
 *
 * Tracks and reports pipeline execution progress.
 */

import type {
  ConversionJob,
  PipelineStageId,
  ProgressInfo,
  ProgressSnapshot,
  StageHistoryEntry,
} from './PipelineTypes';
import { calculateStageProgress, getOrderedStages } from './PipelineStage';

// ── Progress Tracker ────────────────────────────────────────────

export class ProgressTracker {
  private stageHistory: Map<string, StageHistoryEntry[]> = new Map();
  private stageProgress: Map<string, Map<PipelineStageId, number>> = new Map();

  /**
   * Start tracking a stage
   */
  startStage(jobId: string, stageId: PipelineStageId): void {
    const history = this.stageHistory.get(jobId) ?? [];
    history.push({
      stage: stageId,
      startedAt: new Date(),
      completedAt: null,
      durationMs: null,
      status: 'running',
    });
    this.stageHistory.set(jobId, history);

    const progressMap = this.stageProgress.get(jobId) ?? new Map();
    progressMap.set(stageId, 0);
    this.stageProgress.set(jobId, progressMap);
  }

  /**
   * Complete tracking a stage
   */
  completeStage(jobId: string, stageId: PipelineStageId, success: boolean): void {
    const history = this.stageHistory.get(jobId) ?? [];
    const entry = history.find(
      h => h.stage === stageId && h.status === 'running',
    );

    if (entry) {
      entry.completedAt = new Date();
      entry.durationMs = entry.completedAt.getTime() - entry.startedAt.getTime();
      entry.status = success ? 'completed' : 'failed';
    }

    const progressMap = this.stageProgress.get(jobId) ?? new Map();
    progressMap.set(stageId, 100);
    this.stageProgress.set(jobId, progressMap);
  }

  /**
   * Update stage progress
   */
  updateStageProgress(jobId: string, stageId: PipelineStageId, progress: number): void {
    const progressMap = this.stageProgress.get(jobId) ?? new Map();
    progressMap.set(stageId, Math.min(100, Math.max(0, progress)));
    this.stageProgress.set(jobId, progressMap);
  }

  /**
   * Get current progress for job
   */
  getProgress(job: ConversionJob): ProgressInfo {
    const stageHistory = this.stageHistory.get(job.jobId) ?? [];
    const progressMap = this.stageProgress.get(job.jobId) ?? new Map();

    const currentStageProgress = progressMap.get(job.currentStage) ?? 0;
    const overallProgress = calculateStageProgress(job.currentStage, currentStageProgress);

    const estimatedRemaining = this.estimateRemainingTime(job, stageHistory);

    return {
      currentStage: job.currentStage,
      overallProgress,
      stageProgress: currentStageProgress,
      estimatedRemainingMs: estimatedRemaining,
      workerStatus: job.assignedWorker?.status ?? 'idle',
      currentEngine: job.selectedEngine?.metadata.engineId ?? null,
    };
  }

  /**
   * Get progress snapshot
   */
  getSnapshot(job: ConversionJob): ProgressSnapshot {
    const stageHistory = this.stageHistory.get(job.jobId) ?? [];
    const progressMap = this.stageProgress.get(job.jobId) ?? new Map();

    const currentStageProgress = progressMap.get(job.currentStage) ?? 0;
    const overallProgress = calculateStageProgress(job.currentStage, currentStageProgress);

    const elapsedMs = job.startedAt
      ? Date.now() - job.startedAt.getTime()
      : 0;

    const estimatedRemaining = this.estimateRemainingTime(job, stageHistory);

    return {
      jobId: job.jobId,
      state: job.status,
      currentStage: job.currentStage,
      overallProgress,
      stageProgress: currentStageProgress,
      elapsedMs,
      estimatedRemainingMs: estimatedRemaining,
      stageHistory: stageHistory.map(h => ({ ...h })),
    };
  }

  /**
   * Get overall progress percentage
   */
  getOverallProgress(jobId: string, currentStage: PipelineStageId): number {
    const progressMap = this.stageProgress.get(jobId) ?? new Map();
    const stageProgress = progressMap.get(currentStage) ?? 0;
    return calculateStageProgress(currentStage, stageProgress);
  }

  /**
   * Get stage duration
   */
  getStageDuration(jobId: string, stageId: PipelineStageId): number | null {
    const history = this.stageHistory.get(jobId) ?? [];
    const entry = history.find(h => h.stage === stageId && h.status === 'completed');
    return entry?.durationMs ?? null;
  }

  /**
   * Get total duration
   */
  getTotalDuration(jobId: string): number {
    const history = this.stageHistory.get(jobId) ?? [];
    return history.reduce((total, entry) => total + (entry.durationMs ?? 0), 0);
  }

  /**
   * Get stage history
   */
  getStageHistory(jobId: string): readonly StageHistoryEntry[] {
    return this.stageHistory.get(jobId) ?? [];
  }

  /**
   * Get average stage duration
   */
  getAverageStageDuration(jobId: string): number {
    const history = this.stageHistory.get(jobId) ?? [];
    const completedStages = history.filter(h => h.status === 'completed');
    if (completedStages.length === 0) return 0;

    const totalDuration = completedStages.reduce(
      (sum, entry) => sum + (entry.durationMs ?? 0),
      0,
    );
    return totalDuration / completedStages.length;
  }

  /**
   * Estimate remaining time
   */
  private estimateRemainingTime(
    job: ConversionJob,
    _stageHistory: StageHistoryEntry[],
  ): number {
    const allStages = getOrderedStages();
    const currentStageIndex = allStages.findIndex(s => s.id === job.currentStage);

    if (currentStageIndex === -1) return 0;

    const averageDuration = this.getAverageStageDuration(job.jobId);
    const remainingStages = allStages.length - currentStageIndex - 1;

    if (averageDuration > 0) {
      return remainingStages * averageDuration;
    }

    return remainingStages * 30000; // Default 30s per stage
  }

  /**
   * Clear job tracking data
   */
  clearJob(jobId: string): void {
    this.stageHistory.delete(jobId);
    this.stageProgress.delete(jobId);
  }
}

// ── Progress Utilities ──────────────────────────────────────────

/**
 * Format progress as percentage string
 */
export function formatProgress(progress: number): string {
  return `${Math.round(progress)}%`;
}

/**
 * Format duration as human readable string
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

/**
 * Calculate estimated time remaining
 */
export function calculateETA(
  overallProgress: number,
  elapsedMs: number,
): number {
  if (overallProgress <= 0) return 0;
  const totalEstimated = (elapsedMs / overallProgress) * 100;
  return Math.max(0, totalEstimated - elapsedMs);
}

/**
 * Get stage weight (for progress calculation)
 */
export function getStageWeight(stageId: PipelineStageId): number {
  const weights: Record<PipelineStageId, number> = {
    upload: 3,
    validate_input: 3,
    document_analysis: 10,
    complexity_analysis: 8,
    engine_selection: 5,
    resource_reservation: 3,
    worker_assignment: 5,
    conversion: 35,
    quality_validation: 10,
    store_output: 8,
    generate_download: 5,
    cleanup: 3,
    complete: 2,
  };

  return weights[stageId] ?? 5;
}

/**
 * Get weighted progress
 */
export function getWeightedProgress(
  stageHistory: readonly StageHistoryEntry[],
  currentStage: PipelineStageId,
  currentStageProgress: number,
): number {
  const allStages = getOrderedStages();
  const totalWeight = allStages.reduce((sum, s) => sum + getStageWeight(s.id), 0);

  let completedWeight = 0;
  for (const entry of stageHistory) {
    if (entry.status === 'completed') {
      completedWeight += getStageWeight(entry.stage);
    }
  }

  const currentWeight = getStageWeight(currentStage);
  const currentContribution = (currentStageProgress / 100) * currentWeight;

  return Math.min(100, Math.round(((completedWeight + currentContribution) / totalWeight) * 100));
}
