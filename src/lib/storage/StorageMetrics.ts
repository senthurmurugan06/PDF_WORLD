/**
 * Storage Metrics
 *
 * Tracks storage usage, file counts, growth, and performance metrics.
 */

import type {
  StorageMetrics as StorageMetricsType,
  StorageType,
  StorageUsage,
} from './StorageTypes';
import type { StorageRegistry } from './StorageRegistry';
import type { CacheManager } from './CacheManager';
import type { CleanupManager } from './CleanupManager';
import type { DownloadManager } from './DownloadManager';

// ── Storage Metrics Manager ─────────────────────────────────────

export class StorageMetricsManager {
  private registry: StorageRegistry;
  private cacheManager: CacheManager;
  private cleanupManager: CleanupManager;
  private downloadManager: DownloadManager;
  private metricsHistory: StorageMetricsType[] = [];
  private previousSize = 0;

  constructor(
    registry: StorageRegistry,
    cacheManager: CacheManager,
    cleanupManager: CleanupManager,
    downloadManager: DownloadManager
  ) {
    this.registry = registry;
    this.cacheManager = cacheManager;
    this.cleanupManager = cleanupManager;
    this.downloadManager = downloadManager;
  }

  /**
   * Get current storage metrics
   */
  async getMetrics(): Promise<StorageMetricsType> {
    const metadataManager = this.registry.getMetadataManager();
    const allFiles = metadataManager.exportMetadata();
    const now = new Date();

    // Calculate file counts by type
    const filesByType: Record<StorageType, number> = {
      input: 0,
      temporary: 0,
      intermediate: 0,
      output: 0,
      cache: 0,
      metadata: 0,
      logs: 0,
      thumbnails: 0,
      audit: 0,
    };

    // Calculate size by type
    const sizeByType: Record<StorageType, number> = {
      input: 0,
      temporary: 0,
      intermediate: 0,
      output: 0,
      cache: 0,
      metadata: 0,
      logs: 0,
      thumbnails: 0,
      audit: 0,
    };

    let totalSize = 0;
    let largestFile: { fileId: string; size: number } | null = null;

    for (const file of allFiles) {
      filesByType[file.storageType]++;
      sizeByType[file.storageType] += file.fileSize;
      totalSize += file.fileSize;

      if (!largestFile || file.fileSize > largestFile.size) {
        largestFile = { fileId: file.fileId, size: file.fileSize };
      }
    }

    const totalFiles = allFiles.length;
    const averageFileSize = totalFiles > 0 ? totalSize / totalFiles : 0;

    // Calculate storage growth
    const storageGrowth = totalSize - this.previousSize;
    this.previousSize = totalSize;

    // Get cache statistics
    const cacheStats = this.cacheManager.getStatistics();

    // Get cleanup statistics
    const cleanupStats = this.cleanupManager.getCleanupStatistics();

    // Get download statistics
    const downloadStats = this.downloadManager.getDownloadStatistics();

    const metrics: StorageMetricsType = {
      timestamp: now,
      totalFiles,
      totalSize,
      filesByType,
      sizeByType,
      averageFileSize,
      largestFile,
      storageGrowth,
      cacheHitRate: cacheStats.hitRate,
      cacheSize: cacheStats.totalSize,
      cacheEntries: cacheStats.entryCount,
      cleanupStats: {
        totalCleanups: cleanupStats.totalCleanups,
        totalFilesDeleted: cleanupStats.totalFilesDeleted,
        totalSizeFreed: cleanupStats.totalSizeFreed,
      },
      downloadStats: {
        totalDownloads: downloadStats.totalDownloads,
        totalBandwidth: this.calculateTotalBandwidth(),
        averageDownloadSize: this.calculateAverageDownloadSize(),
      },
    };

    // Store metrics history
    this.metricsHistory.push(metrics);
    if (this.metricsHistory.length > 1000) {
      this.metricsHistory.shift();
    }

    return metrics;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit: number = 100): readonly StorageMetricsType[] {
    return this.metricsHistory.slice(-limit);
  }

  /**
   * Get storage usage by provider
   */
  async getStorageUsage(): Promise<readonly StorageUsage[]> {
    const providers = this.registry.getMetadataManager().exportMetadata();
    const usageByProvider: Map<string, StorageUsage> = new Map();

    for (const file of providers) {
      const existing = usageByProvider.get(file.storageProvider);
      if (existing) {
        usageByProvider.set(file.storageProvider, {
          ...existing,
          totalSize: existing.totalSize + file.fileSize,
          fileCount: existing.fileCount + 1,
        });
      } else {
        usageByProvider.set(file.storageProvider, {
          provider: file.storageProvider,
          totalSize: file.fileSize,
          fileCount: 1,
          availableSpace: null,
        });
      }
    }

    return Array.from(usageByProvider.values());
  }

