// ============================================================
// LibreOffice Adapter
// Main adapter integrating LibreOffice Conversion Service
// with the Engine Adapter Framework
// ============================================================

import { EngineAdapter } from '../../engineFramework/EngineAdapter';
import type {
  
  IEngineCapability,
  IEngineHealth,
  IConversionRequest,
  IConversionResult,
  ConversionOperation,
} from '../../engineFramework/EngineTypes';

import type { LibreOfficeAdapterConfig } from './LibreOfficeConfig';
import { mergeConfig } from './LibreOfficeConfig';

import type {
  
  LibreOfficeOutputFormat,
  LibreOfficeQuality,
  LibreOfficeConversionMetrics,
} from './LibreOfficeTypes';
import { LibreOfficeError } from './LibreOfficeErrors';
import { LibreOfficeClient } from './LibreOfficeClient';
import { LibreOfficeHealth } from './LibreOfficeHealth';
import { LibreOfficeCapabilities } from './LibreOfficeCapabilities';
import { LibreOfficeMetrics } from './LibreOfficeMetrics';
import { LibreOfficeValidator } from './LibreOfficeValidator';
import { LibreOfficeEventEmitter } from './LibreOfficeEvents';

export class LibreOfficeAdapter extends EngineAdapter {
  private loConfig: LibreOfficeAdapterConfig;
  private client: LibreOfficeClient;
  private healthMonitor: LibreOfficeHealth;
  private capabilities: LibreOfficeCapabilities;
  private metrics: LibreOfficeMetrics;
  private validator: LibreOfficeValidator;
  private events: LibreOfficeEventEmitter;
  private activeJobs = new Map<string, AbortController>();

  constructor(
    id: string,
    name: string,
    config?: Partial<LibreOfficeAdapterConfig>
  ) {
    super(id, name, 'libreoffice');
    this.loConfig = mergeConfig(config ?? {});
    this.client = new LibreOfficeClient(this.loConfig);
    this.events = new LibreOfficeEventEmitter();
    this.healthMonitor = new LibreOfficeHealth(this.client, this.events, id);
    this.capabilities = new LibreOfficeCapabilities(this.client);
    this.metrics = new LibreOfficeMetrics(this.client);
    this.validator = new LibreOfficeValidator();
  }

  // ============================================================
  // EngineAdapter Implementation
  // ============================================================

  protected async onInitialize(): Promise<void> {
    const health = await this.client.healthCheck();

    if (health.status === 'unhealthy') {
      throw new LibreOfficeError(
        'LIBREOFFICE_UNAVAILABLE',
        `LibreOffice service is unhealthy: ${health.status}`
      );
    }

    await this.capabilities.discover();
    this.healthMonitor.start(this.loConfig.healthCheckInterval);
    this.events.emitConnected(this.id, health.libreoffice_version);
  }

  protected async onShutdown(): Promise<void> {
    this.healthMonitor.stop();

    for (const [jobId, controller] of this.activeJobs) {
      controller.abort();
      this.activeJobs.delete(jobId);
    }

    this.events.emitDisconnected(this.id);
  }

  protected async onHealthCheck(): Promise<Omit<IEngineHealth, 'lastHealthCheck' | 'uptime'>> {
    const health = await this.healthMonitor.check();

    if (!health) {
      return {
        status: 'unhealthy',
        availability: 0,
        crashCount: 0,
        averageRuntime: 0,
        successRate: 0,
        failureRate: 1,
        resourceUsage: 0,
      };
    }

    return {
      status: health.status,
      availability: health.status === 'healthy' ? 1 : health.status === 'degraded' ? 0.5 : 0,
      crashCount: health.failed_jobs,
      averageRuntime: this.metrics.getAverageConversionTime(),
      successRate: this.metrics.getSuccessRate(),
      failureRate: this.metrics.getFailureRate(),
      resourceUsage: health.cpu_usage_percent / 100,
    };
  }

  protected onGetCapabilities(): IEngineCapability {
    const cached = this.capabilities.getCached();
    if (cached) return cached;

    return {
      formats: [...this.loConfig.supportedInputFormats],
      operations: ['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf'],
      maxFileSize: this.loConfig.maxFileSize,
      maxPages: 10000,
      maxResolution: 600,
      ocrSupport: false,
      passwordSupport: true,
      digitalSignatureSupport: true,
      pdfaSupport: true,
      fontEmbedding: true,
      metadataPreservation: true,
      accessibilitySupport: true,
      unicodeSupport: true,
    };
  }

