// ============================================================
// PDFWorld Performance - Streaming Engine
// ============================================================

import { StreamOptions, ChunkedUpload } from '../types';

export interface StreamingEngineConfig {
  defaultChunkSize: number;
  maxBufferSize: number;
  enableCompression: boolean;
}

export class StreamingEngine {
  private config: StreamingEngineConfig;
  private uploads: Map<string, ChunkedUpload> = new Map();

  constructor(config: Partial<StreamingEngineConfig> = {}) {
    this.config = {
      defaultChunkSize: config.defaultChunkSize || 1024 * 1024, // 1MB
      maxBufferSize: config.maxBufferSize || 10 * 1024 * 1024, // 10MB
      enableCompression: config.enableCompression ?? true,
    };
  }

  async createReadStream(
    data: ArrayBuffer,
    options: StreamOptions = { highWaterMark: 64 * 1024 }
  ): Promise<ReadableStream> {
    return new ReadableStream({
      start(controller) {
        const chunkSize = options.highWaterMark || 64 * 1024;
        let offset = 0;

        while (offset < data.byteLength) {
          const chunk = data.slice(offset, offset + chunkSize);
          controller.enqueue(new Uint8Array(chunk));
          offset += chunkSize;
        }

        controller.close();
      },
    });
  }

  async createWriteStream(
    callback: (chunk: Uint8Array) => Promise<void>
  ): Promise<WritableStream> {
    return new WritableStream({
      write: async (chunk: Uint8Array) => {
        await callback(chunk);
      },
    });
  }

  async pipe<T>(
    readable: ReadableStream<T>,
    writable: WritableStream<T>
  ): Promise<void> {
    const reader = readable.getReader();
    const writer = writable.getWriter();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        await writer.write(value);
      }
    } finally {
      reader.releaseLock();
      writer.releaseLock();
    }
  }

  async transform<R>(
    readable: ReadableStream,
    transform: (chunk: Uint8Array) => Promise<R>
  ): Promise<ReadableStream<R>> {
    const reader = readable.getReader();

    return new ReadableStream({
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }

        try {
          const transformed = await transform(value);
          controller.enqueue(transformed);
        } catch (error) {
          controller.error(error);
        }
      },
    });
  }

  async collectStream<T>(readable: ReadableStream<T>): Promise<T[]> {
    const reader = readable.getReader();
    const chunks: T[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    return chunks;
  }

  async mergeStreams<T>(...streams: ReadableStream<T>[]): Promise<ReadableStream<T>> {
    const readers = streams.map((s) => s.getReader());

    return new ReadableStream({
      async pull(controller) {
        for (const reader of readers) {
          const { done, value } = await reader.read();
          if (!done) {
            controller.enqueue(value);
            return;
          }
        }
        controller.close();
      },
    });
  }

  async createChunkedUpload(
    totalSize: number,
    chunkSize?: number
  ): Promise<ChunkedUpload> {
    const id = this.generateUploadId();
    const size = chunkSize || this.config.defaultChunkSize;

    const upload: ChunkedUpload = {
      id,
      totalSize,
      chunkSize: size,
      uploadedChunks: 0,
      status: 'uploading',
    };

    this.uploads.set(id, upload);
    return upload;
  }

  async uploadChunk(
    uploadId: string,
    _chunk: ArrayBuffer
  ): Promise<{ success: boolean; uploadedChunks: number }> {
    const upload = this.uploads.get(uploadId);
    if (!upload) {
      return { success: false, uploadedChunks: 0 };
    }

    upload.uploadedChunks++;

    if (upload.uploadedChunks * upload.chunkSize >= upload.totalSize) {
      upload.status = 'complete';
    }

    return { success: true, uploadedChunks: upload.uploadedChunks };
  }

  async getUploadStatus(uploadId: string): Promise<ChunkedUpload | undefined> {
    return this.uploads.get(uploadId);
  }

  async cancelUpload(uploadId: string): Promise<boolean> {
    const upload = this.uploads.get(uploadId);
    if (!upload) return false;

    upload.status = 'failed';
    this.uploads.delete(uploadId);
    return true;
  }

  async getStats(): Promise<{
    activeUploads: number;
    completedUploads: number;
    failedUploads: number;
  }> {
    const uploads = Array.from(this.uploads.values());
    return {
      activeUploads: uploads.filter((u) => u.status === 'uploading').length,
      completedUploads: uploads.filter((u) => u.status === 'complete').length,
      failedUploads: uploads.filter((u) => u.status === 'failed').length,
    };
  }

  private generateUploadId(): string {
    return `upload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const createStreamingEngine = (config?: Partial<StreamingEngineConfig>): StreamingEngine => {
  return new StreamingEngine(config);
};
