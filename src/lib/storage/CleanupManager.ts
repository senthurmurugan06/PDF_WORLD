/**
 * Cleanup Manager
 *
 * Manages automatic cleanup of expired, failed, cancelled, and orphan files.
 */

import type {
  CleanupConfiguration,
  CleanupResult,
  StorageFileMetadata,
} from './StorageTypes';
import type { StorageRegistry } from './StorageRegistry';

// ── Cleanup Manager ─────────────────────────────────────────────

export class CleanupManager {
  private registry: StorageRegistry;
  private config: CleanupConfiguration;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private cleanupHistory: CleanupResult[] = [];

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
   * Start automatic cleanup
   */
  start(): void {
    if (this.cleanupTimer) {
      this.stop();
    }

    this.cleanupTimer = setInterval(() => {
      this.runCleanup();
    }, this.config.intervalMs);
  }

  /**
   * Stop automatic cleanup
   */
  stop(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Run cleanup
   */
  async runCleanup(): Promise<CleanupResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    let expiredFilesDeleted = 0;
    let failedJobFilesDeleted = 0;
    let cancelledJobFilesDeleted = 0;
    let orphanFilesDeleted = 0;
    let temporaryArtifactsDeleted = 0;

    // Cleanup expired files
    if (this.config.expiredFilesCleanup) {
      try {
        expiredFilesDeleted = await this.cleanupExpiredFiles();
      } catch (error) {
        errors.push(`Expired files cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Cleanup failed job files
    if (this.config.failedJobFilesCleanup) {
      try {
        failedJobFilesDeleted = await this.cleanupFailedJobFiles();
      } catch (error) {
        errors.push(`Failed job files cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Cleanup cancelled job files
    if (this.config.cancelledJobFilesCleanup) {
      try {
        cancelledJobFilesDeleted = await this.cleanupCancelledJobFiles();
      } catch (error) {
        errors.push(`Cancelled job files cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Cleanup orphan files
    if (this.config.orphanFilesCleanup) {
      try {
        orphanFilesDeleted = await this.cleanupOrphanFiles();
      } catch (error) {
        errors.push(`Orphan files cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Cleanup temporary artifacts
    if (this.config.temporaryArtifactsCleanup) {
      try {
        temporaryArtifactsDeleted = await this.cleanupTemporaryArtifacts();
      } catch (error) {
        errors.push(`Temporary artifacts cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    const totalDeleted = expiredFilesDeleted + failedJobFilesDeleted + cancelledJobFilesDeleted + orphanFilesDeleted + temporaryArtifactsDeleted;
    const totalSizeFreed = this.calculateSizeFreed(totalDeleted);

    const result: CleanupResult = {
      timestamp: new Date(),
      expiredFilesDeleted,
      failedJobFilesDeleted,
      cancelledJobFilesDeleted,
      orphanFilesDeleted,
      temporaryArtifactsDeleted,
      totalDeleted,
      totalSizeFreed,
      errors,
      durationMs: Date.now() - startTime,
    };

    this.cleanupHistory.push(result);
    if (this.cleanupHistory.length > 100) {
      this.cleanupHistory.shift();
    }

    return result;
  }

  /**
   * Cleanup expired files
   */
  async cleanupExpiredFiles(): Promise<number> {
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
   * Cleanup failed job files
   */
  async cleanupFailedJobFiles(): Promise<number> {
    const failedFiles = this.registry.listByState('corrupted');
    let deletedCount = 0;

    for (const file of failedFiles.slice(0, this.config.batchSize)) {
      const deleted = await this.registry.deleteFile(file.fileId);
      if (deleted) deletedCount++;
    }

    return deletedCount;
  }

  /**
   * Cleanup cancelled job files
   */
  async cleanupCancelledJobFiles(): Promise<number> {
    const cancelledFiles = this.registry.listByState('deleted');
    let deletedCount = 0;

    for (const file of cancelledFiles.slice(0, this.config.batchSize)) {
      const deleted = await this.registry.deleteFile(file.fileId);
      if (deleted) deletedCount++;
    }

    return deletedCount;
  }

  /**
   * Cleanup orphan files
   */
  async cleanupOrphanFiles(): Promise<number> {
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
   * Cleanup temporary artifacts
   */
  async cleanupTemporaryArtifacts(): Promise<number> {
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
    if (file.retentionPolicy === 'keep_forever') {
      return false;
    }

    const age = Date.now() - file.createdAt.getTime();
    if (file.retentionPolicy === 'delete_after_days' && file.retentionDays) {
      const maxAge = file.retentionDays * 24 * 60 * 60 * 1000;
      return age > maxAge;
    }

    return false;
  }

  /**
   * Calculate size freed
   */
  private calculateSizeFreed(filesDeleted: number): number {
    // Estimate based on average file size
    const avgFileSize = 1024 * 100; // 100KB average
    return filesDeleted * avgFileSize;
  }

  /**
   * Get cleanup history
   */
  getCleanupHistory(limit: number = 10): readonly CleanupResult[] {
    return this.cleanupHistory.slice(-limit);
  }

  /**
   * Get cleanup statistics
   */
  getCleanupStatistics(): {
    totalCleanups: number;
    totalFilesDeleted: number;
    totalSizeFreed: number;
    averageDurationMs: number;
    lastCleanup: Date | null;
  } {
    const history = this.cleanupHistory;
    const totalCleanups = history.length;
    const totalFilesDeleted = history.reduce((sum, r) => sum + r.totalDeleted, 0);
    const totalSizeFreed = history.reduce((sum, r) => sum + r.totalSizeFreed, 0);
    const averageDurationMs = totalCleanups > 0
      ? history.reduce((sum, r) => sum + r.durationMs, 0) / totalCleanups
      : 0;
    const lastCleanup = history.length > 0 ? history[history.length - 1].timestamp : null;

    return {
      totalCleanups,
      totalFilesDeleted,
      totalSizeFreed,
      averageDurationMs,
      lastCleanup,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<CleanupConfiguration>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get configuration
   */
  getConfiguration(): CleanupConfiguration {
    return { ...this.config };
  }

  /**
   * Check if cleanup is running
   */
  isRunning(): boolean {
    return this.cleanupTimer !== null;
  }
}
