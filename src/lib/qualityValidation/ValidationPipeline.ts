/**
 * Validation Pipeline
 *
 * Orchestrates the validation pipeline with chain of responsibility pattern.
 */

import type { ValidationContext, ValidatorResult, ValidationType, ValidationConfiguration } from './ValidationTypes';
import { IntegrityValidator } from './IntegrityValidator';
import { LayoutValidator } from './LayoutValidator';
import { FontValidator } from './FontValidator';
import { TableValidator } from './TableValidator';
import { ImageValidator } from './ImageValidator';
import { MetadataValidator } from './MetadataValidator';
import { SecurityValidator } from './SecurityValidator';
import { ComplianceValidator } from './ComplianceValidator';
import { OCRValidator } from './OCRValidator';

// ── Validator Interface ─────────────────────────────────────────

export interface Validator {
  readonly type: ValidationType;
  validate(context: ValidationContext): Promise<ValidatorResult>;
}

// ── Validation Pipeline ─────────────────────────────────────────

export class ValidationPipeline {
  private validators: Map<ValidationType, Validator> = new Map();
  private config: ValidationConfiguration;

  constructor(config: ValidationConfiguration) {
    this.config = config;
    this.initializeValidators();
  }

  /**
   * Initialize validators
   */
  private initializeValidators(): void {
    this.validators.set('integrity', new IntegrityValidator());
    this.validators.set('layout', new LayoutValidator());
    this.validators.set('font', new FontValidator());
    this.validators.set('table', new TableValidator());
    this.validators.set('image', new ImageValidator());
    this.validators.set('metadata', new MetadataValidator());
    this.validators.set('security', new SecurityValidator());
    this.validators.set('pdfa', new ComplianceValidator());
    this.validators.set('ocr', new OCRValidator());
  }

  /**
   * Execute validation pipeline
   */
  async execute(context: ValidationContext): Promise<ReadonlyArray<ValidatorResult>> {
    const results: ValidatorResult[] = [];

    // Execute validators based on configuration
    for (const validatorType of this.config.enabledValidators) {
      const validator = this.validators.get(validatorType);
      if (!validator) continue;

      try {
        const result = await validator.validate(context);
        results.push(result);

        // Stop on critical failure
        if (result.status === 'failed' && !result.passed) {
          break;
        }
      } catch (error) {
        // Record error result
        results.push({
          validatorType,
          status: 'error',
          score: 0,
          issues: [{
            issueId: `error-${Date.now()}`,
            type: validatorType,
            severity: 'critical',
            code: 'VALIDATOR_ERROR',
            message: error instanceof Error ? error.message : 'Unknown error',
            details: {},
            timestamp: new Date(),
          }],
          duration: 0,
          passed: false,
        });
      }
    }

    return results;
  }

  /**
   * Get validator
   */
  getValidator(type: ValidationType): Validator | undefined {
    return this.validators.get(type);
  }

  /**
   * Get all validators
   */
  getAllValidators(): readonly Validator[] {
    return Array.from(this.validators.values());
  }

  /**
   * Add custom validator
   */
  addValidator(validator: Validator): void {
    this.validators.set(validator.type, validator);
  }

  /**
   * Remove validator
   */
  removeValidator(type: ValidationType): boolean {
    return this.validators.delete(type);
  }
}
