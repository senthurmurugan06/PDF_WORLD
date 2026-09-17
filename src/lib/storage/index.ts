/**
 * Storage Module
 *
 * Enterprise Storage Manager for managing file lifecycle.
 */

// ── Types ───────────────────────────────────────────────────────

export type {
  StorageType,
  StorageProviderType,
  FileState,
  RetentionPolicy,
  AccessPolicy,
  CompressionType,
  StorageFileMetadata,
  FileStateEntry,
  StoreFileRequest,
  StoreFileResult,
  RetrieveFileRequest,
  RetrieveFileResult,
  DownloadLinkRequest,
  DownloadLinkResult,
  DownloadRecord,
  CacheEntry,
  CacheConfiguration,
  CleanupConfiguration,
  CleanupResult,
  StorageMetrics,
  StorageUsage,
  AuditAction,
  AuditEntry,
  StorageEventType,
  StorageEvent,
  StorageConfiguration,
  StorageProviderConfig,
} from './StorageTypes';

export {
  STORAGE_DIRECTORIES,
  generateStoragePath,
  generateStoredFilename,
  validateFileMetadata,
  getRetentionPolicyLabel,
  isFileExpired,
  canDeleteFile,
  isFileArchived,
} from './StorageTypes';

// ── Provider ────────────────────────────────────────────────────

export type {
  StorageProvider,
  StoreResult,
  RetrieveResult,
  BaseProviderConfig,
  LocalProviderConfig,
  MemoryProviderConfig,
  S3ProviderConfig,
} from './StorageProvider';

export {
  StorageProviderFactory,
  calculateHash,
  isValidProviderName,
  getProviderPriority,
  sortByPriority,
} from './StorageProvider';

// ── Local Provider ──────────────────────────────────────────────

export { LocalStorageProvider } from './LocalStorageProvider';

// ── Memory Provider ─────────────────────────────────────────────

export { MemoryStorageProvider } from './MemoryStorageProvider';

// ── Metadata ────────────────────────────────────────────────────

export { StorageMetadataManager } from './StorageMetadata';

// ── Registry ────────────────────────────────────────────────────

export { StorageRegistry } from './StorageRegistry';

// ── Lifecycle ───────────────────────────────────────────────────

export { StorageLifecycleManager } from './StorageLifecycle';

// ── Download ────────────────────────────────────────────────────

export { DownloadManager } from './DownloadManager';

// ── Cache ───────────────────────────────────────────────────────

export { CacheManager } from './CacheManager';

// ── Cleanup ─────────────────────────────────────────────────────

export { CleanupManager } from './CleanupManager';

// ── Metrics ─────────────────────────────────────────────────────

export { StorageMetricsManager } from './StorageMetrics';

// ── Events ──────────────────────────────────────────────────────

export type { StorageEventListener } from './StorageEvents';

export {
  StorageEventEmitter,
  createFileStoredEvent,
  createFileDeletedEvent,
  createFileMovedEvent,
  createFileRetrievedEvent,
  createFileArchivedEvent,
  createDownloadStartedEvent,
  createDownloadCompletedEvent,
  createCleanupStartedEvent,
  createCleanupCompletedEvent,
  createErrorOccurredEvent,
  formatStorageEvent,
} from './StorageEvents';

// ── Logger ──────────────────────────────────────────────────────

export type { LogLevel } from './StorageLogger';

export { StorageLogger } from './StorageLogger';

// ── Manager ─────────────────────────────────────────────────────

export {
  StorageManager,
  createStorageManager,
  getDefaultStorageConfiguration,
} from './StorageManager';
