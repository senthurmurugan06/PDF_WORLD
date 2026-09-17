import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LibreOfficeMetrics } from '../LibreOfficeMetrics';
import { LibreOfficeClient } from '../LibreOfficeClient';

import type { LibreOfficeConversionMetrics } from '../LibreOfficeTypes';

describe('LibreOfficeMetrics', () => {
  let metrics: LibreOfficeMetrics;
  let mockClient: LibreOfficeClient;

  beforeEach(() => {
    mockClient = {
      getMetrics: vi.fn(),
    } as unknown as LibreOfficeClient;
    metrics = new LibreOfficeMetrics(mockClient);
  });

  function createConversionMetrics(overrides?: Partial<LibreOfficeConversionMetrics>): LibreOfficeConversionMetrics {
    return {
      requestTime: 100,
      uploadTime: 50,
      conversionTime: 200,
      downloadTime: 30,
      totalTime: 280,
      retryCount: 0,
      inputSize: 1024,
      outputSize: 5120,
      ...overrides,
    };
  }

  it('starts with zero records', () => {
    expect(metrics.getTotalConversions()).toBe(0);
    expect(metrics.getSuccessfulConversions()).toBe(0);
    expect(metrics.getFailedConversions()).toBe(0);
  });

  it('records successful conversions', () => {
    metrics.recordConversion(createConversionMetrics({ totalTime: 100 }), true);
    metrics.recordConversion(createConversionMetrics({ totalTime: 200 }), true);

    expect(metrics.getTotalConversions()).toBe(2);
    expect(metrics.getSuccessfulConversions()).toBe(2);
    expect(metrics.getFailedConversions()).toBe(0);
  });

  it('records failed conversions', () => {
    metrics.recordConversion(createConversionMetrics(), true);
    metrics.recordConversion(createConversionMetrics(), false);

    expect(metrics.getSuccessRate()).toBeCloseTo(0.5);
    expect(metrics.getFailureRate()).toBeCloseTo(0.5);
  });

  it('calculates average conversion time', () => {
    metrics.recordConversion(createConversionMetrics({ totalTime: 100 }), true);
    metrics.recordConversion(createConversionMetrics({ totalTime: 200 }), true);
    metrics.recordConversion(createConversionMetrics({ totalTime: 300 }), true);

    expect(metrics.getAverageConversionTime()).toBe(200);
  });

  it('returns 0 for average with no records', () => {
    expect(metrics.getAverageConversionTime()).toBe(0);
    expect(metrics.getAverageUploadTime()).toBe(0);
    expect(metrics.getAverageDownloadTime()).toBe(0);
    expect(metrics.getAverageRetryCount()).toBe(0);
    expect(metrics.getAverageInputSize()).toBe(0);
    expect(metrics.getAverageOutputSize()).toBe(0);
  });

  it('calculates success and failure rates', () => {
    metrics.recordConversion(createConversionMetrics(), true);
    metrics.recordConversion(createConversionMetrics(), true);
    metrics.recordConversion(createConversionMetrics(), false);

    expect(metrics.getSuccessRate()).toBeCloseTo(2 / 3);
    expect(metrics.getFailureRate()).toBeCloseTo(1 / 3);
  });

  it('calculates P95 conversion time', () => {
    for (let i = 0; i < 100; i++) {
      metrics.recordConversion(createConversionMetrics({ totalTime: i + 1 }), true);
    }

    expect(metrics.getP95ConversionTime()).toBeGreaterThanOrEqual(95);
    expect(metrics.getP95ConversionTime()).toBeLessThanOrEqual(96);
  });

  it('calculates P99 conversion time', () => {
    for (let i = 0; i < 100; i++) {
      metrics.recordConversion(createConversionMetrics({ totalTime: i + 1 }), true);
    }

    expect(metrics.getP99ConversionTime()).toBeGreaterThanOrEqual(99);
    expect(metrics.getP99ConversionTime()).toBeLessThanOrEqual(100);
  });

  it('returns 0 for percentiles with no records', () => {
    expect(metrics.getP95ConversionTime()).toBe(0);
    expect(metrics.getP99ConversionTime()).toBe(0);
  });

  it('calculates average upload time', () => {
    metrics.recordConversion(createConversionMetrics({ uploadTime: 10 }), true);
    metrics.recordConversion(createConversionMetrics({ uploadTime: 20 }), true);

    expect(metrics.getAverageUploadTime()).toBe(15);
  });

  it('calculates average download time', () => {
    metrics.recordConversion(createConversionMetrics({ downloadTime: 30 }), true);
    metrics.recordConversion(createConversionMetrics({ downloadTime: 40 }), true);

    expect(metrics.getAverageDownloadTime()).toBe(35);
  });

  it('calculates average retry count', () => {
    metrics.recordConversion(createConversionMetrics({ retryCount: 0 }), true);
    metrics.recordConversion(createConversionMetrics({ retryCount: 2 }), true);
    metrics.recordConversion(createConversionMetrics({ retryCount: 1 }), true);

    expect(metrics.getAverageRetryCount()).toBeCloseTo(1);
  });

  it('calculates average input and output sizes', () => {
    metrics.recordConversion(createConversionMetrics({ inputSize: 1000, outputSize: 5000 }), true);
    metrics.recordConversion(createConversionMetrics({ inputSize: 2000, outputSize: 10000 }), true);

    expect(metrics.getAverageInputSize()).toBe(1500);
    expect(metrics.getAverageOutputSize()).toBe(7500);
  });

  it('clears all records', () => {
    metrics.recordConversion(createConversionMetrics(), true);
    metrics.recordConversion(createConversionMetrics(), true);

    metrics.clear();

    expect(metrics.getTotalConversions()).toBe(0);
    expect(metrics.getSuccessRate()).toBe(0);
  });

  it('limits records to maxRecords', () => {
    for (let i = 0; i < 1100; i++) {
      metrics.recordConversion(createConversionMetrics(), true);
    }

    expect(metrics.getTotalConversions()).toBe(1000);
  });

  it('returns summary with all metrics', () => {
    metrics.recordConversion(createConversionMetrics({ totalTime: 100, uploadTime: 10, downloadTime: 5 }), true);
    metrics.recordConversion(createConversionMetrics({ totalTime: 200, uploadTime: 20, downloadTime: 10 }), false);

    const summary = metrics.getSummary();

    expect(summary.totalConversions).toBe(2);
    expect(summary.successfulConversions).toBe(1);
    expect(summary.failedConversions).toBe(1);
    expect(summary.successRate).toBeCloseTo(0.5);
    expect(summary.averageConversionTime).toBe(150);
    expect(summary.p95ConversionTime).toBe(200);
    expect(summary.p99ConversionTime).toBe(200);
    expect(summary.averageUploadTime).toBe(15);
    expect(summary.averageDownloadTime).toBe(7.5);
  });

  it('stores server metrics when refreshed', async () => {
    const serverMetrics = {
      total_conversions: 100,
      success_rate: 0.95,
      average_conversion_time: 150.5,
      active_jobs: 2,
      queued_jobs: 0,
      uptime: 3600,
      memory_usage: 0.6,
      cpu_usage: 0.3,
      libreoffice_version: '24.2.3',
    };

    vi.mocked(mockClient.getMetrics).mockResolvedValue(serverMetrics as any);

    const result = await metrics.refreshServerMetrics();

    expect(result).toEqual(serverMetrics);
    expect(metrics.getServerMetrics()).toEqual(serverMetrics);
  });

  it('returns cached server metrics on failure', async () => {
    const serverMetrics = { total_conversions: 50 } as any;
    vi.mocked(mockClient.getMetrics).mockResolvedValueOnce(serverMetrics);
    await metrics.refreshServerMetrics();

    vi.mocked(mockClient.getMetrics).mockRejectedValue(new Error('Network error'));
    const result = await metrics.refreshServerMetrics();

    expect(result).toEqual(serverMetrics);
  });

  it('returns null server metrics initially', () => {
    expect(metrics.getServerMetrics()).toBeNull();
  });
});
