/**
 * Conversion Logger
 *
 * Structured logging for Office-to-PDF conversion operations.
 * Records all required fields per the specification.
 */

import type { ConversionLogEntry } from '../engineAdapters/LibreOfficeHeadless/types';

export interface ConversionLoggerConfig {
  maxEntries: number;
  enableConsoleLogging: boolean;
  enableFileLogging: boolean;
  logFilePath: string;
}

const DEFAULT_LOGGER_CONFIG: ConversionLoggerConfig = {
  maxEntries: 10000,
  enableConsoleLogging: false,
  enableFileLogging: false,
  logFilePath: '/tmp/pdfworld-conversions.log',
};

export class ConversionLogger {
  private entries: ConversionLogEntry[] = [];
  private config: ConversionLoggerConfig;

  constructor(config?: Partial<ConversionLoggerConfig>) {
    this.config = { ...DEFAULT_LOGGER_CONFIG, ...config };
  }

  /**
   * Log a conversion entry.
   */
  log(entry: ConversionLogEntry): void {
    this.entries.push(entry);

    // Trim old entries
    if (this.entries.length > this.config.maxEntries) {
      this.entries = this.entries.slice(-this.config.maxEntries);
    }

    // Console logging
    if (this.config.enableConsoleLogging) {
      this.logToConsole(entry);
    }
  }

  /**
   * Get all logged entries.
   */
  getEntries(): readonly ConversionLogEntry[] {
    return [...this.entries];
  }

  /**
   * Get entries filtered by criteria.
   */
  queryEntries(filters: {
    inputFormat?: string;
    engine?: string;
    validationStatus?: 'passed' | 'failed' | 'warning';
    minQualityScore?: number;
    maxQualityScore?: number;
    startDate?: Date;
    endDate?: Date;
  }): ConversionLogEntry[] {
    return this.entries.filter(entry => {
      if (filters.inputFormat && entry.inputFormat !== filters.inputFormat) return false;
      if (filters.engine && entry.engine !== filters.engine) return false;
      if (filters.validationStatus && entry.validationStatus !== filters.validationStatus) return false;
      if (filters.minQualityScore !== undefined && entry.qualityScore < filters.minQualityScore) return false;
      if (filters.maxQualityScore !== undefined && entry.qualityScore > filters.maxQualityScore) return false;
      if (filters.startDate && entry.startTime < filters.startDate) return false;
      if (filters.endDate && entry.endTime > filters.endDate) return false;
      return true;
    });
  }

  /**
   * Get aggregate statistics.
   */
  getStatistics(): {
    totalConversions: number;
    successfulConversions: number;
    failedConversions: number;
    averageQualityScore: number;
    averageDuration: number;
    blankPageRate: number;
    formatBreakdown: Record<string, number>;
  } {
    const total = this.entries.length;
    const successful = this.entries.filter(e => e.validationStatus === 'passed').length;
    const failed = this.entries.filter(e => e.validationStatus === 'failed').length;

    const avgQuality = total > 0
      ? this.entries.reduce((sum, e) => sum + e.qualityScore, 0) / total
      : 0;

    const avgDuration = total > 0
      ? this.entries.reduce((sum, e) => sum + e.duration, 0) / total
      : 0;

    const totalBlankPages = this.entries.reduce((sum, e) => sum + e.blankPages.length, 0);
    const totalPages = this.entries.reduce((sum, e) => sum + e.pageCount, 0);

    const formatBreakdown: Record<string, number> = {};
    for (const entry of this.entries) {
      formatBreakdown[entry.inputFormat] = (formatBreakdown[entry.inputFormat] || 0) + 1;
    }

    return {
      totalConversions: total,
      successfulConversions: successful,
      failedConversions: failed,
      averageQualityScore: Math.round(avgQuality),
      averageDuration: Math.round(avgDuration),
      blankPageRate: totalPages > 0 ? totalBlankPages / totalPages : 0,
      formatBreakdown,
    };
  }

  /**
   * Clear all logged entries.
   */
  clear(): void {
    this.entries = [];
  }

  /**
   * Log to console in a structured format.
   */
  private logToConsole(entry: ConversionLogEntry): void {
    const status = entry.validationStatus === 'passed' ? '✓' : '✗';
    console.log(
      `[${status}] ${entry.conversionId} | ` +
      `${entry.inputFormat} → PDF | ` +
      `${entry.pageCount} pages | ` +
      `score: ${entry.qualityScore} | ` +
      `${entry.duration}ms | ` +
      `blank: ${entry.blankPages.length}`
    );
  }
}

/**
 * Singleton logger instance.
 */
export const conversionLogger = new ConversionLogger();
