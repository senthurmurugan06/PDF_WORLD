// ============================================================
// LibreOffice Client
// HTTP client for communicating with the REST API
// ============================================================

import type { LibreOfficeAdapterConfig } from './LibreOfficeConfig';
import { mergeConfig } from './LibreOfficeConfig';
import type {
  LibreOfficeHealthResponse,
  LibreOfficeVersionResponse,
  LibreOfficeConversionResponse,
  LibreOfficeJobStatusResponse,
  LibreOfficeMetricsResponse,
} from './LibreOfficeTypes';
import { translateServerError, translateNetworkError } from './LibreOfficeErrors';


export class LibreOfficeClient {
  private config: LibreOfficeAdapterConfig;

  constructor(config: LibreOfficeAdapterConfig) {
    this.config = mergeConfig(config as Partial<LibreOfficeAdapterConfig>);
  }

  updateConfig(config: Partial<LibreOfficeAdapterConfig>): void {
    this.config = mergeConfig({ ...this.config, ...config });
  }

  getConfig(): LibreOfficeAdapterConfig {
    return this.config;
  }

  async healthCheck(): Promise<LibreOfficeHealthResponse> {
    return this.request<LibreOfficeHealthResponse>('GET', '/api/v1/health');
  }

  async getVersion(): Promise<LibreOfficeVersionResponse> {
    return this.request<LibreOfficeVersionResponse>('GET', '/api/v1/version');
  }

  async submitConversion(params: {
    file: File | Blob;
    inputFormat?: string;
    outputFormat?: string;
    quality?: string;
    pdfCompliance?: string;
    timeout?: number;
    callbackUrl?: string;
  }): Promise<LibreOfficeConversionResponse> {
    const formData = new FormData();
    formData.append('file', params.file);

    if (params.inputFormat) formData.append('input_format', params.inputFormat);
    if (params.outputFormat) formData.append('output_format', params.outputFormat);
    if (params.quality) formData.append('quality', params.quality);
    if (params.pdfCompliance) formData.append('pdf_compliance', params.pdfCompliance);
    if (params.timeout) formData.append('timeout', String(params.timeout));
    if (params.callbackUrl) formData.append('callback_url', params.callbackUrl);

    return this.request<LibreOfficeConversionResponse>('POST', '/api/v1/convert', {
      body: formData,
      timeout: this.config.uploadTimeout,
    });
  }

  async submitAsyncConversion(params: {
    file: File | Blob;
    inputFormat?: string;
    outputFormat?: string;
    quality?: string;
    pdfCompliance?: string;
    timeout?: number;
    callbackUrl?: string;
  }): Promise<LibreOfficeConversionResponse> {
    const formData = new FormData();
    formData.append('file', params.file);

    if (params.inputFormat) formData.append('input_format', params.inputFormat);
    if (params.outputFormat) formData.append('output_format', params.outputFormat);
    if (params.quality) formData.append('quality', params.quality);
    if (params.pdfCompliance) formData.append('pdf_compliance', params.pdfCompliance);
    if (params.timeout) formData.append('timeout', String(params.timeout));
    if (params.callbackUrl) formData.append('callback_url', params.callbackUrl);

    return this.request<LibreOfficeConversionResponse>('POST', '/api/v1/convert/async', {
      body: formData,
      timeout: this.config.uploadTimeout,
    });
  }

  async getJobStatus(jobId: string): Promise<LibreOfficeJobStatusResponse> {
    return this.request<LibreOfficeJobStatusResponse>('GET', `/api/v1/jobs/${jobId}`);
  }

  async cancelJob(jobId: string): Promise<{ job_id: string; status: string; message: string }> {
    return this.request('POST', `/api/v1/jobs/${jobId}/cancel`);
  }

  async downloadOutput(jobId: string): Promise<Blob> {
    const response = await this.rawRequest('GET', `/api/v1/convert/${jobId}/download`, {
      timeout: this.config.downloadTimeout,
    });

    if (!response.ok) {
      const body = await response.text();
      throw translateServerError(response.status, body);
    }

    return response.blob();
  }

  async getMetrics(): Promise<LibreOfficeMetricsResponse> {
    return this.request<LibreOfficeMetricsResponse>('GET', '/api/v1/metrics');
  }

  async getStorageMetrics(): Promise<Record<string, unknown>> {
    return this.request('GET', '/api/v1/metrics/storage');
  }

  async checkReadiness(): Promise<{ status: string; reason?: string }> {
    return this.request('GET', '/api/v1/ready');
  }

  private async request<T>(
    method: string,
    path: string,
    options?: {
      body?: FormData | string;
      timeout?: number;
    }
  ): Promise<T> {
    const response = await this.rawRequest(method, path, options);

    if (!response.ok) {
      const body = await response.text();
      throw translateServerError(response.status, body);
    }

    return response.json() as Promise<T>;
  }

  private async rawRequest(
    method: string,
    path: string,
    options?: {
      body?: FormData | string;
      timeout?: number;
    }
  ): Promise<Response> {
    const url = `${this.config.endpoint}${path}`;
    const timeout = options?.timeout || this.config.requestTimeout;

    const headers: Record<string, string> = {};
    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }

    if (options?.body && typeof options.body === 'string') {
      headers['Content-Type'] = 'application/json';
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: options?.body,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      throw translateNetworkError(error as Error);
    }
  }
}
