/**
 * Storage Metadata
 *
 * Manages file metadata, versions, and state transitions.
 */

import type {
  StorageFileMetadata,
  StorageType,
  StorageProviderType,
  FileState,
  FileStateEntry,
  RetentionPolicy,
  AccessPolicy,
} from './StorageTypes';
import { generateStoragePath, generateStoredFilename, validateFileMetadata } from './StorageTypes';

// ── Metadata Manager ────────────────────────────────────────────

export class StorageMetadataManager {
  private metadataStore: Map<string, StorageFileMetadata> = new Map();
  private versionIndex: Map<string, string[]> = new Map(); // fileId -> version fileIds
  private latestVersionIndex: Map<string, string> = new Map(); // fileId -> latestVersionId

  /**
   * Create metadata
   */
  createMetadata(params: {
    fileId: string;
    jobId: string | null;
    userId: string;
    sessionId: string | null;
    originalFilename: string;
    storageType: StorageType;
    storageProvider: StorageProviderType;
    mimeType: string;
    fileSize: number;
    sha256Hash: string;
    retentionPolicy?: RetentionPolicy;
    retentionDays?: number;
    accessPolicy?: AccessPolicy;
    accessControlList?: ReadonlyArray<string>;
    tags?: ReadonlyArray<string>;
    customMetadata?: Record<string, unknown>;
  }): StorageFileMetadata {
    const now = new Date();
    const storedFilename = generateStoredFilename(params.originalFilename, params.fileId);
    const storagePath = generateStoragePath(params.storageType, params.jobId, params.fileId, storedFilename);

    const metadata: StorageFileMetadata = {
      fileId: params.fileId,
      jobId: params.jobId,
      userId: params.userId,
      sessionId: params.sessionId,
      originalFilename: params.originalFilename,
      storedFilename,
      storagePath,
      storageType: params.storageType,
      storageProvider: params.storageProvider,
      mimeType: params.mimeType,
      fileExtension: params.originalFilename.includes('.')
        ? params.originalFilename.split('.').pop() ?? ''
        : '',
      fileSize: params.fileSize,
      sha256Hash: params.sha256Hash,
      createdAt: now,
      modifiedAt: now,
      expiresAt: null,
      retentionPolicy: params.retentionPolicy ?? 'keep_forever',
      retentionDays: params.retentionDays ?? null,
      encrypted: false,
      encryptionKey: null,
      compressed: false,
      compressionType: 'none',
      compressionRatio: null,
      version: 1,
      previousVersionId: null,
      latestVersionId: params.fileId,
      owner: params.userId,
      accessPolicy: params.accessPolicy ?? 'private',
      accessControlList: params.accessControlList ?? [],
      tags: params.tags ?? [],
      downloadCount: 0,
      lastDownloadedAt: null,
      state: 'active',
      stateHistory: [{ state: 'active', timestamp: now, reason: 'File created', changedBy: params.userId }],
      customMetadata: params.customMetadata ?? {},
    };

    // Validate metadata
    const errors = validateFileMetadata(metadata);
    if (errors.length > 0) {
      throw new Error(`Invalid metadata: ${errors.join(', ')}`);
    }

    // Store metadata
    this.metadataStore.set(params.fileId, metadata);

    // Update version index
    this.versionIndex.set(params.fileId, [params.fileId]);
    this.latestVersionIndex.set(params.fileId, params.fileId);

    return metadata;
  }

  /**
   * Get metadata
   */
  getMetadata(fileId: string): StorageFileMetadata | null {
    return this.metadataStore.get(fileId) ?? null;
  }

  /**
   * Update metadata
   */
  updateMetadata(fileId: string, updates: Partial<StorageFileMetadata>): StorageFileMetadata | null {
    const existing = this.metadataStore.get(fileId);
    if (!existing) return null;

    const updated: StorageFileMetadata = {
      ...existing,
      ...updates,
      fileId: existing.fileId, // Prevent changing fileId
      modifiedAt: new Date(),
    };

    this.metadataStore.set(fileId, updated);
    return updated;
  }

  /**
   * Delete metadata
   */
  deleteMetadata(fileId: string): boolean {
    const deleted = this.metadataStore.delete(fileId);
    if (deleted) {
      this.versionIndex.delete(fileId);
      this.latestVersionIndex.delete(fileId);
    }
    return deleted;
  }

  /**
   * List metadata by type
   */
  listByType(storageType: StorageType): readonly StorageFileMetadata[] {
    return Array.from(this.metadataStore.values()).filter(m => m.storageType === storageType);
  }

  /**
   * List metadata by user
   */
  listByUser(userId: string): readonly StorageFileMetadata[] {
    return Array.from(this.metadataStore.values()).filter(m => m.userId === userId);
  }

  /**
   * List metadata by job
   */
  listByJob(jobId: string): readonly StorageFileMetadata[] {
    return Array.from(this.metadataStore.values()).filter(m => m.jobId === jobId);
  }

  /**
   * List metadata by state
   */
  listByState(state: FileState): readonly StorageFileMetadata[] {
    return Array.from(this.metadataStore.values()).filter(m => m.state === state);
  }

  /**
   * Get expired files
   */
  getExpiredFiles(): readonly StorageFileMetadata[] {
    const now = new Date();
    return Array.from(this.metadataStore.values()).filter(
      m => m.expiresAt !== null && m.expiresAt < now
    );
  }

