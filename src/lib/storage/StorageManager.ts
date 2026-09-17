/**
 * Storage Manager
 *
 * Main orchestrator for the Enterprise Storage Manager.
 * Coordinates all storage components and manages file lifecycle.
 */

import type {
  StorageFileMetadata,
  StorageType,
  StorageConfiguration,
  StoreFileRequest,
  StoreFileResult,
  RetrieveFileRequest,
  RetrieveFileResult,
  DownloadLinkRequest,
  DownloadLinkResult,
  StorageMetrics as StorageMetricsType,
  CleanupResult,
} from './StorageTypes';
import type { StorageProvider } from './StorageProvider';
import { StorageRegistry } from './StorageRegistry';
import { StorageLifecycleManager } from './StorageLifecycle';
import { DownloadManager } from './DownloadManager';
import { CacheManager } from './CacheManager';
import { CleanupManager } from './CleanupManager';
import { StorageMetricsManager } from './StorageMetrics';
import { StorageEventEmitter, createFileStoredEvent, createFileDeletedEvent, createFileRetrievedEvent, createDownloadStartedEvent, createDownloadCompletedEvent, createCleanupStartedEvent, createCleanupCompletedEvent, createErrorOccurredEvent } from './StorageEvents';
import { StorageLogger } from './StorageLogger';
import { LocalStorageProvider } from './LocalStorageProvider';
import { MemoryStorageProvider } from './MemoryStorageProvider';

// ── Default Configuration ───────────────────────────────────────

const DEFAULT_CONFIGURATION: StorageConfiguration = {
  rootPath: './storage',
  providers: [
    {
      type: 'local',
      name: 'local-main',
      enabled: true,
      priority: 1,
      config: {
        rootPath: './storage',
        maxFileSize: 100 * 1024 * 1024, // 100MB
        allowedExtensions: [],
      },
    },
    {
      type: 'memory',
      name: 'memory-cache',
      enabled: true,
      priority: 2,
      config: {
        maxSize: 50 * 1024 * 1024, // 50MB
        maxFiles: 1000,
      },
    },
  ],
  cache: {
    enabled: true,
    maxSize: 100 * 1024 * 1024, // 100MB
    maxEntries: 1000,
    defaultTtlMs: 60 * 60 * 1000, // 1 hour
    evictionPolicy: 'lru',
  },
  cleanup: {
    enabled: true,
    intervalMs: 60 * 60 * 1000, // 1 hour
    expiredFilesCleanup: true,
    failedJobFilesCleanup: true,
    cancelledJobFilesCleanup: true,
    orphanFilesCleanup: true,
    temporaryArtifactsCleanup: true,
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    batchSize: 100,
  },
  retention: 'keep_forever',
  retentionDays: null as unknown as number,
  encryption: {
    enabled: false,
    algorithm: 'AES-256',
    keyRotationDays: 90,
  },
  compression: {
    enabled: false,
    algorithm: 'gzip',
    minSize: 1024, // 1KB
  },
  download: {
    defaultExpirationMs: 60 * 60 * 1000, // 1 hour
    maxExpirationMs: 24 * 60 * 60 * 1000, // 24 hours
    allowOneTimeUse: true,
    maxDownloadsPerFile: 100,
  },
  versioning: {
    enabled: true,
    maxVersions: 10,
    immutableVersions: false,
  },
};

// ── Storage Manager ─────────────────────────────────────────────

export class StorageManager {
  private registry: StorageRegistry;
  private lifecycle: StorageLifecycleManager;
  private downloadManager: DownloadManager;
  private cacheManager: CacheManager;
  private cleanupManager: CleanupManager;
  private metricsManager: StorageMetricsManager;
  private eventEmitter: StorageEventEmitter;
  private logger: StorageLogger;
  private config: StorageConfiguration;

