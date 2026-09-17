import { describe, it, expect } from 'vitest';
import { DEFAULT_LIBREOFFICE_CONFIG, mergeConfig } from '../LibreOfficeConfig';

describe('LibreOfficeConfig', () => {
  it('exports default config', () => {
    expect(DEFAULT_LIBREOFFICE_CONFIG).toBeDefined();
    expect(DEFAULT_LIBREOFFICE_CONFIG.endpoint).toBe('http://localhost:8000');
    expect(DEFAULT_LIBREOFFICE_CONFIG.maxRetries).toBe(3);
    expect(DEFAULT_LIBREOFFICE_CONFIG.conversionTimeout).toBe(300000);
    expect(DEFAULT_LIBREOFFICE_CONFIG.maxFileSize).toBe(200 * 1024 * 1024);
  });

  it('has correct default quality and output format', () => {
    expect(DEFAULT_LIBREOFFICE_CONFIG.defaultQuality).toBe('standard');
    expect(DEFAULT_LIBREOFFICE_CONFIG.defaultOutputFormat).toBe('pdf');
  });

  it('has correct circuit breaker settings', () => {
    expect(DEFAULT_LIBREOFFICE_CONFIG.circuitBreakerThreshold).toBe(5);
    expect(DEFAULT_LIBREOFFICE_CONFIG.circuitBreakerResetMs).toBe(60000);
  });

  it('has correct timeouts', () => {
    expect(DEFAULT_LIBREOFFICE_CONFIG.connectionTimeout).toBe(5000);
    expect(DEFAULT_LIBREOFFICE_CONFIG.uploadTimeout).toBe(30000);
    expect(DEFAULT_LIBREOFFICE_CONFIG.conversionTimeout).toBe(300000);
    expect(DEFAULT_LIBREOFFICE_CONFIG.downloadTimeout).toBe(60000);
    expect(DEFAULT_LIBREOFFICE_CONFIG.requestTimeout).toBe(360000);
    expect(DEFAULT_LIBREOFFICE_CONFIG.pollingInterval).toBe(1000);
    expect(DEFAULT_LIBREOFFICE_CONFIG.healthCheckInterval).toBe(30000);
  });

  it('includes common input formats', () => {
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedInputFormats).toContain('docx');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedInputFormats).toContain('xlsx');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedInputFormats).toContain('pptx');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedInputFormats).toContain('html');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedInputFormats).toContain('csv');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedInputFormats).toContain('rtf');
  });

  it('includes common output formats', () => {
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedOutputFormats).toContain('pdf');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedOutputFormats).toContain('pdf/a');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedOutputFormats).toContain('png');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedOutputFormats).toContain('jpeg');
    expect(DEFAULT_LIBREOFFICE_CONFIG.supportedOutputFormats).toContain('svg');
  });
});

describe('mergeConfig', () => {
  it('merges partial config with defaults', () => {
    const merged = mergeConfig({ endpoint: 'http://custom:9000' });

    expect(merged.endpoint).toBe('http://custom:9000');
    expect(merged.maxRetries).toBe(DEFAULT_LIBREOFFICE_CONFIG.maxRetries);
    expect(merged.conversionTimeout).toBe(DEFAULT_LIBREOFFICE_CONFIG.conversionTimeout);
  });

  it('allows overriding multiple properties', () => {
    const merged = mergeConfig({
      endpoint: 'http://custom:9000',
      maxRetries: 5,
      conversionTimeout: 600000,
      enableOutputValidation: false,
    });

    expect(merged.endpoint).toBe('http://custom:9000');
    expect(merged.maxRetries).toBe(5);
    expect(merged.conversionTimeout).toBe(600000);
    expect(merged.enableOutputValidation).toBe(false);
  });

  it('does not modify original default config', () => {
    mergeConfig({ endpoint: 'http://changed:9000' });

    expect(DEFAULT_LIBREOFFICE_CONFIG.endpoint).toBe('http://localhost:8000');
  });

  it('preserves readonly arrays when not overridden', () => {
    const merged = mergeConfig({ endpoint: 'http://custom:9000' });
    expect(merged.supportedInputFormats).toEqual(DEFAULT_LIBREOFFICE_CONFIG.supportedInputFormats);
    expect(merged.supportedOutputFormats).toEqual(DEFAULT_LIBREOFFICE_CONFIG.supportedOutputFormats);
  });
});
