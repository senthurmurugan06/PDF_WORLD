import { EngineAdapter } from './EngineAdapter';
import {
  IEngineConfiguration,
  IEngineCapability,
  IEngineHealth,
  IConversionRequest,
  IConversionResult,
  ConversionOperation,
} from './EngineTypes';

interface LibreOfficeServiceHealth {
  status: string;
  libreoffice_version: string;
  service_uptime_seconds: number;
  memory_usage_mb: number;
  cpu_usage_percent: number;
  queue_length: number;
  running_jobs: number;
  completed_jobs: number;
  failed_jobs: number;
}

interface LibreOfficeServiceJob {
  job_id: string;
  status: string;
  progress: number;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  input_filename?: string;
  input_format?: string;
  output_format?: string;
  output_filename?: string;
  file_size_bytes?: number;
  error?: string;
}

interface LibreOfficeServiceMetrics {
  total_conversions: number;
  successful_conversions: number;
  failed_conversions: number;
  success_rate: number;
  average_conversion_time_ms: number;
  p95_conversion_time_ms: number;
  p99_conversion_time_ms: number;
  memory_usage_mb: number;
  cpu_usage_percent: number;
  queue_size: number;
  active_workers: number;
  uptime_seconds: number;
}

export class LibreOfficeAdapter extends EngineAdapter {
  private endpoint: string;
  private apiKey?: string;
  private timeout: number;
  private retryAttempts: number;
  private retryDelay: number;
  private pollInterval: number;
  private healthCache: LibreOfficeServiceHealth | null = null;
  private healthCacheTime: number = 0;
  private healthCacheTTL: number = 30000;

  constructor(
    id: string,
    name: string,
    config?: {
      endpoint?: string;
      apiKey?: string;
      timeout?: number;
      retryAttempts?: number;
      retryDelay?: number;
      pollInterval?: number;
    }
  ) {
    super(id, name, 'libreoffice');
    this.endpoint = config?.endpoint || 'http://localhost:8000';
    this.apiKey = config?.apiKey;
    this.timeout = config?.timeout || 300000;
    this.retryAttempts = config?.retryAttempts || 3;
    this.retryDelay = config?.retryDelay || 1000;
    this.pollInterval = config?.pollInterval || 1000;
  }

  protected async onInitialize(): Promise<void> {
    try {
      const health = await this.checkServiceHealth();
      if (health.status !== 'healthy') {
        throw new Error(`LibreOffice service is not healthy: ${health.status}`);
      }
    } catch (error) {
      throw new Error(`Failed to connect to LibreOffice service at ${this.endpoint}: ${error}`);
    }
  }

  protected async onShutdown(): Promise<void> {
    this.healthCache = null;
  }