  /**
   * Get all metadata
   */
  getAllMetadata(): readonly StorageFileMetadata[] {
    return Array.from(this.metadataStore.values());
  }

  /**
   * Get files by retention policy
   */
  getByRetentionPolicy(policy: RetentionPolicy): readonly StorageFileMetadata[] {
    return Array.from(this.metadataStore.values()).filter(m => m.retentionPolicy === policy);
  }

  /**
   * Create version
   */
  createVersion(fileId: string, newFileId: string, sha256Hash: string): StorageFileMetadata | null {
    const existing = this.metadataStore.get(fileId);
    if (!existing) return null;

    // Create new version metadata
    const now = new Date();
    const storedFilename = generateStoredFilename(existing.originalFilename, newFileId);
    const storagePath = generateStoragePath(existing.storageType, existing.jobId, newFileId, storedFilename);

    const newVersion: StorageFileMetadata = {
      ...existing,
      fileId: newFileId,
      storedFilename,
      storagePath,
      sha256Hash,
      createdAt: now,
      modifiedAt: now,
      version: existing.version + 1,
      previousVersionId: fileId,
      latestVersionId: newFileId,
      stateHistory: [
        ...existing.stateHistory,
        { state: 'active', timestamp: now, reason: 'New version created', changedBy: existing.userId },
      ],
    };

    // Store new version
    this.metadataStore.set(newFileId, newVersion);

    // Update version index
    const versions = this.versionIndex.get(fileId) ?? [];
    this.versionIndex.set(fileId, [...versions, newFileId]);
    this.versionIndex.set(newFileId, [...versions, newFileId]);

    // Update latest version index
    this.latestVersionIndex.set(fileId, newFileId);
    this.latestVersionIndex.set(newFileId, newFileId);

    return newVersion;
  }

  /**
   * Get version history
   */
  getVersionHistory(fileId: string): readonly StorageFileMetadata[] {
    const versions = this.versionIndex.get(fileId) ?? [];
    return versions
      .map(vId => this.metadataStore.get(vId))
      .filter((m): m is StorageFileMetadata => m !== null);
  }

  /**
   * Get latest version
   */
  getLatestVersion(fileId: string): StorageFileMetadata | null {
    const latestId = this.latestVersionIndex.get(fileId);
    if (!latestId) return null;
    return this.metadataStore.get(latestId) ?? null;
  }

  /**
   * Rollback to version
   */
  rollbackToVersion(fileId: string, targetVersion: number): StorageFileMetadata | null {
    const versions = this.versionIndex.get(fileId) ?? [];
    const target = versions.find(vId => {
      const meta = this.metadataStore.get(vId);
      return meta?.version === targetVersion;
    });

    if (!target) return null;

    const targetMeta = this.metadataStore.get(target);
    if (!targetMeta) return null;

    // Update latest version index
    this.latestVersionIndex.set(fileId, target);

    return targetMeta;
  }

  /**
   * Record download
   */
  recordDownload(fileId: string): void {
    const metadata = this.metadataStore.get(fileId);
    if (metadata) {
      this.metadataStore.set(fileId, {
        ...metadata,
        downloadCount: metadata.downloadCount + 1,
        lastDownloadedAt: new Date(),
      });
    }
  }

  /**
   * Change file state
   */
  changeState(
    fileId: string,
    newState: FileState,
    reason: string | null,
    changedBy: string | null
  ): StorageFileMetadata | null {
    const metadata = this.metadataStore.get(fileId);
    if (!metadata) return null;

    const now = new Date();
    const stateEntry: FileStateEntry = {
      state: newState,
      timestamp: now,
      reason,
      changedBy,
    };

    const updated: StorageFileMetadata = {
      ...metadata,
      state: newState,
      modifiedAt: now,
      stateHistory: [...metadata.stateHistory, stateEntry],
    };

    this.metadataStore.set(fileId, updated);
    return updated;
  }

  /**
   * Get metadata count
   */
  getCount(): number {
    return this.metadataStore.size;
  }

  /**
   * Get total file size
   */
  getTotalSize(): number {
    return Array.from(this.metadataStore.values()).reduce((sum, m) => sum + m.fileSize, 0);
  }

  /**
   * Search metadata
   */
  search(query: string): readonly StorageFileMetadata[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.metadataStore.values()).filter(
      m =>
        m.fileId.toLowerCase().includes(lowerQuery) ||
        m.originalFilename.toLowerCase().includes(lowerQuery) ||
        m.userId.toLowerCase().includes(lowerQuery) ||
        m.tags.some(t => t.toLowerCase().includes(lowerQuery))
    );
  }

  /**
   * Export metadata
   */
  exportMetadata(): readonly StorageFileMetadata[] {
    return Array.from(this.metadataStore.values());
  }

  /**
   * Import metadata
   */
  importMetadata(metadataList: readonly StorageFileMetadata[]): void {
    for (const metadata of metadataList) {
      this.metadataStore.set(metadata.fileId, metadata);
      const versions = this.versionIndex.get(metadata.fileId) ?? [];
      if (!versions.includes(metadata.fileId)) {
        this.versionIndex.set(metadata.fileId, [...versions, metadata.fileId]);
      }
      this.latestVersionIndex.set(metadata.fileId, metadata.latestVersionId);
    }
  }
}
