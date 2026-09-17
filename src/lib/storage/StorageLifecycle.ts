/**
 * Storage Lifecycle
 *
 * Manages the lifecycle of files including retention, archival, and expiration.
 */

import type {
  StorageFileMetadata,
  RetentionPolicy,
  CleanupConfiguration,
} from './StorageTypes';
import type { StorageRegistry } from './StorageRegistry';

// ── Lifecycle Manager ───────────────────────────────────────────

export class StorageLifecycleManager {
  private registry: StorageRegistry;
  private config: CleanupConfiguration;
  private lifecycleTimer: ReturnType<typeof setInterval> | null = null;

  constructor(registry: StorageRegistry, config?: Partial<CleanupConfiguration>) {
    this.registry = registry;
    this.config = {
      enabled: true,
      intervalMs: 60 * 60 * 1000, // 1 hour
      expiredFilesCleanup: true,
      failedJobFilesCleanup: true,
      cancelledJobFilesCleanup: true,
      orphanFilesCleanup: true,
      temporaryArtifactsCleanup: true,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      batchSize: 100,
      ...config,
    };
  }

  /**
   * Start lifecycle management
   */
  start(): void {
    if (this.lifecycleTimer) {
      this.stop();
    }

    this.lifecycleTimer = setInterval(() => {
      this.processLifecycle();
    }, this.config.intervalMs);
  }

  /**
   * Stop lifecycle management
   */
  stop(): void {
    if (this.lifecycleTimer) {
      clearInterval(this.lifecycleTimer);
      this.lifecycleTimer = null;
    }
  }

  /**
   * Process lifecycle
   */
  async processLifecycle(): Promise<void> {
    if (!this.config.enabled) return;

    // Process expired files
    if (this.config.expiredFilesCleanup) {
      await this.processExpiredFiles();
    }

    // Process failed job files
    if (this.config.failedJobFilesCleanup) {
      await this.processFailedJobFiles();
    }

    // Process cancelled job files
    if (this.config.cancelledJobFilesCleanup) {
      await this.processCancelledJobFiles();
    }

    // Process orphan files
    if (this.config.orphanFilesCleanup) {
      await this.processOrphanFiles();
    }

    // Process temporary artifacts
    if (this.config.temporaryArtifactsCleanup) {
      await this.processTemporaryArtifacts();
    }
  }

  /**
   * Process expired files
   */
  async processExpiredFiles(): Promise<number> {
    const expiredFiles = this.registry.getExpiredFiles();
    let deletedCount = 0;

    for (const file of expiredFiles.slice(0, this.config.batchSize)) {
      if (this.shouldDeleteFile(file)) {
        const deleted = await this.registry.deleteFile(file.fileId);
        if (deleted) deletedCount++;
      }
    }

    return deletedCount;
  }

  /**
   * Process failed job files
   */
  async processFailedJobFiles(): Promise<number> {
    const failedFiles = this.registry.listByState('corrupted');
    let deletedCount = 0;

    for (const file of failedFiles.slice(0, this.config.batchSize)) {
      const deleted = await this.registry.deleteFile(file.fileId);
      if (deleted) deletedCount++;
    }

    return deletedCount;
  }

  /**
   * Process cancelled job files
   */
  async processCancelledJobFiles(): Promise<number> {
    const cancelledFiles = this.registry.listByState('deleted');
    let deletedCount = 0;

    for (const file of cancelledFiles.slice(0, this.config.batchSize)) {
      const deleted = await this.registry.deleteFile(file.fileId);
      if (deleted) deletedCount++;
    }

    return deletedCount;
  }

  /**
   * Process orphan files
   */
  async processOrphanFiles(): Promise<number> {
    const allFiles = this.registry.getMetadataManager().exportMetadata();
    const orphanFiles = allFiles.filter(file => !file.jobId);
    let deletedCount = 0;

    for (const file of orphanFiles.slice(0, this.config.batchSize)) {
      const age = Date.now() - file.createdAt.getTime();
      if (age > this.config.maxAge) {
        const deleted = await this.registry.deleteFile(file.fileId);
        if (deleted) deletedCount++;
      }
    }

    return deletedCount;
  }