  protected async onHealthCheck(): Promise<Omit<IEngineHealth, 'lastHealthCheck' | 'uptime'>> {
    try {
      const health = await this.checkServiceHealth();
      return {
        status: health.status === 'healthy' ? 'healthy' : 'degraded',
        availability: health.status === 'healthy' ? 1 : 0.5,
        crashCount: health.failed_jobs,
        averageRuntime: 5000,
        successRate: health.completed_jobs > 0
          ? health.completed_jobs / (health.completed_jobs + health.failed_jobs)
          : 1,
        failureRate: health.failed_jobs > 0
          ? health.failed_jobs / (health.completed_jobs + health.failed_jobs)
          : 0,
        resourceUsage: health.cpu_usage_percent / 100,
      };
    } catch {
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
  }

  protected onGetCapabilities(): IEngineCapability {
    return {
      formats: [
        'docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt',
        'odt', 'ods', 'odp', 'rtf', 'html', 'txt', 'csv',
      ],
      operations: [
        'word-to-pdf',
        'excel-to-pdf',
        'powerpoint-to-pdf',
        'odf-to-pdf',
        'rtf-to-pdf',
        'html-to-pdf',
        'csv-to-pdf',
      ],
      maxFileSize: 200 * 1024 * 1024,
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
    // Build form data
    const formData = new FormData();
    if (request.file) {
      formData.append('file', request.file, request.fileName || 'document.docx');
    }
    formData.append('output_format', this.mapOutputFormat(request.outputFormat || 'pdf'));
    formData.append('quality', request.quality || 'standard');

    if (request.pdfCompliance) {
      formData.append('pdf_compliance', request.pdfCompliance);
    }

    if (request.timeout) {
      formData.append('timeout', String(request.timeout));
    }

    // Submit conversion job
    const response = await this.fetchWithRetry<LibreOfficeServiceJob>(
      `${this.endpoint}/api/v1/convert`,
      {
        method: 'POST',
        body: formData,
      }
    );

    const jobId = response.job_id;

    // Poll for completion
    const result = await this.pollJobCompletion(jobId);

    if (result.status === 'failed') {
      return {
        success: false,
        data: new Uint8Array(),
        mimeType: 'application/pdf',
        qualityScore: 0,
        similarityScore: 0,
        warnings: [],
        error: result.error || 'Conversion failed',
      };
    }

    // Download the converted file
    const outputData = await this.downloadOutput(jobId);

    return {
      success: true,
      data: outputData,
      mimeType: this.getMimeType(request.outputFormat || 'pdf'),
      qualityScore: 0.92,
      similarityScore: 0.95,
      warnings: [],
    };
  }

  supportsOperation(operation: ConversionOperation): boolean {
    const capabilities = this.onGetCapabilities();
    return capabilities.operations.includes(operation);
  }

  /**
   * Get metrics from the LibreOffice service.
   */
  async fetchServiceMetrics(): Promise<LibreOfficeServiceMetrics> {
    return this.fetchWithRetry<LibreOfficeServiceMetrics>(
      `${this.endpoint}/api/v1/metrics`
    );
  }

  /**
   * Get status of a specific job.
   */
  async getJobStatus(jobId: string): Promise<LibreOfficeServiceJob> {
    return this.fetchWithRetry<LibreOfficeServiceJob>(
      `${this.endpoint}/api/v1/jobs/${jobId}`
    );
  }

  /**
   * Cancel a running job.
   */
  async cancelJob(jobId: string): Promise<void> {
    await this.fetchWithRetry(
      `${this.endpoint}/api/v1/jobs/${jobId}/cancel`,
      { method: 'POST' }
    );
  }

  /**
   * Check service health with caching.
   */
  private async checkServiceHealth(): Promise<LibreOfficeServiceHealth> {
    const now = Date.now();
    if (this.healthCache && now - this.healthCacheTime < this.healthCacheTTL) {
      return this.healthCache;
    }

    const health = await this.fetchWithRetry<LibreOfficeServiceHealth>(
      `${this.endpoint}/api/v1/health`
    );

    this.healthCache = health;
    this.healthCacheTime = now;

    return health;
  }

  /**
   * Fetch with retry logic.
   */
  private async fetchWithRetry<T>(
    url: string,
    options?: RequestInit
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.retryAttempts; attempt++) {
      try {
        const headers: Record<string, string> = {
          ...((options?.headers as Record<string, string>) || {}),
        };

        if (this.apiKey) {
          headers['Authorization'] = `Bearer ${this.apiKey}`;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        const response = await fetch(url, {
          ...options,
          headers,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errorBody = await response.text();
          throw new Error(`HTTP ${response.status}: ${errorBody}`);
        }

        return await response.json() as T;
      } catch (error) {
        lastError = error as Error;

        if (attempt < this.retryAttempts) {
          await new Promise(resolve =>
            setTimeout(resolve, this.retryDelay * (attempt + 1))
          );
        }
      }
    }

    throw lastError || new Error('Fetch failed after retries');
  }

  /**
   * Poll job until completion.
   */
  private async pollJobCompletion(
    jobId: string
  ): Promise<LibreOfficeServiceJob> {
    const maxPolls = Math.ceil(this.timeout / this.pollInterval);
    let polls = 0;

    while (polls < maxPolls) {
      const job = await this.getJobStatus(jobId);

      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        return job;
      }

      await new Promise(resolve => setTimeout(resolve, this.pollInterval));
      polls++;
    }

    throw new Error(`Job ${jobId} timed out after ${this.timeout}ms`);
  }

  /**
   * Download converted file output.
   */
  private async downloadOutput(jobId: string): Promise<Uint8Array> {
    const response = await fetch(
      `${this.endpoint}/api/v1/convert/${jobId}/download`
    );

    if (!response.ok) {
      throw new Error(`Failed to download output: ${response.statusText}`);
    }

    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
  }

  /**
   * Map output format to service format.
   */
  private mapOutputFormat(format: string): string {
    const formatMap: Record<string, string> = {
      pdf: 'pdf',
      'pdf/a': 'pdf/a',
      png: 'png',
      jpeg: 'jpeg',
      jpg: 'jpeg',
      svg: 'svg',
    };
    return formatMap[format.toLowerCase()] || 'pdf';
  }

  /**
   * Get MIME type for output format.
   */
  private getMimeType(format: string): string {
    const mimeMap: Record<string, string> = {
      pdf: 'application/pdf',
      'pdf/a': 'application/pdf',
      png: 'image/png',
      jpeg: 'image/jpeg',
      jpg: 'image/jpeg',
      svg: 'image/svg+xml',
    };
    return mimeMap[format.toLowerCase()] || 'application/pdf';
  }
}

/**
 * Factory function to create LibreOfficeAdapter.
 */
export function createLibreOfficeAdapter(
  id: string,
  name: string,
  config: IEngineConfiguration
): LibreOfficeAdapter {
  return new LibreOfficeAdapter(id, name, {
    endpoint: config.endpoint,
    apiKey: (config as unknown as Record<string, unknown>).apiKey as string,
    timeout: (config as unknown as Record<string, unknown>).timeout as number,
    retryAttempts: (config as unknown as Record<string, unknown>).retryAttempts as number,
    retryDelay: (config as unknown as Record<string, unknown>).retryDelay as number,
    pollInterval: (config as unknown as Record<string, unknown>).pollInterval as number,
  });
}
