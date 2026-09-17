// ============================================================
// LibreOffice Adapter Errors
// Error types and translation utilities
// ============================================================

import type { LibreOfficeErrorType, LibreOfficeErrorResponse } from './LibreOfficeTypes';

export class LibreOfficeError extends Error {
  readonly type: LibreOfficeErrorType;
  readonly code: string;
  readonly jobId?: string;
  readonly retryable: boolean;
  readonly statusCode?: number;

  constructor(
    type: LibreOfficeErrorType,
    message: string,
    options?: {
      code?: string;
      jobId?: string;
      retryable?: boolean;
      statusCode?: number;
      cause?: Error;
    }
  ) {
    super(message);
    this.name = 'LibreOfficeError';
    this.type = type;
    this.code = options?.code || type;
    this.jobId = options?.jobId;
    this.retryable = options?.retryable ?? isRetryableError(type);
    this.statusCode = options?.statusCode;
    if (options?.cause) {
      (this as { cause: unknown }).cause = options.cause;
    }
  }
}

export function isRetryableError(type: LibreOfficeErrorType): boolean {
  switch (type) {
    case 'NETWORK_ERROR':
    case 'TIMEOUT':
    case 'SERVICE_BUSY':
    case 'INTERNAL_ERROR':
      return true;
    case 'LIBREOFFICE_UNAVAILABLE':
    case 'CONVERSION_FAILED':
    case 'UNSUPPORTED_FORMAT':
    case 'CORRUPTED_DOCUMENT':
    case 'VALIDATION_FAILED':
    case 'FILE_TOO_LARGE':
    case 'AUTHENTICATION_FAILED':
    case 'RATE_LIMITED':
      return false;
    default:
      return false;
  }
}

export function translateServerError(
  status: number,
  body: string | LibreOfficeErrorResponse
): LibreOfficeError {
  let errorBody: LibreOfficeErrorResponse;

  if (typeof body === 'string') {
    try {
      errorBody = JSON.parse(body) as LibreOfficeErrorResponse;
    } catch {
      errorBody = { error: body, code: 'UNKNOWN_ERROR' };
    }
  } else {
    errorBody = body;
  }

  const message = errorBody.error || errorBody.detail || 'Unknown error';
  const code = errorBody.code || 'UNKNOWN_ERROR';
  const jobId = errorBody.job_id;

  switch (status) {
    case 400:
      return new LibreOfficeError(
        message.includes('format') ? 'UNSUPPORTED_FORMAT' : 'CONVERSION_FAILED',
        message,
        { code, jobId, retryable: false, statusCode: status }
      );
    case 404:
      return new LibreOfficeError(
        'CONVERSION_FAILED',
        `Resource not found: ${message}`,
        { code, jobId, retryable: false, statusCode: status }
      );
    case 413:
      return new LibreOfficeError(
        'FILE_TOO_LARGE',
        message,
        { code, jobId, retryable: false, statusCode: status }
      );
    case 422:
      return new LibreOfficeError(
        'VALIDATION_FAILED',
        message,
        { code, jobId, retryable: false, statusCode: status }
      );
    case 429:
      return new LibreOfficeError(
        'RATE_LIMITED',
        message,
        { code, jobId, retryable: true, statusCode: status }
      );
    case 500:
      return new LibreOfficeError(
        'INTERNAL_ERROR',
        message,
        { code, jobId, retryable: true, statusCode: status }
      );
    case 503:
      return new LibreOfficeError(
        'SERVICE_BUSY',
        message,
        { code, jobId, retryable: true, statusCode: status }
      );
    default:
      return new LibreOfficeError(
        'INTERNAL_ERROR',
        `HTTP ${status}: ${message}`,
        { code, jobId, retryable: status >= 500, statusCode: status }
      );
  }
}

export function translateNetworkError(error: Error): LibreOfficeError {
  const message = error.message.toLowerCase();

  if (message.includes('timeout') || message.includes('aborted')) {
    return new LibreOfficeError('TIMEOUT', `Request timed out: ${error.message}`, {
      cause: error,
      retryable: true,
    });
  }

  if (message.includes('econnrefused') || message.includes('fetch failed')) {
    return new LibreOfficeError('LIBREOFFICE_UNAVAILABLE', `Service unavailable: ${error.message}`, {
      cause: error,
      retryable: true,
    });
  }

  if (message.includes('network') || message.includes('dns')) {
    return new LibreOfficeError('NETWORK_ERROR', `Network error: ${error.message}`, {
      cause: error,
      retryable: true,
    });
  }

  return new LibreOfficeError('NETWORK_ERROR', error.message, {
    cause: error,
    retryable: true,
  });
}
