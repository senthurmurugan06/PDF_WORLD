/**
 * Storage Registry
 *
 * Central registry for managing storage operations and file tracking.
 */

import type {
  StorageFileMetadata,
  StorageType,
  StorageProviderType,
  FileState,
  StoreFileRequest,
  StoreFileResult,
  RetrieveFileRequest,
  RetrieveFileResult,
} from './StorageTypes';
import type { StorageProvider, StoreResult } from './StorageProvider';
import { generateStoredFilename, generateStoragePath } from './StorageTypes';
import { calculateHash } from './StorageProvider';
import { StorageMetadataManager } from './StorageMetadata';

// ── Storage Registry ────────────────────────────────────────────

export class StorageRegistry {
  private providers: Map<string, StorageProvider> = new Map();
  private metadataManager: StorageMetadataManager;
  private fileIndex: Map<string, string> = new Map(); // fileId -> provider name

  constructor() {
    this.metadataManager = new StorageMetadataManager();
  }

  /**
   * Register provider
   */
  registerProvider(provider: StorageProvider): void {
    this.providers.set(provider.name, provider);
  }

  /**
   * Get provider
   */
  getProvider(name: string): StorageProvider | undefined {
    return this.providers.get(name);
  }

  /**
   * Get provider by type
   */
  getProviderByType(type: StorageProviderType): StorageProvider | undefined {
    for (const provider of this.providers.values()) {
      if (provider.type === type) {
        return provider;
      }
    }
    return undefined;
  }

  /**
   * Get available providers
   */
  async getAvailableProviders(): Promise<readonly StorageProvider[]> {
    const available: StorageProvider[] = [];
    for (const provider of this.providers.values()) {
      if (await provider.isAvailable()) {
        available.push(provider);
      }
    }
    return available;
  }