  constructor(config?: Partial<StorageConfiguration>) {
    this.config = { ...DEFAULT_CONFIGURATION, ...config };

    // Initialize components
    this.registry = new StorageRegistry();
    this.lifecycle = new StorageLifecycleManager(this.registry, this.config.cleanup);
    this.downloadManager = new DownloadManager(this.registry, this.config.download);
    this.cacheManager = new CacheManager(this.config.cache);
    this.cleanupManager = new CleanupManager(this.registry, this.config.cleanup);
    this.metricsManager = new StorageMetricsManager(
      this.registry,
      this.cacheManager,
      this.cleanupManager,
      this.downloadManager
    );
    this.eventEmitter = new StorageEventEmitter();
    this.logger = new StorageLogger();

    // Initialize providers
    this.initializeProviders();
  }

  /**
   * Initialize providers
   */
  private initializeProviders(): void {
    for (const providerConfig of this.config.providers) {
      if (!providerConfig.enabled) continue;

      let provider: StorageProvider;

      switch (providerConfig.type) {
        case 'local':
          provider = new LocalStorageProvider({
            type: 'local',
            name: providerConfig.name,
            enabled: true,
            priority: providerConfig.priority,
            rootPath: (providerConfig.config as { rootPath?: string }).rootPath ?? './storage',
            maxFileSize: (providerConfig.config as { maxFileSize?: number }).maxFileSize ?? 100 * 1024 * 1024,
            allowedExtensions: (providerConfig.config as { allowedExtensions?: readonly string[] }).allowedExtensions ?? [],
          });
          break;
        case 'memory':
          provider = new MemoryStorageProvider({
            type: 'memory',
            name: providerConfig.name,
            enabled: true,
            priority: providerConfig.priority,
            maxSize: (providerConfig.config as { maxSize?: number }).maxSize ?? 50 * 1024 * 1024,
            maxFiles: (providerConfig.config as { maxFiles?: number }).maxFiles ?? 1000,
          });
          break;
        default:
          continue;
      }

      this.registry.registerProvider(provider);
    }
  }

  /**
   * Start storage manager
   */
  start(): void {
    this.lifecycle.start();
    this.cleanupManager.start();
    this.logger.info('Storage manager started');
  }

  /**
   * Stop storage manager
   */
  stop(): void {
    this.lifecycle.stop();
    this.cleanupManager.stop();
    this.logger.info('Storage manager stopped');
  }

  /**
   * Store file
   */
  async store(request: StoreFileRequest): Promise<StoreFileResult> {
    const startTime = Date.now();

    try {
      const result = await this.registry.storeFile(request);

      if (result.success) {
        // Emit event
        this.eventEmitter.emit(createFileStoredEvent(request.fileId, request.jobId, {
          storageType: request.storageType,
          fileSize: result.fileSize,
        }));

        // Log operation
        this.logger.logOperation('store', request.fileId, true, {
          storageType: request.storageType,
          fileSize: result.fileSize,
        });

        // Record audit
        this.logger.recordAudit({
          fileId: request.fileId,
          jobId: request.jobId,
          userId: request.userId,
          action: 'FILE_CREATED',
          details: {
            storageType: request.storageType,
            originalFilename: request.originalFilename,
          },
        });
      } else {
        // Log error
        this.logger.error('Store failed', { fileId: request.fileId, error: result.error });

        // Emit error event
        this.eventEmitter.emit(createErrorOccurredEvent(request.fileId, request.jobId, result.error ?? 'Unknown error'));
      }

      // Log performance
      this.logger.logPerformance('store', Date.now() - startTime, { fileId: request.fileId });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error('Store exception', { fileId: request.fileId, error: errorMessage });
      this.eventEmitter.emit(createErrorOccurredEvent(request.fileId, request.jobId, errorMessage));

      return {
        success: false,
        fileId: request.fileId,
        storagePath: '',
        storageProvider: 'local',
        fileSize: 0,
        sha256Hash: '',
        metadata: null as unknown as StorageFileMetadata,
        error: errorMessage,
      };
    }
  }

