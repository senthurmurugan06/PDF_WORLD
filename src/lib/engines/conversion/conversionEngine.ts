/**
 * Document Conversion Engine - Core Interface
 *
 * This is the main interface that all document conversion engines must implement.
 * It supports multiple engine types (Client, Local, Cloud, Enterprise) while
 * maintaining a unified API for all conversion operations.
 *
 * Architecture:
 * - Interface-based design for pluggability
 * - Support for multiple engine backends
 * - Progress reporting and cancellation
 * - Validation and preview capabilities
 */

import type { ConversionResult } from '../../converters';

/**
 * Engine type identifiers
 */
export type EngineType = 'client' | 'local' | 'cloud' | 'enterprise';

/**
 * Engine capability flags
 */
export interface EngineCapabilities {
  readonly wordToPdf: boolean;
  readonly excelToPdf: boolean;
  readonly powerPointToPdf: boolean;
  readonly pdfToWord: boolean;
  readonly pdfToPowerPoint: boolean;
  readonly pdfToExcel: boolean;
  readonly fontEmbedding: boolean;
  readonly layoutPreservation: boolean;
  readonly highFidelity: boolean;
  readonly offlineSupport: boolean;
}

/**
 * Conversion progress callback
 */
export type ConversionProgressCallback = (progress: number, stage: string) => void;

/**
 * Conversion options base
 */
export interface BaseConversionOptions {
  readonly onProgress?: ConversionProgressCallback;
  readonly signal?: AbortSignal;
  readonly quality?: 'draft' | 'normal' | 'high' | 'maximum';
}

/**
 * Word to PDF conversion options
 */
export interface WordToPdfOptions extends BaseConversionOptions {
  readonly preserveFonts?: boolean;
  readonly preserveLayout?: boolean;
  readonly embedFonts?: boolean;
  readonly paperSize?: string;
  readonly margins?: { top: number; right: number; bottom: number; left: number };
}

/**
 * Excel to PDF conversion options
 */
export interface ExcelToPdfOptions extends BaseConversionOptions {
  readonly fitToPage?: boolean;
  readonly printArea?: string;
  readonly orientation?: 'portrait' | 'landscape';
  readonly paperSize?: string;
  readonly showGridlines?: boolean;
  readonly showHeaders?: boolean;
  readonly repeatingRows?: string;
  readonly repeatingColumns?: string;
}

/**
 * PowerPoint to PDF conversion options
 */
export interface PowerPointToPdfOptions extends BaseConversionOptions {
  readonly includeNotes?: boolean;
  readonly fitToPage?: boolean;
  readonly quality?: 'draft' | 'normal' | 'high' | 'maximum';
}

/**
 * PDF to Word conversion options
 */
export interface PdfToWordOptions extends BaseConversionOptions {
  readonly preserveFormatting?: boolean;
  readonly extractImages?: boolean;
  readonly extractTables?: boolean;
  readonly useOcr?: boolean;
  readonly ocrLanguage?: string;
}

/**
 * PDF to PowerPoint conversion options
 */
export interface PdfToPowerPointOptions extends BaseConversionOptions {
  readonly extractImages?: boolean;
  readonly extractTables?: boolean;
  readonly extractText?: boolean;
  readonly layoutAnalysis?: boolean;
}

/**
 * PDF to Excel conversion options
 */
export interface PdfToExcelOptions extends BaseConversionOptions {
  readonly extractTables?: boolean;
  readonly preserveFormatting?: boolean;
  readonly detectDataTypes?: boolean;
  readonly oneSheetPerTable?: boolean;
}

/**
 * Conversion validation result
 */
export interface ConversionValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly ConversionValidationError[];
  readonly warnings: readonly ConversionValidationWarning[];
  readonly similarityScore?: number;
}

/**
 * Conversion validation error
 */
export interface ConversionValidationError {
  readonly code: string;
  readonly message: string;
  readonly details?: string;
}

/**
 * Conversion validation warning
 */
export interface ConversionValidationWarning {
  readonly code: string;
  readonly message: string;
  readonly details?: string;
}

/**
 * Conversion preview result
 */
export interface ConversionPreview {
  readonly pageCount: number;
  readonly fileSize: number;
  readonly thumbnail?: Blob;
  readonly metadata: ConversionPreviewMetadata;
}

/**
 * Conversion preview metadata
 */
export interface ConversionPreviewMetadata {
  readonly title?: string;
  readonly author?: string;
  readonly createdAt?: Date;
  readonly modifiedAt?: Date;
  readonly format?: string;
}

/**
 * Main Document Conversion Engine interface
 *
 * All conversion engines must implement this interface to ensure
 * consistent behavior and enable engine swapping without UI changes.
 */
export interface DocumentConversionEngine {
  /**
   * Engine type identifier
   */
  readonly type: EngineType;

  /**
   * Engine display name
   */
  readonly name: string;

  /**
   * Engine version
   */
  readonly version: string;

  /**
   * Engine capabilities
   */
  readonly capabilities: EngineCapabilities;

  /**
   * Check if engine is available (e.g., checks for local Office installation)
   */
  isAvailable(): Promise<boolean>;

  /**
   * Convert Word document to PDF
   */
  convertWordToPdf(
    file: File,
    options?: WordToPdfOptions,
  ): Promise<ConversionResult>;

  /**
   * Convert Excel workbook to PDF
   */
  convertExcelToPdf(
    file: File,
    options?: ExcelToPdfOptions,
  ): Promise<ConversionResult>;

  /**
   * Convert PowerPoint presentation to PDF
   */
  convertPowerPointToPdf(
    file: File,
    options?: PowerPointToPdfOptions,
  ): Promise<ConversionResult>;

  /**
   * Convert PDF to Word document
   */
  convertPdfToWord(
    file: File,
    options?: PdfToWordOptions,
  ): Promise<ConversionResult>;

  /**
   * Convert PDF to PowerPoint presentation
   */
  convertPdfToPowerPoint(
    file: File,
    options?: PdfToPowerPointOptions,
  ): Promise<ConversionResult>;

  /**
   * Convert PDF to Excel workbook
   */
  convertPdfToExcel(
    file: File,
    options?: PdfToExcelOptions,
  ): Promise<ConversionResult>;

  /**
   * Validate a conversion before executing
   */
  validate(
    sourceFile: File,
    targetFormat: string,
  ): Promise<ConversionValidationResult>;

  /**
   * Preview conversion result without executing
   */
  preview(
    sourceFile: File,
    targetFormat: string,
  ): Promise<ConversionPreview>;

  /**
   * Cancel an in-progress conversion
   */
  cancel(): void;

  /**
   * Dispose of engine resources
   */
  dispose(): void;
}

/**
 * Factory function type for creating engine instances
 */
export type ConversionEngineFactory = () => DocumentConversionEngine;
