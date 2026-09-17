/**
 * Failure Analyzer
 *
 * Analyzes failures to determine root cause and appropriate recovery strategy.
 */

import type {
  FailureInfo,
  FailureCategory,
  RecoveryStrategy,
} from './RecoveryTypes';

// ── Failure Analyzer ────────────────────────────────────────────

export class FailureAnalyzer {
  /**
   * Analyze failure
   */
  async analyze(failure: FailureInfo): Promise<FailureAnalysis> {
    const category = this.categorizeFailure(failure);
    const severity = this.determineSeverity(failure, category);
    const recoverable = this.isRecoverable(category, failure);
    const recommendedStrategies = this.getRecommendedStrategies(category, failure);
    const rootCause = this.determineRootCause(failure, category);
    const confidence = this.calculateConfidence(failure, category);

    return {
      failureId: failure.failureId,
      category,
      severity,
      recoverable,
      rootCause,
      recommendedStrategies,
      confidence,
      analysisTimestamp: new Date(),
    };
  }

  /**
   * Categorize failure
   */
  private categorizeFailure(failure: FailureInfo): FailureCategory {
    const message = failure.message.toLowerCase();

    // Worker failures
    if (message.includes('worker') || message.includes('process') || message.includes('crash')) {
      return 'worker_failure';
    }

    // Engine failures
    if (message.includes('engine') || message.includes('libreoffice') || message.includes('conversion')) {
      return 'engine_failure';
    }

    // Storage failures
    if (message.includes('storage') || message.includes('file') || message.includes('write') || message.includes('read')) {
      return 'storage_failure';
    }

    // Validation failures
    if (message.includes('validation') || message.includes('validate')) {
      return 'validation_failure';
    }

    // Similarity failures
    if (message.includes('similarity') || message.includes('fidelity')) {
      return 'similarity_failure';
    }

    // Timeout
    if (message.includes('timeout') || message.includes('timed out')) {
      return 'timeout';
    }

    // Cancellation
    if (message.includes('cancel')) {
      return 'cancellation';
    }

    // Network failures
    if (message.includes('network') || message.includes('connection') || message.includes('http')) {
      return 'network_failure';
    }

    // Corrupted output
    if (message.includes('corrupt') || message.includes('invalid') || message.includes('malformed')) {
      return 'corrupted_output';
    }

    // Unsupported document
    if (message.includes('unsupported') || message.includes('format') || message.includes('not supported')) {
      return 'unsupported_document';
    }

    // Resource exhaustion
    if (message.includes('memory') || message.includes('disk') || message.includes('resource')) {
      return 'resource_exhaustion';
    }

    return 'unexpected_exception';
  }

  /**
   * Determine severity
   */
  private determineSeverity(_failure: FailureInfo, category: FailureCategory): 'low' | 'medium' | 'high' | 'critical' {
    // Critical failures
    if (category === 'corrupted_output' || category === 'resource_exhaustion') {
      return 'critical';
    }

    // High severity failures
    if (category === 'engine_failure' || category === 'worker_failure') {
      return 'high';
    }

    // Medium severity failures
    if (category === 'timeout' || category === 'storage_failure' || category === 'network_failure') {
      return 'medium';
    }

    // Low severity failures
    if (category === 'cancellation' || category === 'validation_failure') {
      return 'low';
    }

    return 'medium';
  }

  /**
   * Check if recoverable
   */
  private isRecoverable(category: FailureCategory, failure: FailureInfo): boolean {
    // Non-recoverable failures
    if (category === 'unsupported_document') {
      return false;
    }

    if (category === 'cancellation') {
      return false;
    }

    // Check if max retries exceeded
    const metadata = failure.metadata as Record<string, unknown>;
    if (typeof metadata['retryCount'] === 'number' && typeof metadata['maxRetries'] === 'number') {
      if (metadata['retryCount'] >= metadata['maxRetries']) {
        return false;
      }
    }

    return true;
  }

  /**
   * Get recommended strategies
   */
  private getRecommendedStrategies(category: FailureCategory, _failure: FailureInfo): ReadonlyArray<RecoveryStrategy> {
    switch (category) {
      case 'worker_failure':
        return ['retry_different_worker', 'retry_same_engine'];

      case 'engine_failure':
        return ['retry_different_engine', 'retry_different_engine_version'];

      case 'storage_failure':
        return ['retry_same_engine'];

      case 'validation_failure':
        return ['retry_different_engine', 'retry_higher_quality_profile'];

      case 'similarity_failure':
        return ['retry_higher_quality_profile', 'retry_enterprise_engine'];

      case 'timeout':
        return ['retry_different_engine', 'retry_offline_engine'];

      case 'network_failure':
        return ['retry_same_engine', 'retry_cloud_engine'];

      case 'corrupted_output':
        return ['retry_different_engine', 'retry_different_worker'];

      case 'resource_exhaustion':
        return ['retry_different_worker', 'retry_offline_engine'];

      case 'unexpected_exception':
        return ['retry_different_engine', 'retry_different_worker'];

      default:
        return ['retry_same_engine'];
    }
  }

  /**
   * Determine root cause
   */
  private determineRootCause(failure: FailureInfo, category: FailureCategory): string {
    const message = failure.message.toLowerCase();

    switch (category) {
      case 'worker_failure':
        if (message.includes('crash')) return 'Worker process crashed';
        if (message.includes('memory')) return 'Worker out of memory';
        return 'Worker failure';

      case 'engine_failure':
        if (message.includes('libreoffice')) return 'LibreOffice engine error';
        if (message.includes('conversion')) return 'Conversion process failed';
        return 'Engine failure';

      case 'storage_failure':
        if (message.includes('disk')) return 'Disk space exhausted';
        if (message.includes('permission')) return 'Storage permission denied';
        return 'Storage operation failed';

      case 'timeout':
        if (message.includes('exec')) return 'Execution timeout';
        if (message.includes('connection')) return 'Connection timeout';
        return 'Operation timed out';

      default:
        return failure.message;
    }
  }

  /**
   * Calculate confidence
   */
  private calculateConfidence(failure: FailureInfo, category: FailureCategory): number {
    let confidence = 0.7; // Base confidence

    // Increase confidence for clear error messages
    if (failure.message.length > 10) confidence += 0.1;
    if (failure.stackTrace) confidence += 0.1;

    // Increase confidence for known categories
    if (category === 'worker_failure' || category === 'engine_failure') {
      confidence += 0.05;
    }

    return Math.min(1.0, confidence);
  }
}

// ── Failure Analysis Result ─────────────────────────────────────

export interface FailureAnalysis {
  readonly failureId: string;
  readonly category: FailureCategory;
  readonly severity: 'low' | 'medium' | 'high' | 'critical';
  readonly recoverable: boolean;
  readonly rootCause: string;
  readonly recommendedStrategies: ReadonlyArray<RecoveryStrategy>;
  readonly confidence: number;
  readonly analysisTimestamp: Date;
}