  protected async onExecute(
    request: IConversionRequest
  ): Promise<Omit<IConversionResult, 'conversionTime' | 'engineId'>> {
    const startTime = Date.now();
    const jobId = crypto.randomUUID();

    this.events.emitConversionStarted(this.id, jobId, request.inputFormat);

    try {
      // Validate health
      if (!this.healthMonitor.isAvailable()) {
        throw new LibreOfficeError('SERVICE_BUSY', 'LibreOffice service is not available');
      }

      // Convert input data to File
      const file = this.dataToFile(request.data, request.inputFormat);

      // Upload and start conversion
      const uploadStart = Date.now();
      const conversionResponse = await this.submitConversionWithRetry(request, file, jobId);
      const uploadTime = Date.now() - uploadStart;

      // Poll for completion
      const conversionStart = Date.now();
      const completedJob = await this.pollJobCompletion(conversionResponse.job_id, jobId);
      const conversionTime = Date.now() - conversionStart;

      if (completedJob.status === 'failed') {
        throw new LibreOfficeError(
          'CONVERSION_FAILED',
          completedJob.error || 'Conversion failed on server',
          { jobId }
        );
      }

      // Download output
      const downloadStart = Date.now();
      const outputBlob = await this.client.downloadOutput(completedJob.job_id);
      const outputData = new Uint8Array(await outputBlob.arrayBuffer());
      const downloadTime = Date.now() - downloadStart;

      // Validate output
      if (this.loConfig.enableOutputValidation) {
        const outputFormat = this.mapOutputFormat(request.outputFormat);
        const validation = this.validator.validateOutput(outputData, outputFormat);

        if (!validation.valid) {
          throw new LibreOfficeError(
            'VALIDATION_FAILED',
            `Output validation failed: ${validation.errors.join(', ')}`,
            { jobId }
          );
        }
      }

      // Record metrics
      const totalTime = Date.now() - startTime;
      const conversionMetrics: LibreOfficeConversionMetrics = {
        requestTime: startTime,
        uploadTime,
        conversionTime,
        downloadTime,
        totalTime,
        retryCount: 0,
        inputSize: file.size,
        outputSize: outputData.length,
      };

      this.metrics.recordConversion(conversionMetrics, true);
      this.healthMonitor.recordSuccess();
      this.events.emitConversionCompleted(this.id, jobId, conversionMetrics);

      return {
        success: true,
        data: outputData,
        mimeType: this.getMimeType(request.outputFormat),
        fileName: `converted.${this.getExtension(request.outputFormat)}`,
        qualityScore: 0.92,
        similarityScore: 0.95,
        warnings: [],
        metadata: {
          jobId: completedJob.job_id,
          libreOfficeVersion: this.capabilities.getVersion()?.libreoffice_version,
        },
      };
    } catch (error) {
      this.healthMonitor.recordFailure();

      const loError = error instanceof LibreOfficeError
        ? error
        : new LibreOfficeError('INTERNAL_ERROR', (error as Error).message, { jobId });

      this.metrics.recordConversion(
        {
          requestTime: startTime,
          uploadTime: 0,
          conversionTime: 0,
          downloadTime: 0,
          totalTime: Date.now() - startTime,
          retryCount: 0,
          inputSize: 0,
          outputSize: 0,
        },
        false
      );

      this.events.emitConversionFailed(this.id, jobId, loError.message);

      throw loError;
    }
  }

  // ============================================================
  // Public API Methods
  // ============================================================

  supportsOperation(operation: ConversionOperation): boolean {
    const caps = this.onGetCapabilities();
    return caps.operations.includes(operation);
  }

  async cancelJob(jobId: string): Promise<boolean> {
    const controller = this.activeJobs.get(jobId);
    if (controller) {
      controller.abort();
      this.activeJobs.delete(jobId);
    }

    try {
      await this.client.cancelJob(jobId);
      return true;
    } catch {
      return false;
    }
  }

  getEvents(): LibreOfficeEventEmitter {
    return this.events;
  }

  getClient(): LibreOfficeClient {
    return this.client;
  }

  getHealthMonitor(): LibreOfficeHealth {
    return this.healthMonitor;
  }

  getCapabilitiesManager(): LibreOfficeCapabilities {
    return this.capabilities;
  }

  getMetricsCollector(): LibreOfficeMetrics {
    return this.metrics;
  }

  getValidator(): LibreOfficeValidator {
    return this.validator;
  }

  getLoConfig(): LibreOfficeAdapterConfig {
    return this.loConfig;
  }

  // ============================================================
  // Private Methods
  // ============================================================

