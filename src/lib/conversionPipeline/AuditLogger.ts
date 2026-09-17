/**
 * Audit Logger
 *
 * Records detailed audit trail for pipeline execution.
 */

import type {
  ConversionJob,
  PipelineStageId,
  AuditLogEntry,
  ValidationResult,
  PipelineEvent,
} from './PipelineTypes';

// ── Audit Storage ───────────────────────────────────────────────

export interface AuditStorage {
  save(entry: AuditLogEntry): Promise<void>;
  load(jobId: string): Promise<readonly AuditLogEntry[]>;
  delete(jobId: string): Promise<void>;
  query(filters?: AuditFilters): Promise<readonly AuditLogEntry[]>;
}

export interface AuditFilters {
  readonly jobId?: string;
  readonly stage?: PipelineStageId;
  readonly outcome?: 'success' | 'failure' | 'skipped';
  readonly startDate?: Date;
  readonly endDate?: Date;
  readonly limit?: number;
  readonly offset?: number;
}

// ── In-Memory Audit Storage ─────────────────────────────────────

export class InMemoryAuditStorage implements AuditStorage {
  private entries: AuditLogEntry[] = [];

  async save(entry: AuditLogEntry): Promise<void> {
    this.entries.push(entry);
  }

  async load(jobId: string): Promise<readonly AuditLogEntry[]> {
    return this.entries.filter(e => e.jobId === jobId);
  }

  async delete(jobId: string): Promise<void> {
    this.entries = this.entries.filter(e => e.jobId !== jobId);
  }

  async query(filters?: AuditFilters): Promise<readonly AuditLogEntry[]> {
    let results = [...this.entries];

    if (filters) {
      if (filters.jobId) {
        results = results.filter(e => e.jobId === filters.jobId);
      }
      if (filters.stage) {
        results = results.filter(e => e.stage === filters.stage);
      }
      if (filters.outcome) {
        results = results.filter(e => e.outcome === filters.outcome);
      }
      if (filters.startDate) {
        results = results.filter(e => e.timestamp >= filters.startDate!);
      }
      if (filters.endDate) {
        results = results.filter(e => e.timestamp <= filters.endDate!);
      }
    }

    results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (filters?.offset) {
      results = results.slice(filters.offset);
    }
    if (filters?.limit) {
      results = results.slice(0, filters.limit);
    }

    return results;
  }
}

// ── Audit Logger ────────────────────────────────────────────────

export class AuditLogger {
  private storage: AuditStorage;
  private stageTimers: Map<string, number> = new Map();

  constructor(storage?: AuditStorage) {
    this.storage = storage ?? new InMemoryAuditStorage();
  }

  /**
   * Log stage start
   */
  logStageStart(
    job: ConversionJob,
    stageId: PipelineStageId,
  ): void {
    const key = this.getKey(job.jobId, stageId);
    this.stageTimers.set(key, Date.now());
  }

  /**
   * Log stage completion
   */
  async logStageComplete(
    job: ConversionJob,
    stageId: PipelineStageId,
    outcome: 'success' | 'failure' | 'skipped',
    details?: {
      engineUsed?: string;
      workerUsed?: string;
      validationResults?: readonly ValidationResult[];
      error?: string;
      metadata?: Record<string, unknown>;
    },
  ): Promise<void> {
    const key = this.getKey(job.jobId, stageId);
    const startTime = this.stageTimers.get(key) ?? Date.now();
    const durationMs = Date.now() - startTime;

    const entry: AuditLogEntry = {
      jobId: job.jobId,
      stage: stageId,
      action: `${stageId}_${outcome}`,
      timestamp: new Date(),
      durationMs,
      engineUsed: details?.engineUsed ?? job.selectedEngine?.metadata.engineId ?? null,
      workerUsed: details?.workerUsed ?? job.assignedWorker?.workerId ?? null,
      retryAttempt: job.retryCount,
      validationResults: details?.validationResults ?? [],
      outcome,
      details: details?.metadata,
    };

    await this.storage.save(entry);
    this.stageTimers.delete(key);
  }

  /**
   * Log event
   */
  async logEvent(event: PipelineEvent): Promise<void> {
    const entry: AuditLogEntry = {
      jobId: event.jobId,
      stage: event.stage ?? 'upload',
      action: event.type,
      timestamp: event.timestamp,
      durationMs: 0,
      engineUsed: null,
      workerUsed: null,
      retryAttempt: 0,
      validationResults: [],
      outcome: event.type.includes('failed') ? 'failure' : 'success',
      details: event.data,
    };

    await this.storage.save(entry);
  }

  /**
   * Log validation
   */
  async logValidation(
    job: ConversionJob,
    stageId: PipelineStageId,
    results: readonly ValidationResult[],
  ): Promise<void> {
    const passed = results.every(r => r.passed);

    await this.logStageComplete(job, stageId, passed ? 'success' : 'failure', {
      validationResults: results,
    });
  }