  /**
   * Retrieve file
   */
  async retrieve(request: RetrieveFileRequest): Promise<RetrieveFileResult> {
    const startTime = Date.now();

    try {
      const result = await this.registry.retrieveFile(request);

      if (result.success) {
        // Emit event
        this.eventEmitter.emit(createFileRetrievedEvent(request.fileId, null, {
          fileSize: result.data?.length ?? 0,
        }));

        // Log operation
        this.logger.logOperation('retrieve', request.fileId, true, {
          fileSize: result.data?.length ?? 0,
        });
      } else {
        // Log error
        this.logger.error('Retrieve failed', { fileId: request.fileId, error: result.error });
      }

      // Log performance
      this.logger.logPerformance('retrieve', Date.now() - startTime, { fileId: request.fileId });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error('Retrieve exception', { fileId: request.fileId, error: errorMessage });

      return {
        success: false,
        fileId: request.fileId,
        data: null,
        metadata: null,
        error: errorMessage,
      };
    }
  }

  /**
   * Delete file
   */
  async delete(fileId: string, userId?: string): Promise<boolean> {
    const startTime = Date.now();

    try {
      const metadata = this.registry.getMetadata(fileId);
      const deleted = await this.registry.deleteFile(fileId);

      if (deleted) {
        // Emit event
        this.eventEmitter.emit(createFileDeletedEvent(fileId, metadata?.jobId ?? null));

        // Log operation
        this.logger.logOperation('delete', fileId, true);

        // Record audit
        if (userId) {
          this.logger.recordAudit({
            fileId,
            jobId: metadata?.jobId ?? null,
            userId,
            action: 'FILE_DELETED',
          });
        }
      } else {
        this.logger.error('Delete failed', { fileId });
      }

      // Log performance
      this.logger.logPerformance('delete', Date.now() - startTime, { fileId });

      return deleted;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error('Delete exception', { fileId, error: errorMessage });
      return false;
    }
  }

  /**
   * Move file
   */
  async move(fileId: string, destinationPath: string): Promise<boolean> {
    const startTime = Date.now();

    try {
      const moved = await this.registry.moveFile(fileId, destinationPath);

      if (moved) {
        this.logger.logOperation('move', fileId, true, { destinationPath });
      } else {
        this.logger.error('Move failed', { fileId, destinationPath });
      }

      this.logger.logPerformance('move', Date.now() - startTime, { fileId });

      return moved;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error('Move exception', { fileId, error: errorMessage });
      return false;
    }
  }

  /**
   * Copy file
   */
  async copy(fileId: string, destinationPath: string, newFileId: string): Promise<string | null> {
    const startTime = Date.now();

    try {
      const newId = await this.registry.copyFile(fileId, destinationPath, newFileId);

      if (newId) {
        this.logger.logOperation('copy', fileId, true, { newFileId: newId });
      } else {
        this.logger.error('Copy failed', { fileId, destinationPath });
      }

      this.logger.logPerformance('copy', Date.now() - startTime, { fileId });

      return newId;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error('Copy exception', { fileId, error: errorMessage });
      return null;
    }
  }

  /**
   * Generate download link
   */
  async generateDownloadLink(request: DownloadLinkRequest): Promise<DownloadLinkResult> {
    const startTime = Date.now();

    try {
      // Emit event
      this.eventEmitter.emit(createDownloadStartedEvent(request.fileId, null, {
        userId: request.userId,
      }));

      const result = await this.downloadManager.generateDownloadLink(request);

      if (result.success) {
        // Emit event
        this.eventEmitter.emit(createDownloadCompletedEvent(request.fileId, null, {
          token: result.token,
        }));

        // Log download
        this.logger.logDownload(request.fileId, request.userId, true, {
          oneTimeUse: result.oneTimeUse,
        });

        // Record audit
        this.logger.recordAudit({
          fileId: request.fileId,
          jobId: null,
          userId: request.userId,
          action: 'FILE_DOWNLOADED',
        });
      } else {
        this.logger.error('Download link generation failed', {
          fileId: request.fileId,
          error: result.error,
        });
      }

      this.logger.logPerformance('generateDownloadLink', Date.now() - startTime, {
        fileId: request.fileId,
      });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error('Download link exception', { fileId: request.fileId, error: errorMessage });

      return {
        success: false,
        downloadUrl: '',
        expiresAt: new Date(),
        oneTimeUse: false,
        token: '',
        error: errorMessage,
      };
    }
  }

