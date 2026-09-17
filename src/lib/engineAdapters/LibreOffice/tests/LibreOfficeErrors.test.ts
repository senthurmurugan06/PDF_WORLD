
import { LibreOfficeError, isRetryableError, translateServerError, translateNetworkError } from '../LibreOfficeErrors';

describe('LibreOfficeError', () => {
  it('creates error with correct properties', () => {
    const error = new LibreOfficeError('TIMEOUT', 'Timed out', { jobId: 'job-123' });

    expect(error.type).toBe('TIMEOUT');
    expect(error.message).toBe('Timed out');
    expect(error.jobId).toBe('job-123');
    expect(error.retryable).toBe(true);
    expect(error.name).toBe('LibreOfficeError');
  });

  it('sets retryable to false by default for non-retryable types', () => {
    const error = new LibreOfficeError('UNSUPPORTED_FORMAT', 'Bad format');
    expect(error.retryable).toBe(false);
  });

  it('sets retryable to true when explicitly specified', () => {
    const error = new LibreOfficeError('UNSUPPORTED_FORMAT', 'Bad format', { retryable: true });
    expect(error.retryable).toBe(true);
  });

  it('stores cause error', () => {
    const cause = new Error('original');
    const error = new LibreOfficeError('NETWORK_ERROR', 'Failed', { cause });
    expect(error.cause).toBe(cause);
  });
});

describe('isRetryableError', () => {
  it('marks NETWORK_ERROR as retryable', () => {
    expect(isRetryableError('NETWORK_ERROR')).toBe(true);
  });

  it('marks TIMEOUT as retryable', () => {
    expect(isRetryableError('TIMEOUT')).toBe(true);
  });

  it('marks SERVICE_BUSY as retryable', () => {
    expect(isRetryableError('SERVICE_BUSY')).toBe(true);
  });

  it('marks INTERNAL_ERROR as retryable', () => {
    expect(isRetryableError('INTERNAL_ERROR')).toBe(true);
  });

  it('marks LIBREOFFICE_UNAVAILABLE as not retryable', () => {
    expect(isRetryableError('LIBREOFFICE_UNAVAILABLE')).toBe(false);
  });

  it('marks CONVERSION_FAILED as not retryable', () => {
    expect(isRetryableError('CONVERSION_FAILED')).toBe(false);
  });

  it('marks UNSUPPORTED_FORMAT as not retryable', () => {
    expect(isRetryableError('UNSUPPORTED_FORMAT')).toBe(false);
  });

  it('marks CORRUPTED_DOCUMENT as not retryable', () => {
    expect(isRetryableError('CORRUPTED_DOCUMENT')).toBe(false);
  });

  it('marks VALIDATION_FAILED as not retryable', () => {
    expect(isRetryableError('VALIDATION_FAILED')).toBe(false);
  });

  it('marks FILE_TOO_LARGE as not retryable', () => {
    expect(isRetryableError('FILE_TOO_LARGE')).toBe(false);
  });

  it('marks RATE_LIMITED as not retryable', () => {
    expect(isRetryableError('RATE_LIMITED')).toBe(false);
  });

  it('returns false for unknown error types', () => {
    expect(isRetryableError('UNKNOWN_ERROR' as any)).toBe(false);
  });
});

describe('translateServerError', () => {
  it('translates 400 with format error to UNSUPPORTED_FORMAT', () => {
    const error = translateServerError(400, '{"error": "Invalid format"}');
    expect(error.type).toBe('UNSUPPORTED_FORMAT');
    expect(error.statusCode).toBe(400);
    expect(error.retryable).toBe(false);
  });

  it('translates 400 to CONVERSION_FAILED', () => {
    const error = translateServerError(400, '{"error": "Conversion failed"}');
    expect(error.type).toBe('CONVERSION_FAILED');
  });

  it('translates 404 to CONVERSION_FAILED', () => {
    const error = translateServerError(404, '{"error": "Not found"}');
    expect(error.type).toBe('CONVERSION_FAILED');
    expect(error.message).toContain('Resource not found');
  });

  it('translates 413 to FILE_TOO_LARGE', () => {
    const error = translateServerError(413, '{"error": "File too large"}');
    expect(error.type).toBe('FILE_TOO_LARGE');
    expect(error.retryable).toBe(false);
  });

  it('translates 422 to VALIDATION_FAILED', () => {
    const error = translateServerError(422, '{"error": "Validation failed"}');
    expect(error.type).toBe('VALIDATION_FAILED');
  });

  it('translates 429 to RATE_LIMITED', () => {
    const error = translateServerError(429, '{"error": "Too many requests"}');
    expect(error.type).toBe('RATE_LIMITED');
    expect(error.retryable).toBe(true);
  });

  it('translates 500 to INTERNAL_ERROR', () => {
    const error = translateServerError(500, '{"error": "Server error"}');
    expect(error.type).toBe('INTERNAL_ERROR');
    expect(error.retryable).toBe(true);
  });

  it('translates 503 to SERVICE_BUSY', () => {
    const error = translateServerError(503, '{"error": "Busy"}');
    expect(error.type).toBe('SERVICE_BUSY');
    expect(error.retryable).toBe(true);
  });

  it('handles non-JSON response body', () => {
    const error = translateServerError(500, 'Plain text error');
    expect(error.type).toBe('INTERNAL_ERROR');
    expect(error.message).toBe('Plain text error');
  });

  it('extracts error from LibreOfficeErrorResponse object', () => {
    const response = { error: 'Invalid input', code: 'INVALID', detail: 'More info' };
    const error = translateServerError(400, response);
    expect(error.message).toBe('Invalid input');
    expect(error.code).toBe('INVALID');
  });
});

describe('translateNetworkError', () => {
  it('translates timeout errors to TIMEOUT', () => {
    const error = translateNetworkError(new Error('timeout exceeded'));
    expect(error.type).toBe('TIMEOUT');
    expect(error.retryable).toBe(true);
  });

  it('translates aborted errors to TIMEOUT', () => {
    const error = translateNetworkError(new Error('The operation was aborted'));
    expect(error.type).toBe('TIMEOUT');
  });

  it('translates connection refused to LIBREOFFICE_UNAVAILABLE', () => {
    const error = translateNetworkError(new Error('ECONNREFUSED'));
    expect(error.type).toBe('LIBREOFFICE_UNAVAILABLE');
    expect(error.retryable).toBe(true);
  });

  it('translates fetch failed to LIBREOFFICE_UNAVAILABLE', () => {
    const error = translateNetworkError(new Error('fetch failed'));
    expect(error.type).toBe('LIBREOFFICE_UNAVAILABLE');
  });

  it('translates network errors to NETWORK_ERROR', () => {
    const error = translateNetworkError(new Error('network error occurred'));
    expect(error.type).toBe('NETWORK_ERROR');
    expect(error.retryable).toBe(true);
  });

  it('translates DNS errors to NETWORK_ERROR', () => {
    const error = translateNetworkError(new Error('DNS resolution failed'));
    expect(error.type).toBe('NETWORK_ERROR');
  });

  it('translates unknown errors to NETWORK_ERROR', () => {
    const error = translateNetworkError(new Error('something happened'));
    expect(error.type).toBe('NETWORK_ERROR');
  });
});