  /**
   * Process temporary artifacts
   */
  async processTemporaryArtifacts(): Promise<number> {
    const tempFiles = this.registry.listByType('temporary');
    let deletedCount = 0;

    for (const file of tempFiles.slice(0, this.config.batchSize)) {
      const age = Date.now() - file.createdAt.getTime();
      if (age > this.config.maxAge) {
        const deleted = await this.registry.deleteFile(file.fileId);
        if (deleted) deletedCount++;
      }
    }

    return deletedCount;
  }

  /**
   * Check if file should be deleted
   */
  private shouldDeleteFile(file: StorageFileMetadata): boolean {
    // Check retention policy
    if (file.retentionPolicy === 'keep_forever') {
      return false;
    }

    // Check age
    const age = Date.now() - file.createdAt.getTime();
    if (file.retentionPolicy === 'delete_after_days' && file.retentionDays) {
      const maxAge = file.retentionDays * 24 * 60 * 60 * 1000;
      return age > maxAge;
    }

    return false;
  }

  /**
   * Archive file
   */
  async archiveFile(fileId: string): Promise<boolean> {
    const metadata = this.registry.getMetadata(fileId);
    if (!metadata) return false;

    const updated = this.registry.getMetadataManager().changeState(
      fileId,
      'archived',
      'Archived by lifecycle manager',
      'system'
    );

    return updated !== null;
  }

  /**
   * Restore file
   */
  async restoreFile(fileId: string): Promise<boolean> {
    const metadata = this.registry.getMetadata(fileId);
    if (!metadata || metadata.state !== 'archived') return false;

    const updated = this.registry.getMetadataManager().changeState(
      fileId,
      'active',
      'Restored from archive',
      'system'
    );

    return updated !== null;
  }

  /**
   * Soft delete file
   */
  async softDeleteFile(fileId: string, reason: string, deletedBy: string): Promise<boolean> {
    const metadata = this.registry.getMetadata(fileId);
    if (!metadata) return false;

    const updated = this.registry.getMetadataManager().changeState(
      fileId,
      'deleted',
      reason,
      deletedBy
    );

    return updated !== null;
  }

  /**
   * Hard delete file
   */
  async hardDeleteFile(fileId: string): Promise<boolean> {
    return this.registry.deleteFile(fileId);
  }

  /**
   * Get files by retention policy
   */
  getFilesByRetentionPolicy(policy: RetentionPolicy): readonly StorageFileMetadata[] {
    return this.registry.getMetadataManager().getByRetentionPolicy(policy);
  }

  /**
   * Set retention policy
   */
  setRetentionPolicy(
    fileId: string,
    policy: RetentionPolicy,
    retentionDays?: number
  ): boolean {
    const updated = this.registry.getMetadataManager().updateMetadata(fileId, {
      retentionPolicy: policy,
      retentionDays: retentionDays ?? null,
    });

    return updated !== null;
  }

  /**
   * Get lifecycle statistics
   */
  getLifecycleStatistics(): {
    totalFiles: number;
    activeFiles: number;
    archivedFiles: number;
    deletedFiles: number;
    expiredFiles: number;
    filesByRetentionPolicy: Record<RetentionPolicy, number>;
  } {
    const metadataManager = this.registry.getMetadataManager();
    const allFiles = metadataManager.exportMetadata();

    const activeFiles = allFiles.filter(f => f.state === 'active').length;
    const archivedFiles = allFiles.filter(f => f.state === 'archived').length;
    const deletedFiles = allFiles.filter(f => f.state === 'deleted').length;
    const expiredFiles = this.registry.getExpiredFiles().length;

    const filesByRetentionPolicy: Record<RetentionPolicy, number> = {
      keep_forever: 0,
      delete_after_days: 0,
      archive_after_days: 0,
      manual_cleanup: 0,
    };

    for (const file of allFiles) {
      filesByRetentionPolicy[file.retentionPolicy]++;
    }

    return {
      totalFiles: allFiles.length,
      activeFiles,
      archivedFiles,
      deletedFiles,
      expiredFiles,
      filesByRetentionPolicy,
    };
  }
}
