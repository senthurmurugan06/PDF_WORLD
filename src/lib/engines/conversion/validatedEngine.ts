/**
 * Validated Engine - Wraps any DocumentConversionEngine with quality validation
 *
 * Runs pre-conversion and post-conversion validation to ensure output fidelity.
 */

import type {
  DocumentConversionEngine,
  EngineCapabilities,
  ConversionProgressCallback,
  BaseConversionOptions,
  ConversionPreview,
  ConversionValidationResult,
} from './conversionEngine';
import type { ConversionResult } from '../../converters';
import {
  QualityValidationPipeline,
  type ValidationConfig,
  type ValidationResult,
} from './validation/qualityValidation';

/**
 * Validated engine wrapper
 */
export class ValidatedConversionEngine implements DocumentConversionEngine {
  readonly type = 'client' as const;
  readonly name: string;
  readonly version: string;
  readonly capabilities: EngineCapabilities;

  private inner: DocumentConversionEngine;
  private validation: QualityValidationPipeline;
  private lastValidation?: ValidationResult;

  constructor(inner: DocumentConversionEngine, validationConfig?: Partial<ValidationConfig>) {
    this.inner = inner;
    this.name = `${inner.name} (Validated)`;
    this.version = inner.version;
    this.capabilities = inner.capabilities;
    this.validation = new QualityValidationPipeline(validationConfig);
  }

  private async convertWithValidation(
    file: File,
    converter: () => Promise<ConversionResult>,
    targetFormat: string,
  ): Promise<ConversionResult> {
    // Pre-conversion validation
    const preResult = await this.validation.validatePreConversion(file, targetFormat);
    if (!preResult.isValid) {
      throw new Error(`Pre-conversion validation failed: ${preResult.issues.map((i) => i.message).join(', ')}`);
    }

    // Run conversion
    const result = await converter();

    // Post-conversion validation
    const postResult = await this.validation.validatePostConversion(file, result, targetFormat);
    this.lastValidation = postResult;

    if (!postResult.isValid) {
      console.warn('Post-conversion validation warnings:', postResult.issues);
    }

    return result;
  }

  async isAvailable(): Promise<boolean> {
    return this.inner.isAvailable();
  }

  async convertWordToPdf(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithValidation(file, () => this.inner.convertWordToPdf(file, options), 'pdf');
  }

  async convertExcelToPdf(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithValidation(file, () => this.inner.convertExcelToPdf(file, options), 'pdf');
  }

  async convertPowerPointToPdf(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithValidation(file, () => this.inner.convertPowerPointToPdf(file, options), 'pdf');
  }

  async convertPdfToWord(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithValidation(file, () => this.inner.convertPdfToWord(file, options), 'docx');
  }

  async convertPdfToPowerPoint(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithValidation(file, () => this.inner.convertPdfToPowerPoint(file, options), 'pptx');
  }

  async convertPdfToExcel(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithValidation(file, () => this.inner.convertPdfToExcel(file, options), 'xlsx');
  }

  async validate(file: File, targetFormat: string): Promise<ConversionValidationResult> {
    return this.inner.validate(file, targetFormat);
  }

  async preview(sourceFile: File, targetFormat: string): Promise<ConversionPreview> {
    return this.inner.preview(sourceFile, targetFormat);
  }

  cancel(): void {
    this.inner.cancel();
  }

  dispose(): void {
    this.inner.dispose();
  }

  getLastValidation(): ValidationResult | undefined {
    return this.lastValidation;
  }
}

/**
 * Create a validated engine wrapper
 */
export function createValidatedEngine(
  inner: DocumentConversionEngine,
  validationConfig?: Partial<ValidationConfig>,
): ValidatedConversionEngine {
  return new ValidatedConversionEngine(inner, validationConfig);
}
