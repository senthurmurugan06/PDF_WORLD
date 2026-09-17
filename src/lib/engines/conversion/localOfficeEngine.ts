/**
 * Local Office Engine - LibreOffice Integration Interface
 *
 * This engine interface is designed for integrating with a local
 * LibreOffice installation. It requires a backend server that
 * can execute LibreOffice commands.
 *
 * Architecture:
 * - Frontend communicates with a local server via REST API
 * - Server executes LibreOffice headless commands
 * - Supports all Office formats natively
 * - High fidelity conversion using real Office rendering
 *
 * Requirements:
 * - Local server running (e.g., LibreOffice UNO bridge)
 * - LibreOffice installed on the machine
 * - Network connectivity to local server
 */

import type {
  DocumentConversionEngine,
  EngineCapabilities,
  WordToPdfOptions,
  ExcelToPdfOptions,
  PowerPointToPdfOptions,
  PdfToWordOptions,
  PdfToPowerPointOptions,
  PdfToExcelOptions,
  ConversionValidationResult,
  ConversionValidationError,
  ConversionValidationWarning,
  ConversionPreview,
} from './conversionEngine';

import type { ConversionResult } from '../../converters';

/**
 * LibreOffice server configuration
 */
export interface LocalOfficeConfig {
  /**
   * Server URL (e.g., http://localhost:8080)
   */
  readonly serverUrl: string;

  /**
   * API key for authentication (optional)
   */
  readonly apiKey?: string;

  /**
   * Request timeout in milliseconds
   */
  readonly timeout?: number;

  /**
   * Maximum concurrent conversions
   */
  readonly maxConcurrent?: number;
}

/**
 * LibreOffice conversion request
 */
export interface LibreOfficeConversionRequest {
  readonly file: Blob;
  readonly inputFormat: string;
  readonly outputFormat: string;
  readonly options?: Record<string, unknown>;
}

/**
 * LibreOffice conversion response
 */
export interface LibreOfficeConversionResponse {
  readonly success: boolean;
  readonly outputBlob?: Blob;
  readonly error?: string;
  readonly metadata?: {
    readonly pageCount: number;
    readonly fileSize: number;
  };
}

/**
 * Local Office Engine implementation
 *
 * Communicates with a local LibreOffice server for high-fidelity conversion.
 * Requires a backend server that wraps LibreOffice commands.
 */
export class LocalOfficeConversionEngine implements DocumentConversionEngine {
  readonly type = 'local' as const;
  readonly name = 'Local Office Engine (LibreOffice)';
  readonly version = '1.0.0';
  readonly capabilities: EngineCapabilities = {
    wordToPdf: true,
    excelToPdf: true,
    powerPointToPdf: true,
    pdfToWord: true,
    pdfToPowerPoint: true,
    pdfToExcel: true,
    fontEmbedding: true,
    layoutPreservation: true,
    highFidelity: true,
    offlineSupport: true,
  };

  private config: LocalOfficeConfig;
  private abortController: AbortController | null = null;

  constructor(config: LocalOfficeConfig) {
    this.config = {
      timeout: 300000, // 5 minutes
      maxConcurrent: 3,
      ...config,
    };
  }

  /**
   * Check if engine is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.serverUrl}/api/health`, {
        method: 'GET',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Convert Word document to PDF
   */
  async convertWordToPdf(
    file: File,
    options?: WordToPdfOptions,
  ): Promise<ConversionResult> {
    return this.convert(file, 'pdf', options as Record<string, unknown> | undefined);
  }

  /**
   * Convert Excel workbook to PDF
   */
  async convertExcelToPdf(
    file: File,
    options?: ExcelToPdfOptions,
  ): Promise<ConversionResult> {
    return this.convert(file, 'pdf', options as Record<string, unknown> | undefined);
  }

  /**
   * Convert PowerPoint presentation to PDF
   */
  async convertPowerPointToPdf(
    file: File,
    options?: PowerPointToPdfOptions,
  ): Promise<ConversionResult> {
    return this.convert(file, 'pdf', options as Record<string, unknown> | undefined);
  }

  /**
   * Convert PDF to Word document
   */
  async convertPdfToWord(
    file: File,
    options?: PdfToWordOptions,
  ): Promise<ConversionResult> {
    return this.convert(file, 'docx', options as Record<string, unknown> | undefined);
  }

  /**
   * Convert PDF to PowerPoint presentation
   */
  async convertPdfToPowerPoint(
    file: File,
    options?: PdfToPowerPointOptions,
  ): Promise<ConversionResult> {
    return this.convert(file, 'pptx', options as Record<string, unknown> | undefined);
  }

  /**
   * Convert PDF to Excel workbook
   */
  async convertPdfToExcel(
    file: File,
    options?: PdfToExcelOptions,
  ): Promise<ConversionResult> {
    return this.convert(file, 'xlsx', options as Record<string, unknown> | undefined);
  }

  /**
   * Validate a conversion before executing
   */
  async validate(
    sourceFile: File,
    _targetFormat: string,
  ): Promise<ConversionValidationResult> {
    const errors: ConversionValidationError[] = [];
    const warnings: ConversionValidationWarning[] = [];

    // Check server availability
    const isAvailable = await this.isAvailable();
    if (!isAvailable) {
      errors.push({
        code: 'SERVER_UNAVAILABLE',
        message: 'Local Office server is not available',
        details: `Cannot connect to ${this.config.serverUrl}`,
      });
    }

    // Check file size (500MB limit for local server)
    const maxSize = 500 * 1024 * 1024;
    if (sourceFile.size > maxSize) {
      warnings.push({
        code: 'FILE_TOO_LARGE',
        message: 'File is larger than 500MB. Conversion may be slow.',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Preview conversion result without executing
   */
  async preview(
    sourceFile: File,
    targetFormat: string,
  ): Promise<ConversionPreview> {
    return {
      pageCount: 1,
      fileSize: sourceFile.size,
      metadata: {
        title: sourceFile.name,
        format: targetFormat,
      },
    };
  }

  /**
   * Cancel an in-progress conversion
   */
  cancel(): void {
    this.abortController?.abort();
    this.abortController = null;
  }

  /**
   * Dispose of engine resources
   */
  dispose(): void {
    this.cancel();
  }

  /**
   * Internal conversion method
   */
  private async convert(
    file: File,
    outputFormat: string,
    options?: Record<string, unknown>,
  ): Promise<ConversionResult> {
    this.abortController = new AbortController();

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('outputFormat', outputFormat);

      if (options) {
        formData.append('options', JSON.stringify(options));
      }

      const response = await fetch(`${this.config.serverUrl}/api/convert`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: formData,
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Conversion failed with status ${response.status}`,
        );
      }

      const blob = await response.blob();
      const extension = outputFormat === 'pdf' ? 'pdf' : outputFormat;
      const filename = file.name.replace(/\.[^/.]+$/, `.${extension}`);

      return { blob, filename };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Conversion cancelled');
      }
      throw new Error(
        `Local Office conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Get request headers
   */
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }
    return headers;
  }
}

/**
 * Factory function for creating LocalOfficeConversionEngine
 */
export function createLocalOfficeConversionEngine(
  config: LocalOfficeConfig,
): LocalOfficeConversionEngine {
  return new LocalOfficeConversionEngine(config);
}