  private dataToFile(
    data: ArrayBuffer | Uint8Array | string,
    inputFormat: string
  ): File {
    const uint8Data = typeof data === 'string'
      ? new TextEncoder().encode(data)
      : data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : data;

    const blob = new Blob([uint8Data as BlobPart]);
    return new File([blob], `document.${inputFormat}`, {
      type: this.getMimeType(inputFormat),
    });
  }

  private async submitConversionWithRetry(
    request: IConversionRequest,
    file: File,
    _jobId: string
  ): Promise<{ job_id: string }> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.loConfig.maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          const delay = this.calculateBackoff(attempt);
          this.events.emitRetryStarted(this.id, attempt, lastError?.message || 'Unknown');
          await new Promise(resolve => setTimeout(resolve, delay));
        }

        const outputFormat = this.mapOutputFormat(request.outputFormat);
        const quality = this.mapQuality(request.options?.quality as string);

        const response = await this.client.submitAsyncConversion({
          file,
          inputFormat: request.inputFormat,
          outputFormat,
          quality,
          timeout: this.loConfig.conversionTimeout,
        });

        return response;
      } catch (error) {
        lastError = error as Error;

        if (error instanceof LibreOfficeError && !error.retryable) {
          throw error;
        }

        if (attempt === this.loConfig.maxRetries) {
          throw error;
        }
      }
    }

    throw lastError || new LibreOfficeError('INTERNAL_ERROR', 'Max retries exceeded');
  }

  private async pollJobCompletion(
    serverJobId: string,
    localJobId: string
  ): Promise<{ status: string; error?: string; job_id: string }> {
    const maxPolls = Math.ceil(this.loConfig.conversionTimeout / this.loConfig.pollingInterval);
    const controller = new AbortController();
    this.activeJobs.set(localJobId, controller);

    try {
      for (let i = 0; i < maxPolls; i++) {
        if (controller.signal.aborted) {
          throw new LibreOfficeError('TIMEOUT', 'Job cancelled');
        }

        const status = await this.client.getJobStatus(serverJobId);

        if (status.status === 'completed' || status.status === 'failed' || status.status === 'cancelled') {
          return status;
        }

        await new Promise(resolve => setTimeout(resolve, this.loConfig.pollingInterval));
      }

      throw new LibreOfficeError('TIMEOUT', `Job timed out after ${this.loConfig.conversionTimeout}ms`);
    } finally {
      this.activeJobs.delete(localJobId);
    }
  }

  private calculateBackoff(attempt: number): number {
    const exponential = this.loConfig.baseBackoffMs * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 0.1 * exponential;
    return Math.min(exponential + jitter, this.loConfig.maxBackoffMs);
  }

  private mapOutputFormat(format: string): LibreOfficeOutputFormat {
    const formatMap: Record<string, LibreOfficeOutputFormat> = {
      pdf: 'pdf',
      'pdf/a': 'pdf/a',
      png: 'png',
      jpeg: 'jpeg',
      jpg: 'jpeg',
      svg: 'svg',
    };
    return formatMap[format.toLowerCase()] || this.loConfig.defaultOutputFormat;
  }

  private mapQuality(quality?: string): LibreOfficeQuality {
    if (!quality) return this.loConfig.defaultQuality;
    const qualityMap: Record<string, LibreOfficeQuality> = {
      draft: 'draft',
      standard: 'standard',
      high: 'high',
      presentation: 'presentation',
    };
    return qualityMap[quality.toLowerCase()] || this.loConfig.defaultQuality;
  }

  private getMimeType(format: string): string {
    const mimeMap: Record<string, string> = {
      pdf: 'application/pdf',
      'pdf/a': 'application/pdf',
      png: 'image/png',
      jpeg: 'image/jpeg',
      jpg: 'image/jpeg',
      svg: 'image/svg+xml',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    };
    return mimeMap[format.toLowerCase()] || 'application/octet-stream';
  }

  private getExtension(format: string): string {
    const extMap: Record<string, string> = {
      pdf: 'pdf',
      'pdf/a': 'pdf',
      png: 'png',
      jpeg: 'jpeg',
      jpg: 'jpeg',
      svg: 'svg',
    };
    return extMap[format.toLowerCase()] || 'bin';
  }
}

/**
 * Factory function to create LibreOfficeAdapter.
 */
export function createLibreOfficeAdapter(
  id: string,
  name: string,
  config?: Partial<LibreOfficeAdapterConfig>
): LibreOfficeAdapter {
  return new LibreOfficeAdapter(id, name, config);
}
