/**
 * Pipeline Configuration
 *
 * Manages pipeline configuration and stage settings.
 */

import type {
  PipelineConfiguration,
  PipelineStageConfig,
  PipelineStageId,
  RetryPolicy,
  TimeoutConfig,
  ValidationRule,
} from './PipelineTypes';

// ── Configuration Builder ───────────────────────────────────────

export class PipelineConfigurationBuilder {
  private config: PipelineConfiguration;

  constructor(baseConfig?: Partial<PipelineConfiguration>) {
    this.config = {
      stages: baseConfig?.stages ?? [],
      timeouts: baseConfig?.timeouts ?? {
        stageTimeoutMs: 60000,
        jobTimeoutMs: 300000,
        workerTimeoutMs: 30000,
        cancellationTimeoutMs: 5000,
      },
      retryPolicy: baseConfig?.retryPolicy ?? {
        maxRetries: 3,
        retryDelayMs: 1000,
        backoffMultiplier: 2,
        retryConditions: [],
      },
      validationRules: baseConfig?.validationRules ?? [],
      parallelStages: baseConfig?.parallelStages ?? [],
    };
  }

  /**
   * Add a stage configuration
   */
  addStage(stage: PipelineStageConfig): this {
    const existingIndex = this.config.stages.findIndex(
      s => s.stageId === stage.stageId,
    );

    if (existingIndex >= 0) {
      const updated = [...this.config.stages];
      updated[existingIndex] = stage;
      this.config = { ...this.config, stages: updated };
    } else {
      this.config = {
        ...this.config,
        stages: [...this.config.stages, stage],
      };
    }

    return this;
  }

  /**
   * Remove a stage
   */
  removeStage(stageId: PipelineStageId): this {
    this.config = {
      ...this.config,
      stages: this.config.stages.filter(s => s.stageId !== stageId),
    };
    return this;
  }

  /**
   * Enable a stage
   */
  enableStage(stageId: PipelineStageId): this {
    return this.updateStage(stageId, { enabled: true });
  }

  /**
   * Disable a stage
   */
  disableStage(stageId: PipelineStageId): this {
    return this.updateStage(stageId, { enabled: false });
  }

  /**
   * Update stage timeout
   */
  setStageTimeout(stageId: PipelineStageId, timeoutMs: number): this {
    return this.updateStage(stageId, { timeoutMs });
  }

  /**
   * Set retry policy
   */
  setRetryPolicy(policy: Partial<RetryPolicy>): this {
    this.config = {
      ...this.config,
      retryPolicy: { ...this.config.retryPolicy, ...policy },
    };
    return this;
  }

  /**
   * Set timeouts
   */
  setTimeouts(timeouts: Partial<TimeoutConfig>): this {
    this.config = {
      ...this.config,
      timeouts: { ...this.config.timeouts, ...timeouts },
    };
    return this;
  }

  /**
   * Add validation rule
   */
  addValidationRule(rule: ValidationRule): this {
    this.config = {
      ...this.config,
      validationRules: [...this.config.validationRules, rule],
    };
    return this;
  }

  /**
   * Set parallel stages
   */
  setParallelStages(groups: readonly (readonly PipelineStageId[])[]): this {
    this.config = {
      ...this.config,
      parallelStages: groups as PipelineStageId[][],
    };
    return this;
  }

  /**
   * Build the configuration
   */
  build(): PipelineConfiguration {
    return { ...this.config };
  }

  private updateStage(
    stageId: PipelineStageId,
    update: Partial<PipelineStageConfig>,
  ): this {
    const existing = this.config.stages.find(s => s.stageId === stageId);
    if (existing) {
      return this.addStage({ ...existing, ...update });
    }
    return this;
  }
}

// ── Preset Configurations ───────────────────────────────────────

/**
 * Standard pipeline configuration
 */
export function createStandardConfig(): PipelineConfiguration {
  return new PipelineConfigurationBuilder()
    .addStage({ stageId: 'upload', enabled: true, timeoutMs: 30000, required: true, order: 1 })
    .addStage({ stageId: 'validate_input', enabled: true, timeoutMs: 10000, required: true, order: 2 })
    .addStage({ stageId: 'document_analysis', enabled: true, timeoutMs: 60000, required: true, order: 3 })
    .addStage({ stageId: 'complexity_analysis', enabled: true, timeoutMs: 30000, required: true, order: 4 })
    .addStage({ stageId: 'engine_selection', enabled: true, timeoutMs: 10000, required: true, order: 5 })
    .addStage({ stageId: 'resource_reservation', enabled: true, timeoutMs: 10000, required: true, order: 6 })
    .addStage({ stageId: 'worker_assignment', enabled: true, timeoutMs: 30000, required: true, order: 7 })
    .addStage({ stageId: 'conversion', enabled: true, timeoutMs: 120000, required: true, order: 8 })
    .addStage({ stageId: 'quality_validation', enabled: true, timeoutMs: 30000, required: true, order: 9 })
    .addStage({ stageId: 'store_output', enabled: true, timeoutMs: 30000, required: true, order: 10 })
    .addStage({ stageId: 'generate_download', enabled: true, timeoutMs: 10000, required: true, order: 11 })
    .addStage({ stageId: 'cleanup', enabled: true, timeoutMs: 10000, required: false, order: 12 })
    .addStage({ stageId: 'complete', enabled: true, timeoutMs: 5000, required: true, order: 13 })
    .setTimeouts({
      stageTimeoutMs: 60000,
      jobTimeoutMs: 300000,
      workerTimeoutMs: 30000,
      cancellationTimeoutMs: 5000,
    })
    .setRetryPolicy({
      maxRetries: 3,
      retryDelayMs: 1000,
      backoffMultiplier: 2,
      retryConditions: [
        { errorCode: 'WORKER_FAILURE', retryable: true },
        { errorCode: 'ENGINE_FAILURE', retryable: true },
        { errorCode: 'TIMEOUT', retryable: true },
        { errorCode: 'NETWORK_ERROR', retryable: true },
        { errorCode: 'VALIDATION_ERROR', retryable: false },
        { errorCode: 'CORRUPTED_FILE', retryable: false },
      ],
    })
    .build();
}