  /**
   * Store file
   */
  async storeFile(request: StoreFileRequest, providerName?: string): Promise<StoreFileResult> {
    try {
      // Select provider
      const provider = providerName
        ? this.providers.get(providerName)
        : await this.selectProvider(request.storageType);

      if (!provider) {
        return {
          success: false,
          fileId: request.fileId,
          storagePath: '',
          storageProvider: 'local',
          fileSize: 0,
          sha256Hash: '',
          metadata: null as unknown as StorageFileMetadata,
          error: 'No provider available',
        };
      }

      // Generate storage path
      const storedFilename = generateStoredFilename(request.originalFilename, request.fileId);
      const storagePath = generateStoragePath(request.storageType, request.jobId, request.fileId, storedFilename);

      // Calculate hash
      const sha256Hash = await calculateHash(request.data);

      // Store file
      const storeResult: StoreResult = await provider.store(storagePath, request.data, {
        fileId: request.fileId,
        jobId: request.jobId,
        userId: request.userId,
        originalFilename: request.originalFilename,
      });

      if (!storeResult.success) {
        return {
          success: false,
          fileId: request.fileId,
          storagePath,
          storageProvider: provider.type,
          fileSize: 0,
          sha256Hash,
          metadata: null as unknown as StorageFileMetadata,
          error: storeResult.error,
        };
      }

      // Create metadata
      const metadata = this.metadataManager.createMetadata({
        fileId: request.fileId,
        jobId: request.jobId,
        userId: request.userId,
        sessionId: request.sessionId,
        originalFilename: request.originalFilename,
        storageType: request.storageType,
        storageProvider: provider.type,
        mimeType: request.mimeType,
        fileSize: request.data.length,
        sha256Hash,
        retentionPolicy: request.retentionPolicy,
        retentionDays: request.retentionDays,
        accessPolicy: request.accessPolicy,
        accessControlList: request.accessControlList,
        tags: request.tags,
        customMetadata: request.customMetadata,
      });

      // Update file index
      this.fileIndex.set(request.fileId, provider.name);

      return {
        success: true,
        fileId: request.fileId,
        storagePath,
        storageProvider: provider.type,
        fileSize: request.data.length,
        sha256Hash,
        metadata,
      };
    } catch (error) {
      return {
        success: false,
        fileId: request.fileId,
        storagePath: '',
        storageProvider: 'local',
        fileSize: 0,
        sha256Hash: '',
        metadata: null as unknown as StorageFileMetadata,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Retrieve file
   */
  async retrieveFile(request: RetrieveFileRequest): Promise<RetrieveFileResult> {
    try {
      // Get metadata
      const metadata = this.metadataManager.getMetadata(request.fileId);
      if (!metadata) {
        return {
          success: false,
          fileId: request.fileId,
          data: null,
          metadata: null,
          error: 'File not found',
        };
      }

      // Check access
      if (request.userId && metadata.accessPolicy === 'private' && metadata.userId !== request.userId) {
        return {
          success: false,
          fileId: request.fileId,
          data: null,
          metadata,
          error: 'Access denied',
        };
      }

      // Get provider
      const providerName = this.fileIndex.get(request.fileId);
      if (!providerName) {
        return {
          success: false,
          fileId: request.fileId,
          data: null,
          metadata,
          error: 'Provider not found',
        };
      }

      const provider = this.providers.get(providerName);
      if (!provider) {
        return {
          success: false,
          fileId: request.fileId,
          data: null,
          metadata,
          error: 'Provider not available',
        };
      }

      // Retrieve file
      const retrieveResult = await provider.retrieve(metadata.storagePath);
      if (!retrieveResult.success) {
        return {
          success: false,
          fileId: request.fileId,
          data: null,
          metadata,
          error: retrieveResult.error,
        };
      }

      // Record download
      this.metadataManager.recordDownload(request.fileId);

      return {
        success: true,
        fileId: request.fileId,
        data: retrieveResult.data,
        metadata,
      };
    } catch (error) {
      return {
        success: false,
        fileId: request.fileId,
        data: null,
        metadata: null,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Delete file
   */
  async deleteFile(fileId: string): Promise<boolean> {
    try {
      // Get metadata
      const metadata = this.metadataManager.getMetadata(fileId);
      if (!metadata) return false;

      // Get provider
      const providerName = this.fileIndex.get(fileId);
      if (!providerName) return false;

      const provider = this.providers.get(providerName);
      if (!provider) return false;

      // Delete file
      const deleted = await provider.delete(metadata.storagePath);
      if (!deleted) return false;

      // Delete metadata
      this.metadataManager.deleteMetadata(fileId);
      this.fileIndex.delete(fileId);

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Move file
   */
  async moveFile(fileId: string, destinationPath: string): Promise<boolean> {
    try {
      // Get metadata
      const metadata = this.metadataManager.getMetadata(fileId);
      if (!metadata) return false;

      // Get provider
      const providerName = this.fileIndex.get(fileId);
      if (!providerName) return false;

      const provider = this.providers.get(providerName);
      if (!provider) return false;

      // Move file
      const moved = await provider.move(metadata.storagePath, destinationPath);
      if (!moved) return false;

      // Update metadata
      this.metadataManager.updateMetadata(fileId, { storagePath: destinationPath });

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Copy file
   */
  async copyFile(fileId: string, destinationPath: string, newFileId: string): Promise<string | null> {
    try {
      // Get metadata
      const metadata = this.metadataManager.getMetadata(fileId);
      if (!metadata) return null;

      // Get provider
      const providerName = this.fileIndex.get(fileId);
      if (!providerName) return null;

      const provider = this.providers.get(providerName);
      if (!provider) return null;

      // Copy file
      const copied = await provider.copy(metadata.storagePath, destinationPath);
      if (!copied) return null;

      // Create new metadata
      const newMetadata = this.metadataManager.createMetadata({
        fileId: newFileId,
        jobId: metadata.jobId,
        userId: metadata.userId,
        sessionId: metadata.sessionId,
        originalFilename: metadata.originalFilename,
        storageType: metadata.storageType,
        storageProvider: metadata.storageProvider,
        mimeType: metadata.mimeType,
        fileSize: metadata.fileSize,
        sha256Hash: metadata.sha256Hash,
        retentionPolicy: metadata.retentionPolicy,
        retentionDays: metadata.retentionDays ?? undefined,
        accessPolicy: metadata.accessPolicy,
        accessControlList: metadata.accessControlList,
        tags: metadata.tags,
        customMetadata: metadata.customMetadata,
      });

      // Update file index
      this.fileIndex.set(newFileId, providerName);

      return newMetadata.fileId;
    } catch {
      return null;
    }
  }

  /**
   * Get metadata
   */
  getMetadata(fileId: string): StorageFileMetadata | null {
    return this.metadataManager.getMetadata(fileId);
  }

  /**
   * List files by type
   */
  listByType(storageType: StorageType): readonly StorageFileMetadata[] {
    return this.metadataManager.listByType(storageType);
  }

  /**
   * List files by user
   */
  listByUser(userId: string): readonly StorageFileMetadata[] {
    return this.metadataManager.listByUser(userId);
  }

  /**
   * List files by job
   */
  listByJob(jobId: string): readonly StorageFileMetadata[] {
    return this.metadataManager.listByJob(jobId);
  }

  /**
   * Get expired files
   */
  getExpiredFiles(): readonly StorageFileMetadata[] {
    return this.metadataManager.getExpiredFiles();
  }

  /**
   * List files by state
   */
  listByState(state: FileState): readonly StorageFileMetadata[] {
    return this.metadataManager.listByState(state);
  }

  /**
   * Get metadata manager
   */
  getMetadataManager(): StorageMetadataManager {
    return this.metadataManager;
  }

  /**
   * Get file count
   */
  getFileCount(): number {
    return this.metadataManager.getCount();
  }

  /**
   * Get total size
   */
  getTotalSize(): number {
    return this.metadataManager.getTotalSize();
  }

  /**
   * Search files
   */
  searchFiles(query: string): readonly StorageFileMetadata[] {
    return this.metadataManager.search(query);
  }

  /**
   * Select best provider
   */
  private async selectProvider(storageType: StorageType): Promise<StorageProvider | null> {
    const available = await this.getAvailableProviders();
    if (available.length === 0) return null;

    // Priority selection based on storage type
    const preferredType = this.getPreferredProviderType(storageType);
    const preferred = available.find(p => p.type === preferredType);

    return preferred ?? available[0];
  }

  /**
   * Get preferred provider type
   */
  private getPreferredProviderType(storageType: StorageType): StorageProviderType {
    const preferences: Record<StorageType, StorageProviderType> = {
      input: 'local',
      temporary: 'memory',
      intermediate: 'local',
      output: 'local',
      cache: 'memory',
      metadata: 'memory',
      logs: 'local',
      thumbnails: 'local',
      audit: 'local',
    };
    return preferences[storageType];
  }
}
