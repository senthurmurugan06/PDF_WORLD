/**
 * LibreOffice Headless Adapter - Types
 *
 * Type definitions for the local LibreOffice headless conversion engine.
 */

export type LibreOfficeInputFormat =
  | 'docx' | 'doc' | 'xlsx' | 'xls' | 'pptx' | 'ppt'
  | 'rtf' | 'odt' | 'ods' | 'odp' | 'txt' | 'html' | 'csv'
  | 'odf' | 'wpd' | 'wps' | 'xml' | 'json' | 'markdown';

export type LibreOfficeOutputFormat = 'pdf' | 'pdf/a' | 'png' | 'jpeg' | 'svg' | 'html' | 'txt' | 'csv';

export interface ConversionLogEntry {
  conversionId: string;
  inputFormat: string;
  inputSize: number;
  engine: string;
  engineVersion: string;
  startTime: Date;
  endTime: Date;
  duration: number;
  outputSize: number;
  pageCount: number;
  warnings: string[];
  errors: string[];
  missingFonts: string[];
  blankPages: number[];
  validationStatus: 'passed' | 'failed' | 'warning';
  qualityScore: number;
}

export interface PdfValidationResult {
  valid: boolean;
  pageCount: number;
  blankPages: number[];
  hasTextContent: boolean;
  hasImages: boolean;
  pageDimensions: Array<{ width: number; height: number }>;
  qualityScore: number;
  warnings: string[];
  errors: string[];
}

export interface LibreOfficeHeadlessResult {
  success: boolean;
  outputPath: string;
  outputData?: Uint8Array;
  pageCount: number;
  validation: PdfValidationResult;
  log: ConversionLogEntry;
  warnings: string[];
  errors: string[];
}