/**
 * Fast pipeline configuration (skips optional stages)
 */
export function createFastConfig(): PipelineConfiguration {
  return new PipelineConfigurationBuilder(createStandardConfig())
    .disableStage('cleanup')
    .setTimeouts({
      stageTimeoutMs: 30000,
      jobTimeoutMs: 120000,
      workerTimeoutMs: 15000,
      cancellationTimeoutMs: 3000,
    })
    .setRetryPolicy({
      maxRetries: 1,
      retryDelayMs: 500,
      backoffMultiplier: 1,
      retryConditions: [],
    })
    .build();
}

/**
 * Strict pipeline configuration (more validation, higher timeouts)
 */
export function createStrictConfig(): PipelineConfiguration {
  return new PipelineConfigurationBuilder(createStandardConfig())
    .setTimeouts({
      stageTimeoutMs: 120000,
      jobTimeoutMs: 600000,
      workerTimeoutMs: 60000,
      cancellationTimeoutMs: 10000,
    })
    .setRetryPolicy({
      maxRetries: 5,
      retryDelayMs: 2000,
      backoffMultiplier: 3,
      retryConditions: [
        { errorCode: 'WORKER_FAILURE', retryable: true, maxRetries: 5 },
        { errorCode: 'ENGINE_FAILURE', retryable: true, maxRetries: 3 },
        { errorCode: 'TIMEOUT', retryable: true, maxRetries: 2 },
        { errorCode: 'NETWORK_ERROR', retryable: true, maxRetries: 5 },
        { errorCode: 'VALIDATION_ERROR', retryable: false },
        { errorCode: 'CORRUPTED_FILE', retryable: false },
      ],
    })
    .build();
}

// ── Configuration Utilities ─────────────────────────────────────

/**
 * Validate pipeline configuration
 */
export function validateConfig(config: PipelineConfiguration): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (config.stages.length === 0) {
    errors.push('Pipeline must have at least one stage');
  }

  const stageIds = config.stages.map(s => s.stageId);
  const uniqueIds = new Set(stageIds);
  if (uniqueIds.size !== stageIds.length) {
    errors.push('Duplicate stage IDs found');
  }

  if (config.timeouts.stageTimeoutMs <= 0) {
    errors.push('Stage timeout must be positive');
  }

  if (config.timeouts.jobTimeoutMs <= 0) {
    errors.push('Job timeout must be positive');
  }

  if (config.timeouts.jobTimeoutMs < config.timeouts.stageTimeoutMs) {
    errors.push('Job timeout must be greater than or equal to stage timeout');
  }

  if (config.retryPolicy.maxRetries < 0) {
    errors.push('Max retries must be non-negative');
  }

  if (config.retryPolicy.retryDelayMs < 0) {
    errors.push('Retry delay must be non-negative');
  }

  if (config.retryPolicy.backoffMultiplier < 1) {
    errors.push('Backoff multiplier must be at least 1');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Get enabled stages in order
 */
export function getEnabledStages(config: PipelineConfiguration): readonly PipelineStageConfig[] {
  return config.stages
    .filter(s => s.enabled)
    .sort((a, b) => a.order - b.order);
}

/**
 * Get required stages
 */
export function getRequiredStages(config: PipelineConfiguration): readonly PipelineStageConfig[] {
  return config.stages.filter(s => s.required);
}

/**
 * Get stage config by ID
 */
export function getStageConfig(
  config: PipelineConfiguration,
  stageId: PipelineStageId,
): PipelineStageConfig | undefined {
  return config.stages.find(s => s.stageId === stageId);
}

/**
 * Merge two configurations
 */
export function mergeConfigs(
  base: PipelineConfiguration,
  override: Partial<PipelineConfiguration>,
): PipelineConfiguration {
  return {
    stages: override.stages ?? base.stages,
    timeouts: { ...base.timeouts, ...override.timeouts },
    retryPolicy: { ...base.retryPolicy, ...override.retryPolicy },
    validationRules: override.validationRules ?? base.validationRules,
    parallelStages: override.parallelStages ?? base.parallelStages,
  };
}