  /**
   * Get metadata
   */
  getMetadata(fileId: string): StorageFileMetadata | null {
    return this.registry.getMetadata(fileId);
  }

  /**
   * List files by type
   */
  listByType(storageType: StorageType): readonly StorageFileMetadata[] {
    return this.registry.listByType(storageType);
  }

  /**
   * List files by user
   */
  listByUser(userId: string): readonly StorageFileMetadata[] {
    return this.registry.listByUser(userId);
  }

  /**
   * List files by job
   */
  listByJob(jobId: string): readonly StorageFileMetadata[] {
    return this.registry.listByJob(jobId);
  }

  /**
   * Get storage metrics
   */
  async getStorageMetrics(): Promise<StorageMetricsType> {
    return this.metricsManager.getMetrics();
  }

  /**
   * Run cleanup
   */
  async runCleanup(): Promise<CleanupResult> {
    this.eventEmitter.emit(createCleanupStartedEvent());

    const result = await this.cleanupManager.runCleanup();

    this.eventEmitter.emit(createCleanupCompletedEvent({
      filesDeleted: result.totalDeleted,
      sizeFreed: result.totalSizeFreed,
    }));

    this.logger.logCleanup(result.totalDeleted, result.totalSizeFreed, result.durationMs, [...result.errors]);

    return result;
  }

  /**
   * Subscribe to events
   */
  onEvent(listener: (event: import('./StorageTypes').StorageEvent) => void): () => void {
    return this.eventEmitter.onAny(listener);
  }

  /**
   * Get event history
   */
  getEventHistory(type?: import('./StorageTypes').StorageEventType): readonly import('./StorageTypes').StorageEvent[] {
    return this.eventEmitter.getHistory(type);
  }

  /**
   * Get audit log
   */
  getAuditLog(options?: {
    fileId?: string;
    userId?: string;
    limit?: number;
  }): readonly import('./StorageTypes').AuditEntry[] {
    return this.logger.getAuditLog(options);
  }

  /**
   * Get health status
   */
  async getHealthStatus(): Promise<{
    status: 'healthy' | 'degraded' | 'critical';
    providers: Array<{ name: string; available: boolean }>;
    metrics: StorageMetricsType;
  }> {
    void this.registry.getMetadataManager().exportMetadata();
    const providerStatuses = await Promise.all(
      this.config.providers.map(async p => ({
        name: p.name,
        available: p.enabled,
      }))
    );

    const metrics = await this.metricsManager.getMetrics();
    const cacheStats = this.cacheManager.getStatistics();

    let status: 'healthy' | 'degraded' | 'critical' = 'healthy';
    if (cacheStats.hitRate < 0.5) status = 'degraded';
    if (metrics.totalFiles === 0) status = 'critical';

    return {
      status,
      providers: providerStatuses,
      metrics,
    };
  }

  /**
   * Shutdown
   */
  async shutdown(): Promise<void> {
    this.stop();
    await this.cacheManager.clear();
    this.logger.info('Storage manager shut down');
  }
}

// ── Factory Function ────────────────────────────────────────────

/**
 * Create storage manager
 */
export function createStorageManager(config?: Partial<StorageConfiguration>): StorageManager {
  return new StorageManager(config);
}

/**
 * Get default configuration
 */
export function getDefaultStorageConfiguration(): StorageConfiguration {
  return { ...DEFAULT_CONFIGURATION };
}
