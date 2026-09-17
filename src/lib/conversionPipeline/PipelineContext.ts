/**
 * Pipeline Context
 *
 * Manages pipeline execution context and state sharing between stages.
 */

import type {
  PipelineContext,
  ConversionJob,
  PipelineStageId,
  PipelineStageResult,
} from './PipelineTypes';
import type { DocumentAnalysis } from '../analyzers/types';
import type { ComplexityResult } from '../complexityAnalyzer/ComplexityTypes';
import type { SelectionResult } from '../engineSelector/SelectionTypes';

// ── Context Builder ─────────────────────────────────────────────

export class PipelineContextBuilder {
  private jobId: string = '';
  private job: ConversionJob | null = null;
  private documentAnalysis: DocumentAnalysis | null = null;
  private complexityResult: ComplexityResult | null = null;
  private selectionResult: SelectionResult | null = null;
  private stageOutputs: Map<PipelineStageId, PipelineStageResult> = new Map();
  private abortController: AbortController = new AbortController();

  /**
   * Set job ID
   */
  setJobId(jobId: string): this {
    this.jobId = jobId;
    return this;
  }

  /**
   * Set conversion job
   */
  setJob(job: ConversionJob): this {
    this.job = job;
    this.jobId = job.jobId;
    return this;
  }

  /**
   * Set document analysis result
   */
  setDocumentAnalysis(analysis: DocumentAnalysis): this {
    this.documentAnalysis = analysis;
    return this;
  }

  /**
   * Set complexity analysis result
   */
  setComplexityResult(result: ComplexityResult): this {
    this.complexityResult = result;
    return this;
  }

  /**
   * Set engine selection result
   */
  setSelectionResult(result: SelectionResult): this {
    this.selectionResult = result;
    return this;
  }

  /**
   * Add stage output
   */
  addStageOutput(stageId: PipelineStageId, output: PipelineStageResult): this {
    this.stageOutputs.set(stageId, output);
    return this;
  }

  /**
   * Set abort signal
   */
  setAbortSignal(signal: AbortSignal): this {
    this.abortController = new AbortController();
    signal.addEventListener('abort', () => {
      this.abortController.abort();
    });
    return this;
  }

  /**
   * Get abort signal
   */
  getAbortSignal(): AbortSignal {
    return this.abortController.signal;
  }

  /**
   * Abort the pipeline
   */
  abort(reason?: string): void {
    this.abortController.abort(reason);
  }

  /**
   * Build the context
   */
  build(): PipelineContext {
    if (!this.jobId) {
      throw new Error('Job ID is required');
    }

    if (!this.job) {
      throw new Error('Conversion job is required');
    }

    return {
      jobId: this.jobId,
      job: this.job,
      documentAnalysis: this.documentAnalysis,
      complexityResult: this.complexityResult,
      selectionResult: this.selectionResult,
      stageOutputs: new Map(this.stageOutputs),
      abortSignal: this.abortController.signal,
    };
  }
}

// ── Context Utilities ───────────────────────────────────────────

/**
 * Get stage output from context
 */
export function getStageOutput<T = unknown>(
  context: PipelineContext,
  stageId: PipelineStageId,
): T | null {
  const result = context.stageOutputs.get(stageId);
  return (result?.output as T) ?? null;
}

/**
 * Check if stage has been executed
 */
export function isStageCompleted(
  context: PipelineContext,
  stageId: PipelineStageId,
): boolean {
  const result = context.stageOutputs.get(stageId);
  return result !== undefined && result.success;
}

/**
 * Check if any stage has failed
 */
export function hasStageFailed(context: PipelineContext): boolean {
  for (const result of context.stageOutputs.values()) {
    if (!result.success) {
      return true;
    }
  }
  return false;
}

/**
 * Get all warnings from all stages
 */
export function getAllWarnings(context: PipelineContext): readonly import('./PipelineTypes').PipelineWarning[] {
  const warnings: import('./PipelineTypes').PipelineWarning[] = [];
  for (const result of context.stageOutputs.values()) {
    if (result.warnings) {
      warnings.push(...result.warnings);
    }
  }
  return warnings;
}

/**
 * Get all errors from all stages
 */
export function getAllErrors(context: PipelineContext): readonly import('./PipelineTypes').PipelineError[] {
  const errors: import('./PipelineTypes').PipelineError[] = [];
  for (const result of context.stageOutputs.values()) {
    if (result.errors) {
      errors.push(...result.errors);
    }
  }
  return errors;
}

/**
 * Get total execution time
 */
export function getTotalExecutionTime(context: PipelineContext): number {
  let total = 0;
  for (const result of context.stageOutputs.values()) {
    total += result.durationMs;
  }
  return total;
}

/**
 * Get completed stages count
 */
export function getCompletedStagesCount(context: PipelineContext): number {
  let count = 0;
  for (const result of context.stageOutputs.values()) {
    if (result.success) {
      count++;
    }
  }
  return count;
}

/**
 * Check if pipeline is aborted
 */
export function isAborted(context: PipelineContext): boolean {
  return context.abortSignal.aborted;
}

/**
 * Create context from job
 */
export function createContextFromJob(job: ConversionJob): PipelineContext {
  return new PipelineContextBuilder()
    .setJob(job)
    .build();
}

/**
 * Enrich context with analysis results
 */
export function enrichContext(
  context: PipelineContext,
  updates: {
    documentAnalysis?: DocumentAnalysis;
    complexityResult?: ComplexityResult;
    selectionResult?: SelectionResult;
  },
): PipelineContext {
  const builder = new PipelineContextBuilder()
    .setJob(context.job);

  if (updates.documentAnalysis) {
    builder.setDocumentAnalysis(updates.documentAnalysis);
  } else if (context.documentAnalysis) {
    builder.setDocumentAnalysis(context.documentAnalysis);
  }

  if (updates.complexityResult) {
    builder.setComplexityResult(updates.complexityResult);
  } else if (context.complexityResult) {
    builder.setComplexityResult(context.complexityResult);
  }

  if (updates.selectionResult) {
    builder.setSelectionResult(updates.selectionResult);
  } else if (context.selectionResult) {
    builder.setSelectionResult(context.selectionResult);
  }

  // Copy existing stage outputs
  for (const [stageId, output] of context.stageOutputs) {
    builder.addStageOutput(stageId, output);
  }

  return builder.build();
}
