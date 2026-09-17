/**
 * Storage Types
 *
 * Core types and interfaces for the Enterprise Storage Manager.
 */

// ── Storage Types ───────────────────────────────────────────────

/**
 * Storage type categories
 */
export type StorageType =
  | 'input'
  | 'temporary'
  | 'intermediate'
  | 'output'
  | 'cache'
  | 'metadata'
  | 'logs'
  | 'thumbnails'
  | 'audit';

/**
 * Storage provider types
 */
export type StorageProviderType = 'local' | 'memory' | 'mock' | 's3' | 'azure' | 'gcs' | 'minio';

/**
 * File state
 */
export type FileState =
  | 'active'
  | 'archived'
  | 'deleted'
  | 'expired'
  | 'corrupted'
  | 'quarantined';

/**
 * Retention policy
 */
export type RetentionPolicy =
  | 'keep_forever'
  | 'delete_after_days'
  | 'archive_after_days'
  | 'manual_cleanup';

/**
 * Access policy
 */
export type AccessPolicy = 'private' | 'team' | 'public' | 'restricted';

/**
 * Compression type
 */
export type CompressionType = 'none' | 'gzip' | 'brotli' | 'deflate' | 'lz4' | 'zstd';

// ── File Metadata ───────────────────────────────────────────────

/**
 * Storage file metadata
 */
export interface StorageFileMetadata {
  readonly fileId: string;
  readonly jobId: string | null;
  readonly userId: string;
  readonly sessionId: string | null;
  readonly originalFilename: string;
  readonly storedFilename: string;
  readonly storagePath: string;
  readonly storageType: StorageType;
  readonly storageProvider: StorageProviderType;
  readonly mimeType: string;
  readonly fileExtension: string;
  readonly fileSize: number;
  readonly sha256Hash: string;
  readonly createdAt: Date;
  readonly modifiedAt: Date;
  readonly expiresAt: Date | null;
  readonly retentionPolicy: RetentionPolicy;
  readonly retentionDays: number | null;
  readonly encrypted: boolean;
  readonly encryptionKey: string | null;
  readonly compressed: boolean;
  readonly compressionType: CompressionType;
  readonly compressionRatio: number | null;
  readonly version: number;
  readonly previousVersionId: string | null;
  readonly latestVersionId: string;
  readonly owner: string;
  readonly accessPolicy: AccessPolicy;
  readonly accessControlList: ReadonlyArray<string>;
  readonly tags: ReadonlyArray<string>;
  readonly downloadCount: number;
  readonly lastDownloadedAt: Date | null;
  readonly state: FileState;
  readonly stateHistory: ReadonlyArray<FileStateEntry>;
  readonly customMetadata: Record<string, unknown>;
}

/**
 * File state entry
 */
export interface FileStateEntry {
  readonly state: FileState;
  readonly timestamp: Date;
  readonly reason: string | null;
  readonly changedBy: string | null;
}

// ── Storage Operations ──────────────────────────────────────────

/**
 * Store file request
 */
export interface StoreFileRequest {
  readonly fileId: string;
  readonly jobId: string | null;
  readonly userId: string;
  readonly sessionId: string | null;
  readonly originalFilename: string;
  readonly data: Uint8Array;
  readonly mimeType: string;
  readonly storageType: StorageType;
  readonly retentionPolicy?: RetentionPolicy;
  readonly retentionDays?: number;
  readonly accessPolicy?: AccessPolicy;
  readonly accessControlList?: ReadonlyArray<string>;
  readonly tags?: ReadonlyArray<string>;
  readonly customMetadata?: Record<string, unknown>;
}

/**
 * Store file result
 */
export interface StoreFileResult {
  readonly success: boolean;
  readonly fileId: string;
  readonly storagePath: string;
  readonly storageProvider: StorageProviderType;
  readonly fileSize: number;
  readonly sha256Hash: string;
  readonly metadata: StorageFileMetadata;
  readonly error?: string;
}

/**
 * Retrieve file request
 */
export interface RetrieveFileRequest {
  readonly fileId: string;
  readonly version?: number;
  readonly userId?: string;
}

/**
 * Retrieve file result
 */
export interface RetrieveFileResult {
  readonly success: boolean;
  readonly fileId: string;
  readonly data: Uint8Array | null;
  readonly metadata: StorageFileMetadata | null;
  readonly error?: string;
}

// ── Download ────────────────────────────────────────────────────

/**
 * Download link request
 */
export interface DownloadLinkRequest {
  readonly fileId: string;
  readonly userId: string;
  readonly expiresInMs?: number;
  readonly oneTimeUse?: boolean;
}

/**
 * Download link result
 */
export interface DownloadLinkResult {
  readonly success: boolean;
  readonly downloadUrl: string;
  readonly expiresAt: Date;
  readonly oneTimeUse: boolean;
  readonly token: string;
  readonly error?: string;
}

