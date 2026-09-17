/**
 * Quality Validation Engine
 *
 * Main orchestrator for the quality validation system.
 * Coordinates validators, scoring, reporting, and events.
 */

import type {
  ValidationConfiguration,
  ValidationRequest,
  ValidationContext,
  ValidationResult,
  ValidationIssue,
  ValidationStatus,
} from './ValidationTypes';
import { ValidationPipeline } from './ValidationPipeline';
import { ValidationScorer } from './ValidationScorer';
import { ValidationRulesEngine } from './ValidationRules';
import { ValidationMetricsManager } from './ValidationMetrics';
import { ValidationEventPublisher } from './ValidationEvents';
import { ValidationLogger } from './ValidationLogger';
import { ValidationReportGenerator } from './ValidationReport';

// ── Default Configuration ───────────────────────────────────────

const DEFAULT_CONFIGURATION: ValidationConfiguration = {
  enabledValidators: ['integrity', 'layout', 'font', 'table', 'image', 'metadata', 'security', 'pdfa', 'ocr'],
  thresholds: {
    overall: 70,
    layout: 70,
    font: 70,
    table: 70,
    image: 70,
    metadata: 70,
    ocr: 70,
    security: 70,
    compliance: 70,
  },
  scoringWeights: {
    layout: 0.2,
    text: 0.15,
    font: 0.15,
    table: 0.1,
    image: 0.1,
    metadata: 0.1,
    ocr: 0.1,
    security: 0.05,
    compliance: 0.05,
  },
  rules: {
    immediateFailRules: [
      'CORRUPTED',
      'MISSING_PAGES',
      'UNREADABLE',
      'WRONG_FORMAT',
      'BROKEN_FONTS',
      'MISSING_TABLES',
      'MISSING_IMAGES',
      'BROKEN_METADATA',
      'INVALID_SIGNATURE',
      'INVALID_PDFA',
    ],
    warningRules: [
      'MINOR_LAYOUT_SHIFT',
      'FONT_SUBSTITUTION',
      'SMALL_MARGIN_DIFFERENCE',
      'SLIGHT_IMAGE_COMPRESSION',
      'MINOR_METADATA_DIFFERENCES',
    ],
    customRules: [],
  },
  maxValidationTimeMs: 60000,
  retryThreshold: 60,
  recommendedEngineThreshold: 80,
};

// ── Quality Validation Engine ───────────────────────────────────

export class QualityValidationEngine {
  private config: ValidationConfiguration;
  private pipeline: ValidationPipeline;
  private scorer: ValidationScorer;
  private rulesEngine: ValidationRulesEngine;
  private metricsManager: ValidationMetricsManager;
  private eventPublisher: ValidationEventPublisher;
  private logger: ValidationLogger;
  private reportGenerator: ValidationReportGenerator;

  constructor(config?: Partial<ValidationConfiguration>) {
    this.config = { ...DEFAULT_CONFIGURATION, ...config };
    this.pipeline = new ValidationPipeline(this.config);
    this.scorer = new ValidationScorer(this.config.scoringWeights);
    this.rulesEngine = new ValidationRulesEngine(this.config.rules);
    this.metricsManager = new ValidationMetricsManager();
    this.eventPublisher = new ValidationEventPublisher();
    this.logger = new ValidationLogger();
    this.reportGenerator = new ValidationReportGenerator();
  }