  /**
   * Log error
   */
  async logError(
    job: ConversionJob,
    stageId: PipelineStageId,
    error: Error | string,
  ): Promise<void> {
    await this.logStageComplete(job, stageId, 'failure', {
      error: typeof error === 'string' ? error : error.message,
    });
  }

  /**
   * Get audit trail for job
   */
  async getAuditTrail(jobId: string): Promise<readonly AuditLogEntry[]> {
    return this.storage.load(jobId);
  }

  /**
   * Get audit summary for job
   */
  async getAuditSummary(jobId: string): Promise<{
    totalStages: number;
    successfulStages: number;
    failedStages: number;
    skippedStages: number;
    totalDurationMs: number;
    averageStageDurationMs: number;
    retriesUsed: number;
    enginesUsed: readonly string[];
    workersUsed: readonly string[];
  }> {
    const entries = await this.storage.load(jobId);

    const successful = entries.filter(e => e.outcome === 'success').length;
    const failed = entries.filter(e => e.outcome === 'failure').length;
    const skipped = entries.filter(e => e.outcome === 'skipped').length;
    const totalDuration = entries.reduce((sum, e) => sum + e.durationMs, 0);
    const maxRetry = Math.max(0, ...entries.map(e => e.retryAttempt));

    const engines = new Set<string>();
    const workers = new Set<string>();
    for (const entry of entries) {
      if (entry.engineUsed) engines.add(entry.engineUsed);
      if (entry.workerUsed) workers.add(entry.workerUsed);
    }

    return {
      totalStages: entries.length,
      successfulStages: successful,
      failedStages: failed,
      skippedStages: skipped,
      totalDurationMs: totalDuration,
      averageStageDurationMs: entries.length > 0 ? totalDuration / entries.length : 0,
      retriesUsed: maxRetry,
      enginesUsed: Array.from(engines),
      workersUsed: Array.from(workers),
    };
  }

  /**
   * Query audit entries
   */
  async query(filters?: AuditFilters): Promise<readonly AuditLogEntry[]> {
    return this.storage.query(filters);
  }

  /**
   * Clear audit trail for job
   */
  async clearAuditTrail(jobId: string): Promise<void> {
    return this.storage.delete(jobId);
  }

  /**
   * Get stage duration statistics
   */
  async getStageStatistics(
    jobId: string,
  ): Promise<Map<PipelineStageId, {
    count: number;
    averageMs: number;
    minMs: number;
    maxMs: number;
  }>> {
    const entries = await this.storage.load(jobId);
    const stats = new Map<PipelineStageId, {
      count: number;
      totalMs: number;
      minMs: number;
      maxMs: number;
    }>();

    for (const entry of entries) {
      const existing = stats.get(entry.stage);
      if (existing) {
        existing.count++;
        existing.totalMs += entry.durationMs;
        existing.minMs = Math.min(existing.minMs, entry.durationMs);
        existing.maxMs = Math.max(existing.maxMs, entry.durationMs);
      } else {
        stats.set(entry.stage, {
          count: 1,
          totalMs: entry.durationMs,
          minMs: entry.durationMs,
          maxMs: entry.durationMs,
        });
      }
    }

    const result = new Map<PipelineStageId, {
      count: number;
      averageMs: number;
      minMs: number;
      maxMs: number;
    }>();

    for (const [stage, stat] of stats) {
      result.set(stage, {
        count: stat.count,
        averageMs: stat.totalMs / stat.count,
        minMs: stat.minMs,
        maxMs: stat.maxMs,
      });
    }

    return result;
  }

  private getKey(jobId: string, stageId: PipelineStageId): string {
    return `${jobId}:${stageId}`;
  }
}

// ── Audit Utilities ─────────────────────────────────────────────

/**
 * Format audit entry for display
 */
export function formatAuditEntry(entry: AuditLogEntry): string {
  const timestamp = entry.timestamp.toISOString();
  const duration = entry.durationMs > 0 ? ` (${entry.durationMs}ms)` : '';
  const engine = entry.engineUsed ? ` [${entry.engineUsed}]` : '';
  const worker = entry.workerUsed ? ` [${entry.workerUsed}]` : '';
  const retries = entry.retryAttempt > 0 ? ` (retry ${entry.retryAttempt})` : '';

  return `${timestamp} ${entry.action}${duration}${engine}${worker}${retries} - ${entry.outcome}`;
}

/**
 * Generate audit report
 */
export function generateAuditReport(entries: readonly AuditLogEntry[]): string {
  const lines: string[] = ['Audit Report', '=' .repeat(50), ''];

  for (const entry of entries) {
    lines.push(formatAuditEntry(entry));

    if (entry.validationResults.length > 0) {
      for (const validation of entry.validationResults) {
        lines.push(`  - ${validation.ruleId}: ${validation.passed ? 'PASS' : 'FAIL'} - ${validation.message}`);
      }
    }

    if (entry.details) {
      lines.push(`  Details: ${JSON.stringify(entry.details, null, 2)}`);
    }

    lines.push('');
  }

  return lines.join('\n');
}
