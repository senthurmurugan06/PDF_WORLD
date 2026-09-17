/**
 * Pipeline Builder
 *
 * Builds and configures conversion pipelines using Builder pattern.
 */

import type {
  PipelineConfiguration,
  PipelineStageHandler,
  PipelineStageId,
  PipelineStageConfig,
  RetryPolicy,
  TimeoutConfig,
  ValidationRule,
} from './PipelineTypes';
import {
  DEFAULT_STAGE_HANDLERS,
  getStageDefinition,
} from './PipelineStage';
import { PipelineConfigurationBuilder } from './PipelineConfiguration';

// ── Pipeline Builder ────────────────────────────────────────────

export class PipelineBuilder {
  private config: PipelineConfigurationBuilder;
  private handlers: Map<PipelineStageId, PipelineStageHandler> = new Map();
  private customStages: PipelineStageConfig[] = [];

  constructor(baseConfig?: PipelineConfiguration) {
    this.config = new PipelineConfigurationBuilder(baseConfig);

    // Initialize with default handlers
    for (const [stageId, handler] of DEFAULT_STAGE_HANDLERS) {
      this.handlers.set(stageId, handler);
    }
  }

  /**
   * Add a stage to the pipeline
   */
  addStage(
    stageId: PipelineStageId,
    options?: {
      enabled?: boolean;
      timeoutMs?: number;
      required?: boolean;
      handler?: PipelineStageHandler;
    },
  ): this {
    const definition = getStageDefinition(stageId);
    if (!definition) {
      throw new Error(`Unknown stage: ${stageId}`);
    }

    const stageConfig: PipelineStageConfig = {
      stageId,
      enabled: options?.enabled ?? true,
      timeoutMs: options?.timeoutMs ?? definition.timeoutMs,
      required: options?.required ?? definition.required,
      order: this.customStages.length + 1,
    };

    this.customStages.push(stageConfig);
    this.config.addStage(stageConfig);

    if (options?.handler) {
      this.handlers.set(stageId, options.handler);
    }

    return this;
  }

  /**
   * Remove a stage from the pipeline
   */
  removeStage(stageId: PipelineStageId): this {
    this.config.removeStage(stageId);
    this.handlers.delete(stageId);
    this.customStages = this.customStages.filter(s => s.stageId !== stageId);
    return this;
  }

  /**
   * Enable a stage
   */
  enableStage(stageId: PipelineStageId): this {
    this.config.enableStage(stageId);
    return this;
  }

  /**
   * Disable a stage
   */
  disableStage(stageId: PipelineStageId): this {
    this.config.disableStage(stageId);
    return this;
  }

  /**
   * Set custom handler for a stage
   */
  setHandler(stageId: PipelineStageId, handler: PipelineStageHandler): this {
    this.handlers.set(stageId, handler);
    return this;
  }

  /**
   * Configure timeouts
   */
  setTimeouts(timeouts: Partial<TimeoutConfig>): this {
    this.config.setTimeouts(timeouts);
    return this;
  }

  /**
   * Configure retry policy
   */
  setRetryPolicy(policy: Partial<RetryPolicy>): this {
    this.config.setRetryPolicy(policy);
    return this;
  }

  /**
   * Add validation rule
   */
  addValidationRule(rule: ValidationRule): this {
    this.config.addValidationRule(rule);
    return this;
  }

  /**
   * Set parallel stages
   */
  setParallelStages(groups: readonly (readonly PipelineStageId[])[]): this {
    this.config.setParallelStages(groups);
    return this;
  }

  /**
   * Build standard pipeline
   */
  buildStandard(): {
    config: PipelineConfiguration;
    handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
  } {
    // Add standard stages if none are configured
    const currentConfig = this.config.build();
    if (currentConfig.stages.length === 0) {
      const standardStages: PipelineStageId[] = [
        'upload',
        'validate_input',
        'document_analysis',
        'complexity_analysis',
        'engine_selection',
        'resource_reservation',
        'worker_assignment',
        'conversion',
        'quality_validation',
        'store_output',
        'generate_download',
        'cleanup',
        'complete',
      ];

      for (const stageId of standardStages) {
        this.addStage(stageId);
      }
    }

    return this.build();
  }