  /**
   * Validate document
   */
  async validate(request: ValidationRequest): Promise<ValidationResult> {
    const validationId = `val-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const startTime = Date.now();

    // Create context
    const context = this.createContext(validationId, request);

    // Log validation started
    this.logger.logValidationStarted(validationId, request.fileId, request.jobId ?? undefined);
    this.eventPublisher.publishStarted(validationId, request.fileId, request.jobId ?? undefined);

    try {
      // Execute pipeline
      const validatorResults = await this.pipeline.execute(context);

      // Calculate scores
      const overallScore = this.scorer.calculateOverallScore(validatorResults);
      const scoreByType = this.scorer.calculateScoreByType(validatorResults);

      // Collect issues
      const allIssues = validatorResults.flatMap(vr => [...vr.issues]);
      const errors = allIssues.filter(i => i.severity === 'critical' || i.severity === 'error');
      const warnings = allIssues.filter(i => i.severity === 'warning');

      // Evaluate rules
      const customIssues = this.rulesEngine.evaluateCustomRules(allIssues);
      errors.push(...customIssues.filter(i => i.severity === 'critical' || i.severity === 'error'));
      warnings.push(...customIssues.filter(i => i.severity === 'warning'));

      // Determine status
      const status = this.determineStatus(errors, warnings, overallScore);
      const qualityGrade = this.scorer.getQualityGrade(overallScore);

      // Generate recommendations
      const recommendations = this.rulesEngine.generateRecommendations(allIssues);

      // Determine if should retry
      const shouldRetry = this.scorer.shouldRetry(overallScore, this.config.retryThreshold);
      const recommendedEngine = shouldRetry ? this.scorer.getRecommendedEngine(overallScore, this.config.recommendedEngineThreshold) : null;

      // Calculate validation duration
      const validationDuration = Date.now() - startTime;

      // Build result
      const result: ValidationResult = {
        validationId,
        fileId: request.fileId,
        jobId: request.jobId,
        status,
        overallScore,
        qualityGrade,
        layoutScore: scoreByType['layout'] ?? 0,
        textScore: scoreByType['font'] ?? 0,
        fontScore: scoreByType['font'] ?? 0,
        tableScore: scoreByType['table'] ?? 0,
        imageScore: scoreByType['image'] ?? 0,
        metadataScore: scoreByType['metadata'] ?? 0,
        ocrScore: scoreByType['ocr'] ?? 0,
        securityScore: scoreByType['security'] ?? 0,
        complianceScore: scoreByType['pdfa'] ?? 0,
        warnings,
        errors,
        recommendations,
        shouldRetry,
        recommendedEngine,
        validationDuration,
        timestamp: new Date(),
        validatorResults,
      };

      // Log and publish events
      this.logger.logValidationCompleted(result);
      this.logger.logAuditTrail(result);
      this.eventPublisher.publishCompleted(result);

      // Record metrics
      this.metricsManager.recordValidation(result);

      return result;
    } catch (error) {
      const validationDuration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown validation error';

      // Log error
      this.logger.logValidationFailed(validationId, request.fileId, errorMessage, request.jobId ?? undefined);
      this.eventPublisher.publishFailed(validationId, request.fileId, errorMessage, request.jobId ?? undefined);

      // Return error result
      const errorResult: ValidationResult = {
        validationId,
        fileId: request.fileId,
        jobId: request.jobId,
        status: 'error',
        overallScore: 0,
        qualityGrade: 'FAILED',
        layoutScore: 0,
        textScore: 0,
        fontScore: 0,
        tableScore: 0,
        imageScore: 0,
        metadataScore: 0,
        ocrScore: 0,
        securityScore: 0,
        complianceScore: 0,
        warnings: [],
        errors: [{
          issueId: `error-${Date.now()}`,
          type: 'integrity',
          severity: 'critical',
          code: 'VALIDATION_ERROR',
          message: errorMessage,
          details: {},
          timestamp: new Date(),
        }],
        recommendations: ['Re-run validation after fixing the issue.'],
        shouldRetry: false,
        recommendedEngine: null,
        validationDuration,
        timestamp: new Date(),
        validatorResults: [],
      };

      this.metricsManager.recordValidation(errorResult);
      return errorResult;
    }
  }

  /**
   * Create validation context
   */
  private createContext(validationId: string, request: ValidationRequest): ValidationContext {
    return {
      validationId,
      fileId: request.fileId,
      jobId: request.jobId,
      filename: request.filename,
      mimeType: request.mimeType,
      fileData: request.fileData,
      fileSize: request.fileData.length,
      startTime: new Date(),
      config: this.config,
    };
  }

  /**
   * Determine validation status
   */
  private determineStatus(errors: ReadonlyArray<ValidationIssue>, warnings: ReadonlyArray<ValidationIssue>, score: number): ValidationStatus {
    if (errors.length > 0) {
      return 'failed';
    }
    if (warnings.length > 0) {
      return 'warning';
    }
    if (score >= this.config.thresholds.overall) {
      return 'passed';
    }
    return 'warning';
  }

  /**
   * Get configuration
   */
  getConfiguration(): ValidationConfiguration {
    return { ...this.config };
  }

  /**
   * Get metrics
   */
  getMetrics() {
    return this.metricsManager.getMetrics();
  }

  /**
   * Get event publisher
   */
  getEventPublisher(): ValidationEventPublisher {
    return this.eventPublisher;
  }

  /**
   * Get logger
   */
  getLogger(): ValidationLogger {
    return this.logger;
  }

  /**
   * Get report generator
   */
  getReportGenerator(): ValidationReportGenerator {
    return this.reportGenerator;
  }

  /**
   * Get pipeline
   */
  getPipeline(): ValidationPipeline {
    return this.pipeline;
  }
}
