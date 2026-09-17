/**
 * Integrity Validator
 *
 * Validates file integrity including existence, readability, corruption, and format.
 */

import type { ValidationContext, ValidatorResult, ValidationIssue, ValidationType } from './ValidationTypes';

// ── Integrity Validator ─────────────────────────────────────────

export class IntegrityValidator {
  readonly type: ValidationType = 'integrity';

  /**
   * Validate integrity
   */
  async validate(context: ValidationContext): Promise<ValidatorResult> {
    const startTime = Date.now();
    const issues: ValidationIssue[] = [];

    // Check file exists and has data
    if (context.fileData.length === 0) {
      issues.push(this.createIssue('EMPTY_FILE', 'error', 'File is empty', {}));
    }

    // Check file size
    if (context.fileSize <= 0) {
      issues.push(this.createIssue('INVALID_SIZE', 'error', 'File size is invalid', { size: context.fileSize }));
    }

    // Check MIME type
    if (!this.isValidMimeType(context.mimeType)) {
      issues.push(this.createIssue('INVALID_MIME_TYPE', 'error', `Invalid MIME type: ${context.mimeType}`, { mimeType: context.mimeType }));
    }

    // Check file extension matches MIME type
    if (!this.extensionMatchesMimeType(context.filename, context.mimeType)) {
      issues.push(this.createIssue('EXTENSION_MIME_MISMATCH', 'warning', 'File extension does not match MIME type', { filename: context.filename, mimeType: context.mimeType }));
    }

    // Check for corruption (basic header check)
    if (this.isCorrupted(context.fileData, context.mimeType)) {
      issues.push(this.createIssue('CORRUPTED', 'critical', 'File appears to be corrupted', {}));
    }

    const duration = Date.now() - startTime;
    const hasCriticalIssues = issues.some(i => i.severity === 'critical' || i.severity === 'error');
    const hasWarnings = issues.some(i => i.severity === 'warning');

    return {
      validatorType: 'integrity',
      status: hasCriticalIssues ? 'failed' : hasWarnings ? 'warning' : 'passed',
      score: hasCriticalIssues ? 0 : hasWarnings ? 80 : 100,
      issues,
      duration,
      passed: !hasCriticalIssues,
    };
  }

  /**
   * Check if MIME type is valid
   */
  private isValidMimeType(mimeType: string): boolean {
    const validTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'image/png',
      'image/jpeg',
      'image/gif',
      'image/webp',
      'text/html',
      'text/plain',
    ];
    return validTypes.includes(mimeType);
  }

  /**
   * Check if extension matches MIME type
   */
  private extensionMatchesMimeType(filename: string, mimeType: string): boolean {
    const ext = filename.split('.').pop()?.toLowerCase() ?? '';
    const mimeExtMap: Record<string, string[]> = {
      'application/pdf': ['pdf'],
      'application/msword': ['doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
      'application/vnd.ms-excel': ['xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
      'application/vnd.ms-powerpoint': ['ppt'],
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx'],
      'image/png': ['png'],
      'image/jpeg': ['jpg', 'jpeg'],
      'image/gif': ['gif'],
      'image/webp': ['webp'],
      'text/html': ['html', 'htm'],
      'text/plain': ['txt'],
    };
    return mimeExtMap[mimeType]?.includes(ext) ?? false;
  }

  /**
   * Check if file is corrupted
   */
  private isCorrupted(data: Uint8Array, mimeType: string): boolean {
    if (data.length < 4) return true;

    // Check PDF header
    if (mimeType === 'application/pdf') {
      const header = String.fromCharCode(...data.slice(0, 5));
      return header !== '%PDF-';
    }

    // Check DOCX header (PK zip)
    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return data[0] !== 0x50 || data[1] !== 0x4B;
    }

    return false;
  }

  /**
   * Create validation issue
   */
  private createIssue(code: string, severity: 'info' | 'warning' | 'error' | 'critical', message: string, details: Record<string, unknown>): ValidationIssue {
    return {
      issueId: `issue-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      type: 'integrity',
      severity,
      code,
      message,
      details,
      timestamp: new Date(),
    };
  }
}