/**
 * Download record
 */
export interface DownloadRecord {
  readonly recordId: string;
  readonly fileId: string;
  readonly userId: string;
  readonly downloadUrl: string;
  readonly token: string;
  readonly expiresAt: Date;
  readonly oneTimeUse: boolean;
  readonly used: boolean;
  readonly usedAt: Date | null;
  readonly createdAt: Date;
}

// ── Cache ───────────────────────────────────────────────────────

/**
 * Cache entry
 */
export interface CacheEntry {
  readonly fileId: string;
  readonly key: string;
  readonly size: number;
  readonly hitCount: number;
  readonly lastAccessedAt: Date;
  readonly createdAt: Date;
  readonly expiresAt: Date | null;
}

/**
 * Cache configuration
 */
export interface CacheConfiguration {
  readonly enabled: boolean;
  readonly maxSize: number;
  readonly maxEntries: number;
  readonly defaultTtlMs: number;
  readonly evictionPolicy: 'lru' | 'lfu' | 'fifo' | 'random';
}

// ── Cleanup ─────────────────────────────────────────────────────

/**
 * Cleanup configuration
 */
export interface CleanupConfiguration {
  readonly enabled: boolean;
  readonly intervalMs: number;
  readonly expiredFilesCleanup: boolean;
  readonly failedJobFilesCleanup: boolean;
  readonly cancelledJobFilesCleanup: boolean;
  readonly orphanFilesCleanup: boolean;
  readonly temporaryArtifactsCleanup: boolean;
  readonly maxAge: number;
  readonly batchSize: number;
}

/**
 * Cleanup result
 */
export interface CleanupResult {
  readonly timestamp: Date;
  readonly expiredFilesDeleted: number;
  readonly failedJobFilesDeleted: number;
  readonly cancelledJobFilesDeleted: number;
  readonly orphanFilesDeleted: number;
  readonly temporaryArtifactsDeleted: number;
  readonly totalDeleted: number;
  readonly totalSizeFreed: number;
  readonly errors: ReadonlyArray<string>;
  readonly durationMs: number;
}

// ── Storage Metrics ─────────────────────────────────────────────

/**
 * Storage metrics
 */
export interface StorageMetrics {
  readonly timestamp: Date;
  readonly totalFiles: number;
  readonly totalSize: number;
  readonly filesByType: Record<StorageType, number>;
  readonly sizeByType: Record<StorageType, number>;
  readonly averageFileSize: number;
  readonly largestFile: { readonly fileId: string; readonly size: number } | null;
  readonly storageGrowth: number;
  readonly cacheHitRate: number;
  readonly cacheSize: number;
  readonly cacheEntries: number;
  readonly cleanupStats: {
    readonly totalCleanups: number;
    readonly totalFilesDeleted: number;
    readonly totalSizeFreed: number;
  };
  readonly downloadStats: {
    readonly totalDownloads: number;
    readonly totalBandwidth: number;
    readonly averageDownloadSize: number;
  };
}

/**
 * Storage usage
 */
export interface StorageUsage {
  readonly provider: StorageProviderType;
  readonly totalSize: number;
  readonly fileCount: number;
  readonly availableSpace: number | null;
}

// ── Audit ───────────────────────────────────────────────────────

/**
 * Audit action
 */
export type AuditAction =
  | 'FILE_CREATED'
  | 'FILE_DELETED'
  | 'FILE_MOVED'
  | 'FILE_COPIED'
  | 'FILE_RENAMED'
  | 'FILE_RETRIEVED'
  | 'FILE_DOWNLOADED'
  | 'FILE_ARCHIVED'
  | 'FILE_RESTORED'
  | 'FILE_COMPRESSED'
  | 'FILE_DECOMPRESSED'
  | 'FILE_ENCRYPTED'
  | 'FILE_DECRYPTED'
  | 'PERMISSION_CHANGED'
  | 'VERSION_CREATED'
  | 'VERSION_ROLLBACK'
  | 'CACHE_HIT'
  | 'CACHE_MISS'
  | 'CLEANUP_STARTED'
  | 'CLEANUP_COMPLETED';

/**
 * Audit entry
 */
export interface AuditEntry {
  readonly entryId: string;
  readonly fileId: string;
  readonly jobId: string | null;
  readonly userId: string;
  readonly action: AuditAction;
  readonly timestamp: Date;
  readonly details: Record<string, unknown>;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}

// ── Events ──────────────────────────────────────────────────────

/**
 * Storage event types
 */
