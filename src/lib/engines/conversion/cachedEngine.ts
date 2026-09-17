/**
 * Cached Engine - Wraps any DocumentConversionEngine with caching
 *
 * Checks cache before conversion and stores results after conversion.
 * Uses file hash + format as cache key.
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
  ConversionCache,
  generateFileHash,
  type ConversionCacheConfig,
} from './cache/conversionCache';

/**
 * Cached engine wrapper
 */
export class CachedConversionEngine implements DocumentConversionEngine {
  readonly type = 'client' as const;
  readonly name: string;
  readonly version: string;
  readonly capabilities: EngineCapabilities;

  private inner: DocumentConversionEngine;
  private cache: ConversionCache;

  constructor(inner: DocumentConversionEngine, cacheConfig?: Partial<ConversionCacheConfig>) {
    this.inner = inner;
    this.name = `${inner.name} (Cached)`;
    this.version = inner.version;
    this.capabilities = inner.capabilities;
    this.cache = new ConversionCache(cacheConfig);
  }

  private async convertWithCache(
    file: File,
    inputFormat: string,
    outputFormat: string,
    converter: () => Promise<ConversionResult>,
  ): Promise<ConversionResult> {
    const hash = await generateFileHash(file);
    const cached = this.cache.get(hash, inputFormat, outputFormat);

    if (cached) {
      return {
        blob: new Blob([cached], { type: `application/${outputFormat}` }),
        filename: file.name.replace(new RegExp(`\\.${inputFormat}$`), `.${outputFormat}`),
      };
    }

    const result = await converter();
    const buffer = await result.blob.arrayBuffer();
    this.cache.set(hash, inputFormat, outputFormat, buffer);

    return result;
  }

  async isAvailable(): Promise<boolean> {
    return this.inner.isAvailable();
  }

  async convertWordToPdf(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithCache(file, file.name.split('.').pop() || 'docx', 'pdf', () =>
      this.inner.convertWordToPdf(file, options),
    );
  }

  async convertExcelToPdf(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithCache(file, file.name.split('.').pop() || 'xlsx', 'pdf', () =>
      this.inner.convertExcelToPdf(file, options),
    );
  }

  async convertPowerPointToPdf(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithCache(file, file.name.split('.').pop() || 'pptx', 'pdf', () =>
      this.inner.convertPowerPointToPdf(file, options),
    );
  }

  async convertPdfToWord(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithCache(file, 'pdf', 'docx', () =>
      this.inner.convertPdfToWord(file, options),
    );
  }

  async convertPdfToPowerPoint(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithCache(file, 'pdf', 'pptx', () =>
      this.inner.convertPdfToPowerPoint(file, options),
    );
  }

  async convertPdfToExcel(file: File, options?: BaseConversionOptions & { onProgress?: ConversionProgressCallback; signal?: AbortSignal }): Promise<ConversionResult> {
    return this.convertWithCache(file, 'pdf', 'xlsx', () =>
      this.inner.convertPdfToExcel(file, options),
    );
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

  getCacheStats() {
    return this.cache.getStats();
  }

  clearCache(): void {
    this.cache.clear();
  }
}

/**
 * Create a cached engine wrapper
 */
export function createCachedEngine(
  inner: DocumentConversionEngine,
  cacheConfig?: Partial<ConversionCacheConfig>,
): CachedConversionEngine {
  return new CachedConversionEngine(inner, cacheConfig);
}
