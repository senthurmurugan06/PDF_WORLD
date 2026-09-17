// ============================================================
// LibreOffice Metrics
// Performance metrics collection and reporting
// ============================================================

import type { LibreOfficeClient } from './LibreOfficeClient';
import type { LibreOfficeConversionMetrics, LibreOfficeMetricsResponse } from './LibreOfficeTypes';

interface ConversionRecord {
  readonly timestamp: number;
  readonly metrics: LibreOfficeConversionMetrics;
  readonly success: boolean;
}

export class LibreOfficeMetrics {
  private client: LibreOfficeClient;
  private records: ConversionRecord[] = [];
  private maxRecords = 1000;
  private serverMetrics: LibreOfficeMetricsResponse | null = null;

  constructor(client: LibreOfficeClient) {
    this.client = client;
  }

  recordConversion(metrics: LibreOfficeConversionMetrics, success: boolean): void {
    this.records.push({
      timestamp: Date.now(),
      metrics,
      success,
    });

    if (this.records.length > this.maxRecords) {
      this.records = this.records.slice(-this.maxRecords);
    }
  }

  async refreshServerMetrics(): Promise<LibreOfficeMetricsResponse | null> {
    try {
      this.serverMetrics = await this.client.getMetrics();
      return this.serverMetrics;
    } catch {
      return this.serverMetrics;
    }
  }

  getServerMetrics(): LibreOfficeMetricsResponse | null {
    return this.serverMetrics;
  }

  getAverageConversionTime(): number {
    if (this.records.length === 0) return 0;
    const total = this.records.reduce((sum, r) => sum + r.metrics.totalTime, 0);
    return total / this.records.length;
  }

  getSuccessRate(): number {
    if (this.records.length === 0) return 0;
    const successes = this.records.filter(r => r.success).length;
    return successes / this.records.length;
  }

  getFailureRate(): number {
    return 1 - this.getSuccessRate();
  }

  getAverageUploadTime(): number {
    if (this.records.length === 0) return 0;
    const total = this.records.reduce((sum, r) => sum + r.metrics.uploadTime, 0);
    return total / this.records.length;
  }

  getAverageDownloadTime(): number {
    if (this.records.length === 0) return 0;
    const total = this.records.reduce((sum, r) => sum + r.metrics.downloadTime, 0);
    return total / this.records.length;
  }

  getAverageRetryCount(): number {
    if (this.records.length === 0) return 0;
    const total = this.records.reduce((sum, r) => sum + r.metrics.retryCount, 0);
    return total / this.records.length;
  }

  getP95ConversionTime(): number {
    if (this.records.length === 0) return 0;
    const sorted = [...this.records]
      .sort((a, b) => a.metrics.totalTime - b.metrics.totalTime);
    const idx = Math.floor(sorted.length * 0.95);
    return sorted[Math.min(idx, sorted.length - 1)]?.metrics.totalTime || 0;
  }

  getP99ConversionTime(): number {
    if (this.records.length === 0) return 0;
    const sorted = [...this.records]
      .sort((a, b) => a.metrics.totalTime - b.metrics.totalTime);
    const idx = Math.floor(sorted.length * 0.99);
    return sorted[Math.min(idx, sorted.length - 1)]?.metrics.totalTime || 0;
  }

  getTotalConversions(): number {
    return this.records.length;
  }

  getSuccessfulConversions(): number {
    return this.records.filter(r => r.success).length;
  }

  getFailedConversions(): number {
    return this.records.filter(r => !r.success).length;
  }

  getAverageInputSize(): number {
    if (this.records.length === 0) return 0;
    const total = this.records.reduce((sum, r) => sum + r.metrics.inputSize, 0);
    return total / this.records.length;
  }

  getAverageOutputSize(): number {
    if (this.records.length === 0) return 0;
    const total = this.records.reduce((sum, r) => sum + r.metrics.outputSize, 0);
    return total / this.records.length;
  }

  clear(): void {
    this.records = [];
  }

  getSummary(): Record<string, number> {
    return {
      totalConversions: this.getTotalConversions(),
      successfulConversions: this.getSuccessfulConversions(),
      failedConversions: this.getFailedConversions(),
      successRate: this.getSuccessRate(),
      averageConversionTime: this.getAverageConversionTime(),
      p95ConversionTime: this.getP95ConversionTime(),
      p99ConversionTime: this.getP99ConversionTime(),
      averageUploadTime: this.getAverageUploadTime(),
      averageDownloadTime: this.getAverageDownloadTime(),
      averageRetryCount: this.getAverageRetryCount(),
      averageInputSize: this.getAverageInputSize(),
      averageOutputSize: this.getAverageOutputSize(),
    };
  }
}
