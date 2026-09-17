// ============================================================
// PDFWorld Performance - Compression Manager
// ============================================================

import { CompressionConfig, CompressionResult } from '../types';

export class CompressionManager {
  private config: CompressionConfig;

  constructor(config: Partial<CompressionConfig> = {}) {
    this.config = {
      algorithm: config.algorithm || 'gzip',
      level: config.level || 6,
      threshold: config.threshold || 1024, // 1KB
      chunkSize: config.chunkSize || 64 * 1024, // 64KB
    };
  }

  async compress(data: Buffer): Promise<CompressionResult> {
    const startTime = Date.now();
    const originalSize = data.length;

    if (originalSize < this.config.threshold) {
      return {
        algorithm: this.config.algorithm,
        originalSize,
        compressedSize: originalSize,
        ratio: 1,
        duration: Date.now() - startTime,
      };
    }

    const compressed = await this.compressData(data);

    return {
      algorithm: this.config.algorithm,
      originalSize,
      compressedSize: compressed.length,
      ratio: compressed.length / originalSize,
      duration: Date.now() - startTime,
    };
  }

  async decompress(data: Buffer): Promise<Buffer> {
    return this.decompressData(data);
  }

  async compressString(text: string): Promise<CompressionResult> {
    const buffer = Buffer.from(text, 'utf-8');
    return this.compress(buffer);
  }

  async decompressString(data: Buffer): Promise<string> {
    const decompressed = await this.decompress(data);
    return decompressed.toString('utf-8');
  }

  async shouldCompress(data: Buffer): Promise<boolean> {
    return data.length >= this.config.threshold;
  }

  async getRatio(data: Buffer): Promise<number> {
    const result = await this.compress(data);
    return result.ratio;
  }

  async getConfig(): Promise<CompressionConfig> {
    return { ...this.config };
  }

  async updateConfig(config: Partial<CompressionConfig>): Promise<void> {
    this.config = { ...this.config, ...config };
  }

  private async compressData(data: Buffer): Promise<Buffer> {
    switch (this.config.algorithm) {
      case 'gzip':
        return this.gzip(data);
      case 'deflate':
        return this.deflate(data);
      case 'lz4':
        return this.lz4(data);
      case 'zstd':
        return this.zstd(data);
      default:
        return this.gzip(data);
    }
  }

  private async decompressData(data: Buffer): Promise<Buffer> {
    switch (this.config.algorithm) {
      case 'gzip':
        return this.gunzip(data);
      case 'deflate':
        return this.inflate(data);
      default:
        return this.gunzip(data);
    }
  }

  private async gzip(data: Buffer): Promise<Buffer> {
    const { gzip } = await import('zlib');
    return new Promise((resolve, reject) => {
      gzip(data, { level: this.config.level }, (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });
  }

  private async gunzip(data: Buffer): Promise<Buffer> {
    const { gunzip } = await import('zlib');
    return new Promise((resolve, reject) => {
      gunzip(data, (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });
  }

  private async deflate(data: Buffer): Promise<Buffer> {
    const { deflate } = await import('zlib');
    return new Promise((resolve, reject) => {
      deflate(data, { level: this.config.level }, (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });
  }

  private async inflate(data: Buffer): Promise<Buffer> {
    const { inflate } = await import('zlib');
    return new Promise((resolve, reject) => {
      inflate(data, (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });
  }

  private async lz4(data: Buffer): Promise<Buffer> {
    return data;
  }

  private async zstd(data: Buffer): Promise<Buffer> {
    return data;
  }
}

export const createCompressionManager = (config?: Partial<CompressionConfig>): CompressionManager => {
  return new CompressionManager(config);
};
