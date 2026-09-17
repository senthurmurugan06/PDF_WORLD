/**
 * Memory Storage Provider
 *
 * In-memory storage provider for testing and development.
 */

import type { StorageProvider, StoreResult, RetrieveResult, MemoryProviderConfig } from './StorageProvider';
import type { StorageUsage } from './StorageTypes';
import { calculateHash } from './StorageProvider';

// ── Memory Storage Provider ─────────────────────────────────────

export class MemoryStorageProvider implements StorageProvider {
  readonly type = 'memory' as const;
  readonly name: string;
  private config: MemoryProviderConfig;
  private files: Map<string, { data: Uint8Array; metadata: Record<string, unknown> }> = new Map();
  private directories: Set<string> = new Set();
  private totalSize = 0;

  constructor(config: MemoryProviderConfig) {
    this.name = config.name;
    this.config = config;
    this.directories.add('');
  }

  /**
   * Check if provider is available
   */
  async isAvailable(): Promise<boolean> {
    return this.config.enabled;
  }

  /**
   * Store file
   */
  async store(path: string, data: Uint8Array, metadata?: Record<string, unknown>): Promise<StoreResult> {
    try {
      // Check file count limit
      if (this.files.size >= this.config.maxFiles) {
        return {
          success: false,
          path,
          size: 0,
          hash: '',
          error: `Maximum file count ${this.config.maxFiles} reached`,
        };
      }

      // Check total size limit
      if (this.totalSize + data.length > this.config.maxSize) {
        return {
          success: false,
          path,
          size: 0,
          hash: '',
          error: `Maximum storage size ${this.config.maxSize} reached`,
        };
      }

      // Ensure directory exists
      const dir = path.substring(0, path.lastIndexOf('/'));
      if (dir) {
        this.directories.add(dir);
      }

      // Store file
      this.files.set(path, { data, metadata: metadata ?? {} });
      this.totalSize += data.length;

      // Calculate hash
      const hash = await calculateHash(data);

      return {
        success: true,
        path,
        size: data.length,
        hash,
      };
    } catch (error) {
      return {
        success: false,
        path,
        size: 0,
        hash: '',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Retrieve file
   */
  async retrieve(path: string): Promise<RetrieveResult> {
    try {
      const file = this.files.get(path);
      if (!file) {
        return {
          success: false,
          data: null,
          size: 0,
          hash: '',
          error: 'File not found',
        };
      }

      const hash = await calculateHash(file.data);
      return {
        success: true,
        data: file.data,
        size: file.data.length,
        hash,
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        size: 0,
        hash: '',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Delete file
   */
  async delete(path: string): Promise<boolean> {
    const file = this.files.get(path);
    if (!file) return false;

    this.totalSize -= file.data.length;
    this.files.delete(path);
    return true;
  }

  /**
   * Copy file
   */
  async copy(sourcePath: string, destinationPath: string): Promise<boolean> {
    const file = this.files.get(sourcePath);
    if (!file) return false;

    // Check size limit
    if (this.totalSize + file.data.length > this.config.maxSize) {
      return false;
    }

    this.files.set(destinationPath, { ...file });
    this.totalSize += file.data.length;
    return true;
  }

  /**
   * Move file
   */
  async move(sourcePath: string, destinationPath: string): Promise<boolean> {
    const file = this.files.get(sourcePath);
    if (!file) return false;

    this.files.delete(sourcePath);
    this.files.set(destinationPath, file);
    return true;
  }

  /**
   * Check if file exists
   */
  async exists(path: string): Promise<boolean> {
    return this.files.has(path);
  }

  /**
   * Get file size
   */
  async getSize(path: string): Promise<number> {
    const file = this.files.get(path);
    return file ? file.data.length : 0;
  }

  /**
   * Get storage usage
   */
  async getUsage(): Promise<StorageUsage> {
    return {
      provider: 'memory',
      totalSize: this.totalSize,
      fileCount: this.files.size,
      availableSpace: this.config.maxSize - this.totalSize,
    };
  }

  /**
   * List files
   */
  async list(prefix: string): Promise<ReadonlyArray<string>> {
    const files: string[] = [];
    for (const path of this.files.keys()) {
      if (path.startsWith(prefix)) {
        files.push(path);
      }
    }
    return files;
  }

  /**
   * Create directory
   */
  async mkdir(path: string): Promise<boolean> {
    this.directories.add(path);
    return true;
  }

  /**
   * Check if directory exists
   */
  async dirExists(path: string): Promise<boolean> {
    return this.directories.has(path);
  }

  /**
   * Get file metadata
   */
  getFileMetadata(path: string): Record<string, unknown> | null {
    return this.files.get(path)?.metadata ?? null;
  }

  /**
   * Update file metadata
   */
  updateFileMetadata(path: string, metadata: Record<string, unknown>): boolean {
    const file = this.files.get(path);
    if (!file) return false;

    this.files.set(path, { ...file, metadata: { ...file.metadata, ...metadata } });
    return true;
  }

  /**
   * Clear all files
   */
  clear(): void {
    this.files.clear();
    this.directories.clear();
    this.directories.add('');
    this.totalSize = 0;
  }

  /**
   * Get file count
   */
  getFileCount(): number {
    return this.files.size;
  }

  /**
   * Get total size
   */
  getTotalSize(): number {
    return this.totalSize;
  }
}
