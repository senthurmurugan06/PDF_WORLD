/**
 * Quality Validation Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  QualityValidationEngine,
  ValidationPipeline,
  ValidationScorer,
  ValidationRulesEngine,
  ValidationMetricsManager,
  ValidationEventPublisher,
  ValidationLogger,
  ValidationReportGenerator,
  IntegrityValidator,
  LayoutValidator,
  FontValidator,
  TableValidator,
  ImageValidator,
  MetadataValidator,
  SecurityValidator,
  ComplianceValidator,
  OCRValidator,
} from '../index';
import type {
  ValidationConfiguration,
  ValidationRequest,
  ValidationResult,
  ValidationIssue,
  ValidatorResult,
} from '../index';
import {
  getQualityGrade,
  getGradeLabel,
  isValidationPassed,
  hasValidationWarnings,
  isValidationFailed,
  getValidationTypeLabel,
  getSeverityLabel,
} from '../index';

// ── Mock Data ───────────────────────────────────────────────────

const createMockRequest = (overrides?: Partial<ValidationRequest>): ValidationRequest => ({
  fileId: 'file-123',
  jobId: 'job-123',
  fileData: new Uint8Array([1, 2, 3]),
  filename: 'test.pdf',
  mimeType: 'application/pdf',
  ...overrides,
});

const createMockConfiguration = (overrides?: Partial<ValidationConfiguration>): ValidationConfiguration => ({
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
    immediateFailRules: ['CORRUPTED', 'MISSING_PAGES'],
    warningRules: ['MINOR_LAYOUT_SHIFT', 'FONT_SUBSTITUTION'],
    customRules: [],
  },
  maxValidationTimeMs: 60000,
  retryThreshold: 60,
  recommendedEngineThreshold: 80,
  ...overrides,
});

const createMockIssue = (overrides?: Partial<ValidationIssue>): ValidationIssue => ({
  issueId: `issue-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
  type: 'layout',
  severity: 'warning',
  code: 'MINOR_LAYOUT_SHIFT',
  message: 'Minor layout shift detected',
  details: {},
  timestamp: new Date(),
  ...overrides,
});

const createMockValidatorResult = (overrides?: Partial<ValidatorResult>): ValidatorResult => ({
  validatorType: 'integrity',
  status: 'passed',
  score: 100,
  issues: [],
  duration: 50,
  passed: true,
  ...overrides,
});

// ── Utility Function Tests ──────────────────────────────────────

describe('Utility Functions', () => {
  it('should get quality grade from score', () => {
    expect(getQualityGrade(100)).toBe('A+');
    expect(getQualityGrade(98)).toBe('A+');
    expect(getQualityGrade(95)).toBe('A');
    expect(getQualityGrade(90)).toBe('B');
    expect(getQualityGrade(80)).toBe('C');
    expect(getQualityGrade(70)).toBe('D');
    expect(getQualityGrade(69)).toBe('FAILED');
    expect(getQualityGrade(0)).toBe('FAILED');
  });

  it('should get grade label', () => {
    expect(getGradeLabel('A+')).toBe('Exceptional');
    expect(getGradeLabel('A')).toBe('Excellent');
    expect(getGradeLabel('B')).toBe('Good');
    expect(getGradeLabel('C')).toBe('Acceptable');
    expect(getGradeLabel('D')).toBe('Poor');
    expect(getGradeLabel('FAILED')).toBe('Failed');
  });

  it('should check validation status', () => {
    const passedResult = { status: 'passed' } as ValidationResult;
    const failedResult = { status: 'failed' } as ValidationResult;

    expect(isValidationPassed(passedResult)).toBe(true);
    expect(isValidationFailed(failedResult)).toBe(true);
    expect(hasValidationWarnings({ warnings: [createMockIssue()] } as unknown as ValidationResult)).toBe(true);
    expect(hasValidationWarnings({ warnings: [] } as unknown as ValidationResult)).toBe(false);
  });

  it('should get validation type label', () => {
    expect(getValidationTypeLabel('integrity')).toBe('Integrity');
    expect(getValidationTypeLabel('layout')).toBe('Layout');
    expect(getValidationTypeLabel('font')).toBe('Font');
    expect(getValidationTypeLabel('pdfa')).toBe('PDF/A');
    expect(getValidationTypeLabel('ocr')).toBe('OCR');
  });

  it('should get severity label', () => {
    expect(getSeverityLabel('info')).toBe('Info');
    expect(getSeverityLabel('warning')).toBe('Warning');
    expect(getSeverityLabel('error')).toBe('Error');
    expect(getSeverityLabel('critical')).toBe('Critical');
  });
});

// ── IntegrityValidator Tests ────────────────────────────────────

describe('IntegrityValidator', () => {
  let validator: IntegrityValidator;

  beforeEach(() => {
    validator = new IntegrityValidator();
  });

  it('should validate integrity', async () => {
    // Use valid PDF header for the mock data
    const pdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34]); // %PDF-1.4
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: pdfHeader,
      fileSize: pdfHeader.length,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('integrity');
    expect(result.passed).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});

// ── LayoutValidator Tests ───────────────────────────────────────

describe('LayoutValidator', () => {
  let validator: LayoutValidator;

  beforeEach(() => {
    validator = new LayoutValidator();
  });

  it('should validate layout', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('layout');
    expect(result.passed).toBe(true);
  });
});

// ── FontValidator Tests ─────────────────────────────────────────

describe('FontValidator', () => {
  let validator: FontValidator;

  beforeEach(() => {
    validator = new FontValidator();
  });

  it('should validate fonts', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('font');
    expect(result.passed).toBe(true);
  });
});

// ── TableValidator Tests ────────────────────────────────────────

describe('TableValidator', () => {
  let validator: TableValidator;

  beforeEach(() => {
    validator = new TableValidator();
  });

  it('should validate tables', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('table');
    expect(result.passed).toBe(true);
  });
});

// ── ImageValidator Tests ────────────────────────────────────────

describe('ImageValidator', () => {
  let validator: ImageValidator;

  beforeEach(() => {
    validator = new ImageValidator();
  });

  it('should validate images', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('image');
    expect(result.passed).toBe(true);
  });
});

// ── MetadataValidator Tests ─────────────────────────────────────

describe('MetadataValidator', () => {
  let validator: MetadataValidator;

  beforeEach(() => {
    validator = new MetadataValidator();
  });

  it('should validate metadata', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('metadata');
    expect(result.passed).toBe(true);
  });
});

// ── SecurityValidator Tests ─────────────────────────────────────

describe('SecurityValidator', () => {
  let validator: SecurityValidator;

  beforeEach(() => {
    validator = new SecurityValidator();
  });

  it('should validate security', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('security');
    expect(result.passed).toBe(true);
  });
});

// ── ComplianceValidator Tests ───────────────────────────────────

describe('ComplianceValidator', () => {
  let validator: ComplianceValidator;

  beforeEach(() => {
    validator = new ComplianceValidator();
  });

  it('should validate compliance', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('pdfa');
    expect(result.passed).toBe(true);
  });
});

// ── OCRValidator Tests ──────────────────────────────────────────

describe('OCRValidator', () => {
  let validator: OCRValidator;

  beforeEach(() => {
    validator = new OCRValidator();
  });

  it('should validate OCR', async () => {
    const result = await validator.validate({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(result.validatorType).toBe('ocr');
    expect(result.passed).toBe(true);
  });
});

// ── ValidationPipeline Tests ────────────────────────────────────

describe('ValidationPipeline', () => {
  let pipeline: ValidationPipeline;

  beforeEach(() => {
    pipeline = new ValidationPipeline(createMockConfiguration());
  });

  it('should execute pipeline', async () => {
    const results = await pipeline.execute({
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      filename: 'test.pdf',
      mimeType: 'application/pdf',
      fileData: new Uint8Array([1, 2, 3]),
      fileSize: 3,
      startTime: new Date(),
      config: createMockConfiguration(),
    });

    expect(results.length).toBeGreaterThan(0);
  });

  it('should get validator', () => {
    const validator = pipeline.getValidator('integrity');
    expect(validator).toBeDefined();
  });

  it('should add custom validator', () => {
    const customValidator = {
      type: 'page' as const,
      validate: async () => createMockValidatorResult({ validatorType: 'page' }),
    };
    pipeline.addValidator(customValidator);
    const validator = pipeline.getValidator('page');
    expect(validator).toBeDefined();
  });
});

// ── ValidationScorer Tests ──────────────────────────────────────

describe('ValidationScorer', () => {
  let scorer: ValidationScorer;

  beforeEach(() => {
    scorer = new ValidationScorer();
  });

  it('should calculate overall score', () => {
    const results = [
      createMockValidatorResult({ validatorType: 'integrity', score: 100 }),
      createMockValidatorResult({ validatorType: 'layout', score: 90 }),
      createMockValidatorResult({ validatorType: 'font', score: 80 }),
    ];

    const score = scorer.calculateOverallScore(results);
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('should calculate score by type', () => {
    const results = [
      createMockValidatorResult({ validatorType: 'integrity', score: 100 }),
      createMockValidatorResult({ validatorType: 'layout', score: 90 }),
    ];

    const scores = scorer.calculateScoreByType(results);
    expect(scores['integrity']).toBe(100);
    expect(scores['layout']).toBe(90);
  });

  it('should get quality grade', () => {
    expect(scorer.getQualityGrade(100)).toBe('A+');
    expect(scorer.getQualityGrade(95)).toBe('A');
    expect(scorer.getQualityGrade(90)).toBe('B');
    expect(scorer.getQualityGrade(80)).toBe('C');
    expect(scorer.getQualityGrade(70)).toBe('D');
    expect(scorer.getQualityGrade(60)).toBe('FAILED');
  });

  it('should determine if should retry', () => {
    expect(scorer.shouldRetry(50, 60)).toBe(true);
    expect(scorer.shouldRetry(70, 60)).toBe(false);
    expect(scorer.shouldRetry(0, 60)).toBe(false);
  });
});

// ── ValidationRulesEngine Tests ─────────────────────────────────

describe('ValidationRulesEngine', () => {
  let rulesEngine: ValidationRulesEngine;

  beforeEach(() => {
    rulesEngine = new ValidationRulesEngine();
  });

  it('should check immediate fail rules', () => {
    expect(rulesEngine.isImmediateFailRule('CORRUPTED')).toBe(true);
    expect(rulesEngine.isImmediateFailRule('MISSING_PAGES')).toBe(true);
    expect(rulesEngine.isImmediateFailRule('UNKNOWN_CODE')).toBe(false);
  });

  it('should check warning rules', () => {
    expect(rulesEngine.isWarningRule('MINOR_LAYOUT_SHIFT')).toBe(true);
    expect(rulesEngine.isWarningRule('FONT_SUBSTITUTION')).toBe(true);
    expect(rulesEngine.isWarningRule('UNKNOWN_CODE')).toBe(false);
  });

  it('should evaluate custom rules', () => {
    const issues = [createMockIssue()];
    const additionalIssues = rulesEngine.evaluateCustomRules(issues);
    expect(additionalIssues.length).toBe(0);
  });

  it('should generate recommendations', () => {
    const issues = [
      createMockIssue({ type: 'font', code: 'BROKEN_FONTS' }),
      createMockIssue({ type: 'layout', code: 'MINOR_LAYOUT_SHIFT' }),
    ];
    const recommendations = rulesEngine.generateRecommendations(issues);
    expect(recommendations.length).toBeGreaterThan(0);
  });
});

// ── ValidationMetricsManager Tests ──────────────────────────────

describe('ValidationMetricsManager', () => {
  let metricsManager: ValidationMetricsManager;

  beforeEach(() => {
    metricsManager = new ValidationMetricsManager();
  });

  it('should record validation', () => {
    const result = {
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      status: 'passed' as const,
      overallScore: 95,
      qualityGrade: 'A' as const,
      layoutScore: 95,
      textScore: 95,
      fontScore: 95,
      tableScore: 95,
      imageScore: 95,
      metadataScore: 95,
      ocrScore: 95,
      securityScore: 95,
      complianceScore: 95,
      warnings: [],
      errors: [],
      recommendations: [],
      shouldRetry: false,
      recommendedEngine: null,
      validationDuration: 100,
      timestamp: new Date(),
      validatorResults: [],
    };

    metricsManager.recordValidation(result);
    const metrics = metricsManager.getMetrics();
    expect(metrics.totalValidations).toBe(1);
    expect(metrics.passedValidations).toBe(1);
  });

  it('should get metrics history', () => {
    const history = metricsManager.getMetricsHistory();
    expect(history.length).toBe(0);
  });

  it('should format metrics', () => {
    const metrics = metricsManager.getMetrics();
    const formatted = metricsManager.formatMetrics(metrics);
    expect(formatted).toContain('Validation Metrics');
    expect(formatted).toContain('Total Validations');
  });
});

// ── ValidationEventPublisher Tests ──────────────────────────────

describe('ValidationEventPublisher', () => {
  let eventPublisher: ValidationEventPublisher;

  beforeEach(() => {
    eventPublisher = new ValidationEventPublisher();
  });

  it('should subscribe to validation event', () => {
    const handler = vi.fn();
    const unsubscribe = eventPublisher.subscribe('validation.started' as any, handler);
    expect(typeof unsubscribe).toBe('function');
  });

  it('should publish validation started event', () => {
    const handler = vi.fn();
    eventPublisher.subscribe('validation.started' as any, handler);
    eventPublisher.publishStarted('val-123', 'file-123');
    expect(handler).toHaveBeenCalled();
  });

  it('should unsubscribe from validation event', () => {
    const handler = vi.fn();
    const unsubscribe = eventPublisher.subscribe('validation.started' as any, handler);
    unsubscribe();
    eventPublisher.publishStarted('val-123', 'file-123');
    expect(handler).not.toHaveBeenCalled();
  });
});

// ── ValidationLogger Tests ──────────────────────────────────────

describe('ValidationLogger', () => {
  let logger: ValidationLogger;

  beforeEach(() => {
    logger = new ValidationLogger();
  });

  it('should log validation started', () => {
    logger.logValidationStarted('val-123', 'file-123');
    const logs = logger.getLogs();
    expect(logs.length).toBe(1);
  });

  it('should log validation completed', () => {
    const result = {
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      status: 'passed' as const,
      overallScore: 95,
      qualityGrade: 'A' as const,
      layoutScore: 95,
      textScore: 95,
      fontScore: 95,
      tableScore: 95,
      imageScore: 95,
      metadataScore: 95,
      ocrScore: 95,
      securityScore: 95,
      complianceScore: 95,
      warnings: [],
      errors: [],
      recommendations: [],
      shouldRetry: false,
      recommendedEngine: null,
      validationDuration: 100,
      timestamp: new Date(),
      validatorResults: [],
    };
    logger.logValidationCompleted(result);
    const logs = logger.getLogs();
    expect(logs.length).toBe(1);
  });

  it('should get logs by validation ID', () => {
    logger.logValidationStarted('val-123', 'file-123');
    logger.logValidationStarted('val-456', 'file-456');
    const logs = logger.getLogsByValidationId('val-123');
    expect(logs.length).toBe(1);
  });

  it('should clear logs', () => {
    logger.logValidationStarted('val-123', 'file-123');
    logger.clearLogs();
    const logs = logger.getLogs();
    expect(logs.length).toBe(0);
  });
});

// ── ValidationReportGenerator Tests ─────────────────────────────

describe('ValidationReportGenerator', () => {
  let reportGenerator: ValidationReportGenerator;

  beforeEach(() => {
    reportGenerator = new ValidationReportGenerator();
  });

  it('should generate report', () => {
    const result = {
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      status: 'passed' as const,
      overallScore: 95,
      qualityGrade: 'A' as const,
      layoutScore: 95,
      textScore: 95,
      fontScore: 95,
      tableScore: 95,
      imageScore: 95,
      metadataScore: 95,
      ocrScore: 95,
      securityScore: 95,
      complianceScore: 95,
      warnings: [],
      errors: [],
      recommendations: ['Test recommendation'],
      shouldRetry: false,
      recommendedEngine: null,
      validationDuration: 100,
      timestamp: new Date(),
      validatorResults: [],
    };

    const report = reportGenerator.generateReport(result);
    expect(report.reportId).toBeDefined();
    expect(report.validationId).toBe('val-123');
    expect(report.fileId).toBe('file-123');
    expect(report.summary.overallScore).toBe(95);
    expect(report.summary.qualityGrade).toBe('A');
  });

  it('should format report as text', () => {
    const result = {
      validationId: 'val-123',
      fileId: 'file-123',
      jobId: 'job-123',
      status: 'passed' as const,
      overallScore: 95,
      qualityGrade: 'A' as const,
      layoutScore: 95,
      textScore: 95,
      fontScore: 95,
      tableScore: 95,
      imageScore: 95,
      metadataScore: 95,
      ocrScore: 95,
      securityScore: 95,
      complianceScore: 95,
      warnings: [],
      errors: [],
      recommendations: ['Test recommendation'],
      shouldRetry: false,
      recommendedEngine: null,
      validationDuration: 100,
      timestamp: new Date(),
      validatorResults: [],
    };

    const report = reportGenerator.generateReport(result);
    const text = reportGenerator.formatReportAsText(report);
    expect(text).toContain('VALIDATION REPORT');
    expect(text).toContain('SUMMARY');
    expect(text).toContain('FINDINGS');
  });
});

// ── QualityValidationEngine Tests ───────────────────────────────

describe('QualityValidationEngine', () => {
  let engine: QualityValidationEngine;

  beforeEach(() => {
    engine = new QualityValidationEngine();
  });

  it('should create engine with default configuration', () => {
    expect(engine).toBeDefined();
    const config = engine.getConfiguration();
    expect(config.enabledValidators).toContain('integrity');
    expect(config.enabledValidators).toContain('layout');
    expect(config.enabledValidators).toContain('font');
  });

  it('should create engine with custom configuration', () => {
    const customEngine = new QualityValidationEngine({
      retryThreshold: 80,
      recommendedEngineThreshold: 90,
    });
    const config = customEngine.getConfiguration();
    expect(config.retryThreshold).toBe(80);
    expect(config.recommendedEngineThreshold).toBe(90);
  });

  it('should validate document', async () => {
    const request = createMockRequest();
    const result = await engine.validate(request);
    expect(result.validationId).toBeDefined();
    expect(result.fileId).toBe('file-123');
    expect(result.status).toBeDefined();
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
    expect(result.qualityGrade).toBeDefined();
  });

  it('should get metrics', () => {
    const metrics = engine.getMetrics();
    expect(metrics).toBeDefined();
    expect(metrics.totalValidations).toBe(0);
  });

  it('should get event publisher', () => {
    const publisher = engine.getEventPublisher();
    expect(publisher).toBeDefined();
  });

  it('should get logger', () => {
    const logger = engine.getLogger();
    expect(logger).toBeDefined();
  });

  it('should get report generator', () => {
    const reportGenerator = engine.getReportGenerator();
    expect(reportGenerator).toBeDefined();
  });

  it('should get pipeline', () => {
    const pipeline = engine.getPipeline();
    expect(pipeline).toBeDefined();
  });

  it('should validate multiple documents sequentially', async () => {
    const request1 = createMockRequest({ fileId: 'file-1' });
    const request2 = createMockRequest({ fileId: 'file-2' });

    const result1 = await engine.validate(request1);
    const result2 = await engine.validate(request2);

    expect(result1.fileId).toBe('file-1');
    expect(result2.fileId).toBe('file-2');

    const metrics = engine.getMetrics();
    expect(metrics.totalValidations).toBe(2);
  });
});