  /**
   * Build minimal pipeline (core stages only)
   */
  buildMinimal(): {
    config: PipelineConfiguration;
    handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
  } {
    this.customStages = [];
    this.config = new PipelineConfigurationBuilder();

    const minimalStages: PipelineStageId[] = [
      'validate_input',
      'conversion',
      'complete',
    ];

    for (const stageId of minimalStages) {
      this.addStage(stageId);
    }

    return this.build();
  }

  /**
   * Build analysis pipeline (analysis stages only)
   */
  buildAnalysis(): {
    config: PipelineConfiguration;
    handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
  } {
    this.customStages = [];
    this.config = new PipelineConfigurationBuilder();

    const analysisStages: PipelineStageId[] = [
      'validate_input',
      'document_analysis',
      'complexity_analysis',
      'complete',
    ];

    for (const stageId of analysisStages) {
      this.addStage(stageId);
    }

    return this.build();
  }

  /**
   * Build conversion pipeline (conversion stages only)
   */
  buildConversion(): {
    config: PipelineConfiguration;
    handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
  } {
    this.customStages = [];
    this.config = new PipelineConfigurationBuilder();

    const conversionStages: PipelineStageId[] = [
      'engine_selection',
      'resource_reservation',
      'worker_assignment',
      'conversion',
      'quality_validation',
      'store_output',
      'generate_download',
      'complete',
    ];

    for (const stageId of conversionStages) {
      this.addStage(stageId);
    }

    return this.build();
  }

  /**
   * Build pipeline from configuration
   */
  static fromConfig(
    config: PipelineConfiguration,
    handlers?: ReadonlyMap<PipelineStageId, PipelineStageHandler>,
  ): {
    config: PipelineConfiguration;
    handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
  } {
    const finalHandlers = new Map<PipelineStageId, PipelineStageHandler>(DEFAULT_STAGE_HANDLERS);

    if (handlers) {
      for (const [stageId, handler] of handlers) {
        finalHandlers.set(stageId, handler);
      }
    }

    return {
      config,
      handlers: finalHandlers,
    };
  }

  /**
   * Get available stages
   */
  static getAvailableStages(): readonly PipelineStageId[] {
    return Array.from(DEFAULT_STAGE_HANDLERS.keys());
  }

  /**
   * Validate pipeline configuration
   */
  static validate(
    config: PipelineConfiguration,
  ): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    const enabledStages = config.stages.filter(s => s.enabled);
    if (enabledStages.length === 0) {
      errors.push('Pipeline must have at least one enabled stage');
    }

    const requiredStages = ['validate_input', 'conversion', 'complete'];
    for (const required of requiredStages) {
      const stage = enabledStages.find(s => s.stageId === required);
      if (!stage) {
        errors.push(`Required stage missing: ${required}`);
      }
    }

    const stageIds = enabledStages.map(s => s.stageId);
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

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Clone builder
   */
  clone(): PipelineBuilder {
    const newBuilder = new PipelineBuilder(this.config.build());
    newBuilder.handlers = new Map(this.handlers);
    newBuilder.customStages = [...this.customStages];
    return newBuilder;
  }

  /**
   * Build and return configuration and handlers
   */
  private build(): {
    config: PipelineConfiguration;
    handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
  } {
    const config = this.config.build();

    const validation = PipelineBuilder.validate(config);
    if (!validation.valid) {
      throw new Error(`Invalid pipeline configuration: ${validation.errors.join(', ')}`);
    }

    return {
      config,
      handlers: this.handlers,
    };
  }
}

// ── Pipeline Presets ────────────────────────────────────────────

/**
 * Create standard pipeline
 */
export function createStandardPipeline(): {
  config: PipelineConfiguration;
  handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
} {
  return new PipelineBuilder().buildStandard();
}

/**
 * Create minimal pipeline
 */
export function createMinimalPipeline(): {
  config: PipelineConfiguration;
  handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
} {
  return new PipelineBuilder().buildMinimal();
}

/**
 * Create analysis pipeline
 */
export function createAnalysisPipeline(): {
  config: PipelineConfiguration;
  handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
} {
  return new PipelineBuilder().buildAnalysis();
}

/**
 * Create conversion pipeline
 */
export function createConversionPipeline(): {
  config: PipelineConfiguration;
  handlers: ReadonlyMap<PipelineStageId, PipelineStageHandler>;
} {
  return new PipelineBuilder().buildConversion();
}
