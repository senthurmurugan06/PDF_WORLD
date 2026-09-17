// ============================================================
// LibreOffice Adapter Configuration
// Configurable settings for the adapter
// ============================================================

import type { LibreOfficeInputFormat, LibreOfficeOutputFormat, LibreOfficeQuality } from './LibreOfficeTypes';

export interface LibreOfficeAdapterConfig {
  /** LibreOffice service endpoint URL */
  readonly endpoint: string;

  /** API authentication token */
  readonly apiKey?: string;

  /** Connection timeout in ms */
  readonly connectionTimeout: number;

  /** Upload timeout in ms */
  readonly uploadTimeout: number;

  /** Conversion timeout in ms */
  readonly conversionTimeout: number;

  /** Download timeout in ms */
  readonly downloadTimeout: number;

  /** Overall request timeout in ms */
  readonly requestTimeout: number;

  /** Maximum retry attempts */
  readonly maxRetries: number;

  /** Base backoff delay in ms */
  readonly baseBackoffMs: number;

  /** Maximum backoff delay in ms */
  readonly maxBackoffMs: number;

  /** Polling interval for job status in ms */
  readonly pollingInterval: number;

  /** Health check interval in ms */
  readonly healthCheckInterval: number;

  /** Maximum concurrent requests */
  readonly maxConcurrentRequests: number;

  /** Chunk size for uploads in bytes */
  readonly chunkSize: number;

  /** Enable output validation */
  readonly enableOutputValidation: boolean;

  /** Enable SSL verification */
  readonly verifySsl: boolean;

  /** Default conversion quality */
  readonly defaultQuality: LibreOfficeQuality;

  /** Default output format */
  readonly defaultOutputFormat: LibreOfficeOutputFormat;

  /** Maximum file size in bytes */
  readonly maxFileSize: number;

  /** Circuit breaker failure threshold */
  readonly circuitBreakerThreshold: number;

  /** Circuit breaker reset timeout in ms */
  readonly circuitBreakerResetMs: number;

  /** Supported input formats */
  readonly supportedInputFormats: readonly LibreOfficeInputFormat[];

  /** Supported output formats */
  readonly supportedOutputFormats: readonly LibreOfficeOutputFormat[];
}

export const DEFAULT_LIBREOFFICE_CONFIG: LibreOfficeAdapterConfig = {
  endpoint: 'http://localhost:8000',
  connectionTimeout: 5000,
  uploadTimeout: 30000,
  conversionTimeout: 300000,
  downloadTimeout: 60000,
  requestTimeout: 360000,
  maxRetries: 3,
  baseBackoffMs: 1000,
  maxBackoffMs: 30000,
  pollingInterval: 1000,
  healthCheckInterval: 30000,
  maxConcurrentRequests: 10,
  chunkSize: 1024 * 1024,
  enableOutputValidation: true,
  verifySsl: true,
  defaultQuality: 'standard',
  defaultOutputFormat: 'pdf',
  maxFileSize: 200 * 1024 * 1024,
  circuitBreakerThreshold: 5,
  circuitBreakerResetMs: 60000,
  supportedInputFormats: [
    'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt',
    'rtf', 'odt', 'ods', 'odp', 'txt', 'html', 'csv',
  ],
  supportedOutputFormats: ['pdf', 'pdf/a', 'png', 'jpeg', 'svg'],
};

export function mergeConfig(
  partial: Partial<LibreOfficeAdapterConfig>
): LibreOfficeAdapterConfig {
  return { ...DEFAULT_LIBREOFFICE_CONFIG, ...partial };
}
