/**
 * CloudConvert API Integration
 *
 * This module provides integration with the CloudConvert API
 * for high-fidelity document conversion using cloud services.
 *
 * API Documentation: https://cloudconvert.com/api/v2
 */

/**
 * CloudConvert configuration
 */
export interface CloudConvertConfig {
  /**
   * API key
   */
  readonly apiKey: string;

  /**
   * API endpoint
   */
  readonly endpoint: string;

  /**
   * Request timeout in milliseconds
   */
  readonly timeout: number;

  /**
   * Maximum retries on failure
   */
  readonly maxRetries: number;

  /**
   * Rate limit (requests per minute)
   */
  readonly rateLimit: number;

  /**
   * Sandbox mode (for testing)
   */
  readonly sandbox: boolean;
}

/**
 * Default configuration
 */
export const DEFAULT_CLOUDCONVERT_CONFIG: CloudConvertConfig = {
  apiKey: '',
  endpoint: 'https://api.cloudconvert.com/v2',
  timeout: 60000,
  maxRetries: 3,
  rateLimit: 60,
  sandbox: false,
};

/**
 * CloudConvert job status
 */
export interface CloudConvertJob {
  readonly id: string;
  readonly status: 'pending' | 'processing' | 'finished' | 'failed';
  readonly progress: number;
  readonly inputFormat: string;
  readonly outputFormat: string;
  readonly outputUrl?: string;
  readonly error?: string;
  readonly createdAt: Date;
  readonly completedAt?: Date;
}

/**
 * CloudConvert task
 */
export interface CloudConvertTask {
  readonly id: string;
  readonly status: string;
  readonly name: string;
  readonly result?: Record<string, unknown>;
  readonly error?: string;
}

/**
 * CloudConvert API Client
 */
export class CloudConvertClient {
  private config: CloudConvertConfig;
  private rateLimiter: { lastRequest: Date; count: number } = {
    lastRequest: new Date(),
    count: 0,
  };

  constructor(config: Partial<CloudConvertConfig> = {}) {
    this.config = {
      ...DEFAULT_CLOUDCONVERT_CONFIG,
      ...config,
    };
  }

  /**
   * Check if API is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.endpoint}/user`, {
        method: 'GET',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get user info
   */
  async getUser(): Promise<{
    id: string;
    email: string;
    quota: number;
    used: number;
  }> {
    const response = await this.fetch('/user');
    return response.json();
  }

  /**
   * Create a conversion job
   */
  async createJob(
    inputFormat: string,
    outputFormat: string,
    options?: Record<string, unknown>,
  ): Promise<{ jobId: string }> {
    await this.waitForRateLimit();

    const body = {
      tasks: {
        import: {
          operation: 'import/url',
        },
        convert: {
          operation: 'convert',
          input_format: inputFormat,
          output_format: outputFormat,
          ...options,
        },
        export: {
          operation: 'export/url',
        },
      },
      tag: 'pdfworld',
    };

    const response = await this.fetch('/jobs', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return { jobId: data.data.id };
  }

  /**
   * Upload file for conversion
   */
  async uploadFile(
    jobId: string,
    file: File,
  ): Promise<{ taskId: string }> {
    await this.waitForRateLimit();

    // Get upload URL
    const importTask = await this.getTask(jobId, 'import');
    if (!importTask.result?.upload_url) {
      throw new Error('No upload URL available');
    }

    // Upload file
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(importTask.result.upload_url as string, {
      method: 'PUT',
      body: file,
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
    });

    if (!response.ok) {
      throw new Error('Upload failed');
    }

    return { taskId: importTask.id };
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<CloudConvertJob> {
    const response = await this.fetch(`/jobs/${jobId}`);
    const data = await response.json();

    const job = data.data;
    const tasks = job.tasks || [];

    let status: CloudConvertJob['status'] = 'pending';
    let progress = 0;
    let outputUrl: string | undefined;

    if (tasks.some((t: CloudConvertTask) => t.status === 'failed')) {
      status = 'failed';
    } else if (tasks.every((t: CloudConvertTask) => t.status === 'finished')) {
      status = 'finished';
      progress = 100;

      // Get export URL
      const exportTask = tasks.find((t: CloudConvertTask) => t.name === 'export');
      if (exportTask?.result?.urls) {
        const urls = exportTask.result.urls as string[];
        outputUrl = urls[0];
      }
    } else if (tasks.some((t: CloudConvertTask) => t.status === 'processing')) {
      status = 'processing';
      progress = 50;
    }

    return {
      id: job.id,
      status,
      progress,
      inputFormat: job.input_format || '',
      outputFormat: job.output_format || '',
      outputUrl,
      createdAt: new Date(job.created_at),
    };
  }

  /**
   * Download converted file
   */
  async downloadFile(url: string): Promise<Blob> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Download failed');
    }
    return response.blob();
  }

  /**
   * Get task
   */
  private async getTask(
    jobId: string,
    taskName: string,
  ): Promise<CloudConvertTask> {
    const response = await this.fetch(`/jobs/${jobId}/tasks`);
    const data = await response.json();

    const task = data.data.find(
      (t: CloudConvertTask) => t.name === taskName,
    );

    if (!task) {
      throw new Error(`Task ${taskName} not found`);
    }

    return task;
  }

  /**
   * Make API request
   */
  private async fetch(
    path: string,
    options: RequestInit = {},
  ): Promise<Response> {
    const url = `${this.config.endpoint}${path}`;

    const response = await fetch(url, {
      ...options,
      headers: {
        ...this.getHeaders(),
        'Content-Type': 'application/json',
        ...options.headers,
      },
      signal: AbortSignal.timeout(this.config.timeout),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(
        error.message || `API request failed with status ${response.status}`,
      );
    }

    return response;
  }

  /**
   * Get request headers
   */
  private getHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.config.apiKey}`,
    };
  }

  /**
   * Wait for rate limit
   */
  private async waitForRateLimit(): Promise<void> {
    const now = new Date();
    const timeSinceLastRequest = now.getTime() - this.rateLimiter.lastRequest.getTime();

    if (timeSinceLastRequest > 60000) {
      this.rateLimiter.count = 0;
      return;
    }

    if (this.rateLimiter.count >= this.config.rateLimit) {
      const waitTime = 60000 - timeSinceLastRequest;
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      this.rateLimiter.count = 0;
    }

    this.rateLimiter.lastRequest = new Date();
    this.rateLimiter.count++;
  }
}

/**
 * Create CloudConvert client
 */
export function createCloudConvertClient(
  config: Partial<CloudConvertConfig> = {},
): CloudConvertClient {
  return new CloudConvertClient(config);
}