export type StorageEventType =
  | 'file_stored'
  | 'file_deleted'
  | 'file_moved'
  | 'file_retrieved'
  | 'file_archived'
  | 'file_restored'
  | 'file_compressed'
  | 'file_decompressed'
  | 'file_encrypted'
  | 'file_decrypted'
  | 'download_started'
  | 'download_completed'
  | 'download_failed'
  | 'cleanup_started'
  | 'cleanup_completed'
  | 'cache_hit'
  | 'cache_miss'
  | 'cache_evicted'
  | 'version_created'
  | 'version_rollback'
  | 'permission_changed'
  | 'error_occurred';

/**
 * Storage event
 */
export interface StorageEvent {
  readonly type: StorageEventType;
  readonly fileId: string;
  readonly jobId: string | null;
  readonly timestamp: Date;
  readonly data: Record<string, unknown>;
}

// ── Configuration ───────────────────────────────────────────────

/**
 * Storage configuration
 */
export interface StorageConfiguration {
  readonly rootPath: string;
  readonly providers: ReadonlyArray<StorageProviderConfig>;
  readonly cache: CacheConfiguration;
  readonly cleanup: CleanupConfiguration;
  readonly retention: RetentionPolicy;
  readonly retentionDays: number;
  readonly encryption: {
    readonly enabled: boolean;
    readonly algorithm: string;
    readonly keyRotationDays: number;
  };
  readonly compression: {
    readonly enabled: boolean;
    readonly algorithm: CompressionType;
    readonly minSize: number;
  };
  readonly download: {
    readonly defaultExpirationMs: number;
    readonly maxExpirationMs: number;
    readonly allowOneTimeUse: boolean;
    readonly maxDownloadsPerFile: number;
  };
  readonly versioning: {
    readonly enabled: boolean;
    readonly maxVersions: number;
    readonly immutableVersions: boolean;
  };
}

/**
 * Storage provider configuration
 */
export interface StorageProviderConfig {
  readonly type: StorageProviderType;
  readonly name: string;
  readonly enabled: boolean;
  readonly priority: number;
  readonly config: Record<string, unknown>;
}

// ── Storage Path Directories ────────────────────────────────────

/**
 * Storage directory names
 */
export const STORAGE_DIRECTORIES: Record<StorageType, string> = {
  input: 'uploads',
  temporary: 'temporary',
  intermediate: 'intermediate',
  output: 'output',
  cache: 'cache',
  logs: 'logs',
  thumbnails: 'thumbnails',
  metadata: 'metadata',
  audit: 'audit',
} as const;

// ── Utility Functions ───────────────────────────────────────────

/**
 * Generate storage path
 */
export function generateStoragePath(
  storageType: StorageType,
  jobId: string | null,
  fileId: string,
  filename: string
): string {
  const dir = STORAGE_DIRECTORIES[storageType];
  const jobDir = jobId ? `${jobId}/` : '';
  return `${dir}/${jobDir}${fileId}/${filename}`;
}

/**
 * Generate stored filename
 */
export function generateStoredFilename(originalFilename: string, fileId: string): string {
  const ext = originalFilename.includes('.') ? originalFilename.split('.').pop() : '';
  return ext ? `${fileId}.${ext}` : fileId;
}

/**
 * Validate file metadata
 */
export function validateFileMetadata(metadata: Partial<StorageFileMetadata>): string[] {
  const errors: string[] = [];

  if (!metadata.fileId) errors.push('fileId is required');
  if (!metadata.userId) errors.push('userId is required');
  if (!metadata.originalFilename) errors.push('originalFilename is required');
  if (!metadata.storedFilename) errors.push('storedFilename is required');
  if (!metadata.storagePath) errors.push('storagePath is required');
  if (!metadata.storageType) errors.push('storageType is required');
  if (!metadata.storageProvider) errors.push('storageProvider is required');
  if (!metadata.mimeType) errors.push('mimeType is required');
  if (metadata.fileSize === undefined || metadata.fileSize < 0) errors.push('fileSize must be non-negative');
  if (!metadata.sha256Hash) errors.push('sha256Hash is required');

  return errors;
}

/**
 * Get retention policy label
 */
export function getRetentionPolicyLabel(policy: RetentionPolicy): string {
  const labels: Record<RetentionPolicy, string> = {
    keep_forever: 'Keep Forever',
    delete_after_days: 'Delete After Days',
    archive_after_days: 'Archive After Days',
    manual_cleanup: 'Manual Cleanup',
  };
  return labels[policy];
}

/**
 * Check if file is expired
 */
export function isFileExpired(metadata: StorageFileMetadata): boolean {
  if (!metadata.expiresAt) return false;
  return new Date() > metadata.expiresAt;
}

/**
 * Check if file can be deleted
 */
export function canDeleteFile(metadata: StorageFileMetadata): boolean {
  return metadata.state === 'active' || metadata.state === 'archived';
}

/**
 * Check if file is archived
 */
export function isFileArchived(metadata: StorageFileMetadata): boolean {
  return metadata.state === 'archived';
}
