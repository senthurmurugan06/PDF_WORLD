/**
 * Quality Validation - Integrated validation for conversion pipeline
 *
 * This module provides quality validation that can be integrated
 * into the conversion pipeline to ensure output fidelity.
 *
 * Features:
 * - Pre-conversion validation
 * - Post-conversion validation
 * - Quality scoring
 * - Issue detection
 * - Recommendation generation
 */

import type { ConversionResult } from '../../../converters';

/**
 * Validation level
 */
export type ValidationLevel = 'none' | 'basic' | 'standard' | 'strict';

/**
 * Validation configuration
 */
export interface ValidationConfig {
  /**
   * Validation level
   */
  readonly level: ValidationLevel;

  /**
   * Enable pre-conversion validation
   */
  readonly preConversion: boolean;

  /**
   * Enable post-conversion validation
   */
  readonly postConversion: boolean;

  /**
   * Minimum similarity score (0-1)
   */
  readonly minSimilarityScore: number;

  /**
   * Enable detailed reporting
   */
  readonly detailedReport: boolean;
}

/**
 * Default configuration
 */
export const DEFAULT_VALIDATION_CONFIG: ValidationConfig = {
  level: 'standard',
  preConversion: true,
  postConversion: true,
  minSimilarityScore: 0.8,
  detailedReport: true,
};

/**
 * Validation result
 */
export interface ValidationResult {
  readonly isValid: boolean;
  readonly similarityScore: number;
  readonly issues: readonly ValidationIssue[];
  readonly recommendations: readonly string[];
  readonly details: ValidationDetails;
}

/**
 * Validation issue
 */
export interface ValidationIssue {
  readonly severity: 'error' | 'warning' | 'info';
  readonly code: string;
  readonly message: string;
  readonly details?: string;
}

/**
 * Validation details
 */
export interface ValidationDetails {
  readonly pageCount?: number;
  readonly fontCount?: number;
  readonly imageCount?: number;
  readonly tableCount?: number;
  readonly textSimilarity?: number;
  readonly layoutSimilarity?: number;
  readonly fontSimilarity?: number;
}

/**
 * Quality Validation Pipeline
 */
export class QualityValidationPipeline {
  private config: ValidationConfig;

  constructor(config: Partial<ValidationConfig> = {}) {
    this.config = {
      ...DEFAULT_VALIDATION_CONFIG,
      ...config,
    };
  }

  /**
   * Validate before conversion
   */
  async validatePreConversion(
    file: File,
    targetFormat: string,
  ): Promise<ValidationResult> {
    if (!this.config.preConversion || this.config.level === 'none') {
      return this.createValidResult();
    }

    const issues: ValidationIssue[] = [];
    const recommendations: string[] = [];

    // Check file size
    const maxSize = this.getMaxFileSize(targetFormat);
    if (file.size > maxSize) {
      issues.push({
        severity: 'warning',
        code: 'FILE_TOO_LARGE',
        message: `File size (${this.formatSize(file.size)}) exceeds recommended maximum (${this.formatSize(maxSize)})`,
      });
    }

    // Check file format
    const supportedFormats = this.getSupportedFormats(targetFormat);
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    if (!fileExtension || !supportedFormats.includes(fileExtension)) {
      issues.push({
        severity: 'error',
        code: 'UNSUPPORTED_FORMAT',
        message: `File format .${fileExtension} is not supported for conversion to ${targetFormat}`,
      });
    }

    // Check if file is empty
    if (file.size === 0) {
      issues.push({
        severity: 'error',
        code: 'EMPTY_FILE',
        message: 'File is empty',
      });
    }

    return {
      isValid: !issues.some((i) => i.severity === 'error'),
      similarityScore: issues.length === 0 ? 1 : 0.9,
      issues,
      recommendations,
      details: {},
    };
  }

  /**
   * Validate after conversion
   */
  async validatePostConversion(
    sourceFile: File,
    result: ConversionResult,
    _targetFormat: string,
  ): Promise<ValidationResult> {
    if (!this.config.postConversion || this.config.level === 'none') {
      return this.createValidResult();
    }

    const issues: ValidationIssue[] = [];
    const recommendations: string[] = [];
    const details: ValidationDetails = {};

    // Check output file size
    if (result.blob.size === 0) {
      issues.push({
        severity: 'error',
        code: 'EMPTY_OUTPUT',
        message: 'Output file is empty',
      });
    }

    // Check file size ratio
    const sizeRatio = result.blob.size / sourceFile.size;
    if (sizeRatio < 0.1 || sizeRatio > 10) {
      issues.push({
        severity: 'warning',
        code: 'UNUSUAL_SIZE_RATIO',
        message: `Output file size is ${sizeRatio.toFixed(2)}x the source size`,
      });
    }

    // Check output filename
    if (!result.filename || result.filename === sourceFile.name) {
      issues.push({
        severity: 'warning',
        code: 'FILENAME_NOT_CHANGED',
        message: 'Output filename was not changed from input',
      });
    }

    // Calculate similarity score
    let similarityScore = 1;
    if (issues.some((i) => i.severity === 'error')) {
      similarityScore = 0.5;
    } else if (issues.some((i) => i.severity === 'warning')) {
      similarityScore = 0.8;
    }

    // Generate recommendations
    if (similarityScore < this.config.minSimilarityScore) {
      recommendations.push('Consider using a different conversion engine for better quality');
    }

    if (sizeRatio < 0.5) {
      recommendations.push('Output file is significantly smaller than input - some content may be missing');
    }

    if (sizeRatio > 3) {
      recommendations.push('Output file is significantly larger than input - may contain redundant data');
    }

    return {
      isValid: similarityScore >= this.config.minSimilarityScore,
      similarityScore,
      issues,
      recommendations,
      details,
    };
  }

  /**
   * Get max file size for format
   */
  private getMaxFileSize(format: string): number {
    const maxSizes: Record<string, number> = {
      pdf: 500 * 1024 * 1024, // 500MB
      docx: 100 * 1024 * 1024, // 100MB
      xlsx: 100 * 1024 * 1024, // 100MB
      pptx: 100 * 1024 * 1024, // 100MB
    };
    return maxSizes[format] || 100 * 1024 * 1024;
  }

  /**
   * Get supported formats
   */
  private getSupportedFormats(targetFormat: string): string[] {
    const formats: Record<string, string[]> = {
      pdf: ['doc', 'docx', 'odt', 'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'odp', 'html', 'htm'],
      docx: ['pdf', 'doc', 'odt', 'rtf', 'txt'],
      xlsx: ['pdf', 'xls', 'ods', 'csv'],
      pptx: ['pdf', 'ppt', 'odp'],
    };
    return formats[targetFormat] || [];
  }

  /**
   * Format file size
   */
  private formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  /**
   * Create valid result
   */
  private createValidResult(): ValidationResult {
    return {
      isValid: true,
      similarityScore: 1,
      issues: [],
      recommendations: [],
      details: {},
    };
  }
}

/**
 * Create quality validation pipeline
 */
export function createQualityValidationPipeline(
  config?: Partial<ValidationConfig>,
): QualityValidationPipeline {
  return new QualityValidationPipeline(config);
}