  /**
   * Get file count by type
   */
  getFileCountByType(): Record<StorageType, number> {
    const metadataManager = this.registry.getMetadataManager();
    const allFiles = metadataManager.exportMetadata();

    const counts: Record<StorageType, number> = {
      input: 0,
      temporary: 0,
      intermediate: 0,
      output: 0,
      cache: 0,
      metadata: 0,
      logs: 0,
      thumbnails: 0,
      audit: 0,
    };

    for (const file of allFiles) {
      counts[file.storageType]++;
    }

    return counts;
  }

  /**
   * Get size by type
   */
  getSizeByType(): Record<StorageType, number> {
    const metadataManager = this.registry.getMetadataManager();
    const allFiles = metadataManager.exportMetadata();

    const sizes: Record<StorageType, number> = {
      input: 0,
      temporary: 0,
      intermediate: 0,
      output: 0,
      cache: 0,
      metadata: 0,
      logs: 0,
      thumbnails: 0,
      audit: 0,
    };

    for (const file of allFiles) {
      sizes[file.storageType] += file.fileSize;
    }

    return sizes;
  }

  /**
   * Get largest files
   */
  getLargestFiles(limit: number = 10): readonly { fileId: string; size: number; filename: string }[] {
    const metadataManager = this.registry.getMetadataManager();
    const allFiles = metadataManager.exportMetadata();

    return allFiles
      .map(f => ({ fileId: f.fileId, size: f.fileSize, filename: f.originalFilename }))
      .sort((a, b) => b.size - a.size)
      .slice(0, limit);
  }

  /**
   * Get oldest files
   */
  getOldestFiles(limit: number = 10): readonly { fileId: string; createdAt: Date; filename: string }[] {
    const metadataManager = this.registry.getMetadataManager();
    const allFiles = metadataManager.exportMetadata();

    return allFiles
      .map(f => ({ fileId: f.fileId, createdAt: f.createdAt, filename: f.originalFilename }))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit);
  }

  /**
   * Get most downloaded files
   */
  getMostDownloadedFiles(limit: number = 10): readonly { fileId: string; downloadCount: number; filename: string }[] {
    const metadataManager = this.registry.getMetadataManager();
    const allFiles = metadataManager.exportMetadata();

    return allFiles
      .map(f => ({ fileId: f.fileId, downloadCount: f.downloadCount, filename: f.originalFilename }))
      .sort((a, b) => b.downloadCount - a.downloadCount)
      .slice(0, limit);
  }

  /**
   * Calculate total bandwidth
   */
  private calculateTotalBandwidth(): number {
    const downloadStats = this.downloadManager.getDownloadStatistics();
    return downloadStats.totalDownloads * 1024 * 100; // Estimate 100KB per download
  }

  /**
   * Calculate average download size
   */
  private calculateAverageDownloadSize(): number {
    const downloadStats = this.downloadManager.getDownloadStatistics();
    return downloadStats.totalDownloads > 0 ? this.calculateTotalBandwidth() / downloadStats.totalDownloads : 0;
  }

  /**
   * Format metrics for display
   */
  formatMetrics(metrics: StorageMetricsType): string {
    return [
      `Storage Metrics (${metrics.timestamp.toISOString()})`,
      `Total Files: ${metrics.totalFiles}`,
      `Total Size: ${this.formatSize(metrics.totalSize)}`,
      `Average File Size: ${this.formatSize(metrics.averageFileSize)}`,
      `Largest File: ${metrics.largestFile ? this.formatSize(metrics.largestFile.size) : 'N/A'}`,
      `Storage Growth: ${this.formatSize(metrics.storageGrowth)}`,
      `Cache Hit Rate: ${(metrics.cacheHitRate * 100).toFixed(1)}%`,
      `Cache Entries: ${metrics.cacheEntries}`,
      `Total Cleanups: ${metrics.cleanupStats.totalCleanups}`,
      `Total Downloads: ${metrics.downloadStats.totalDownloads}`,
    ].join('\n');
  }

  /**
   * Format size
   */
  private formatSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }
}
