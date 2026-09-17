/**
 * Download Manager
 *
 * Manages secure download URLs, signed URLs, and download tracking.
 */

import type {
  DownloadLinkRequest,
  DownloadLinkResult,
  DownloadRecord,
  StorageConfiguration,
} from './StorageTypes';
import type { StorageRegistry } from './StorageRegistry';

// ── Download Manager ────────────────────────────────────────────

export class DownloadManager {
  private registry: StorageRegistry;
  private config: StorageConfiguration['download'];
  private downloadRecords: Map<string, DownloadRecord> = new Map();
  private tokenIndex: Map<string, string> = new Map(); // token -> recordId

  constructor(registry: StorageRegistry, config?: Partial<StorageConfiguration['download']>) {
    this.registry = registry;
    this.config = {
      defaultExpirationMs: 60 * 60 * 1000, // 1 hour
      maxExpirationMs: 24 * 60 * 60 * 1000, // 24 hours
      allowOneTimeUse: true,
      maxDownloadsPerFile: 100,
      ...config,
    };
  }

  /**
   * Generate download link
   */
  async generateDownloadLink(request: DownloadLinkRequest): Promise<DownloadLinkResult> {
    try {
      // Get metadata
      const metadata = this.registry.getMetadata(request.fileId);
      if (!metadata) {
        return {
          success: false,
          downloadUrl: '',
          expiresAt: new Date(),
          oneTimeUse: false,
          token: '',
          error: 'File not found',
        };
      }

      // Check access
      if (metadata.accessPolicy === 'private' && metadata.userId !== request.userId) {
        return {
          success: false,
          downloadUrl: '',
          expiresAt: new Date(),
          oneTimeUse: false,
          token: '',
          error: 'Access denied',
        };
      }

      // Check download limit
      if (metadata.downloadCount >= this.config.maxDownloadsPerFile) {
        return {
          success: false,
          downloadUrl: '',
          expiresAt: new Date(),
          oneTimeUse: false,
          token: '',
          error: 'Download limit exceeded',
        };
      }

      // Calculate expiration
      const expiresInMs = Math.min(
        request.expiresInMs ?? this.config.defaultExpirationMs,
        this.config.maxExpirationMs
      );
      const expiresAt = new Date(Date.now() + expiresInMs);

      // Check one-time use
      const oneTimeUse = request.oneTimeUse ?? this.config.allowOneTimeUse;

      // Generate token
      const token = this.generateToken();

      // Generate download URL
      const downloadUrl = this.generateDownloadUrl(request.fileId, token, expiresAt);

      // Create download record
      const recordId = `dl-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const record: DownloadRecord = {
        recordId,
        fileId: request.fileId,
        userId: request.userId,
        downloadUrl,
        token,
        expiresAt,
        oneTimeUse,
        used: false,
        usedAt: null,
        createdAt: new Date(),
      };

      // Store record
      this.downloadRecords.set(recordId, record);
      this.tokenIndex.set(token, recordId);

      return {
        success: true,
        downloadUrl,
        expiresAt,
        oneTimeUse,
        token,
      };
    } catch (error) {
      return {
        success: false,
        downloadUrl: '',
        expiresAt: new Date(),
        oneTimeUse: false,
        token: '',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Validate download token
   */
  validateToken(token: string): DownloadRecord | null {
    const recordId = this.tokenIndex.get(token);
    if (!recordId) return null;

    const record = this.downloadRecords.get(recordId);
    if (!record) return null;

    // Check expiration
    if (new Date() > record.expiresAt) {
      this.invalidateToken(token);
      return null;
    }

    // Check if already used (one-time use)
    if (record.oneTimeUse && record.used) {
      return null;
    }

    return record;
  }

  /**
   * Complete download
   */
  completeDownload(token: string): boolean {
    const recordId = this.tokenIndex.get(token);
    if (!recordId) return false;

    const record = this.downloadRecords.get(recordId);
    if (!record) return false;

    // Update record
    const updatedRecord: DownloadRecord = {
      ...record,
      used: true,
      usedAt: new Date(),
    };

    this.downloadRecords.set(recordId, updatedRecord);

    // Invalidate if one-time use
    if (record.oneTimeUse) {
      this.invalidateToken(token);
    }

    return true;
  }

  /**
   * Invalidate token
   */
  invalidateToken(token: string): void {
    const recordId = this.tokenIndex.get(token);
    if (recordId) {
      this.downloadRecords.delete(recordId);
      this.tokenIndex.delete(token);
    }
  }

  /**
   * Get download record
   */
  getDownloadRecord(recordId: string): DownloadRecord | null {
    return this.downloadRecords.get(recordId) ?? null;
  }

  /**
   * Get download records by file
   */
  getDownloadRecordsByFile(fileId: string): readonly DownloadRecord[] {
    return Array.from(this.downloadRecords.values()).filter(r => r.fileId === fileId);
  }

  /**
   * Get download records by user
   */
  getDownloadRecordsByUser(userId: string): readonly DownloadRecord[] {
    return Array.from(this.downloadRecords.values()).filter(r => r.userId === userId);
  }

  /**
   * Get download statistics
   */
  getDownloadStatistics(): {
    totalDownloads: number;
    activeTokens: number;
    expiredTokens: number;
    usedTokens: number;
    downloadsByFile: Record<string, number>;
    downloadsByUser: Record<string, number>;
  } {
    const records = Array.from(this.downloadRecords.values());
    const now = new Date();

    let activeTokens = 0;
    let expiredTokens = 0;
    let usedTokens = 0;
    const downloadsByFile: Record<string, number> = {};
    const downloadsByUser: Record<string, number> = {};

    for (const record of records) {
      if (record.used) {
        usedTokens++;
      } else if (now > record.expiresAt) {
        expiredTokens++;
      } else {
        activeTokens++;
      }

      downloadsByFile[record.fileId] = (downloadsByFile[record.fileId] ?? 0) + 1;
      downloadsByUser[record.userId] = (downloadsByUser[record.userId] ?? 0) + 1;
    }

    return {
      totalDownloads: records.length,
      activeTokens,
      expiredTokens,
      usedTokens,
      downloadsByFile,
      downloadsByUser,
    };
  }

  /**
   * Cleanup expired tokens
   */
  cleanupExpiredTokens(): number {
    const now = new Date();
    let cleanedCount = 0;

    for (const [token, recordId] of this.tokenIndex.entries()) {
      const record = this.downloadRecords.get(recordId);
      if (record && now > record.expiresAt) {
        this.downloadRecords.delete(recordId);
        this.tokenIndex.delete(token);
        cleanedCount++;
      }
    }

    return cleanedCount;
  }

  /**
   * Generate token
   */
  private generateToken(): string {
    const array = new Uint8Array(32);
    globalThis.crypto.getRandomValues(array);
    return Array.from(array)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Generate download URL
   */
  private generateDownloadUrl(fileId: string, token: string, expiresAt: Date): string {
    const timestamp = expiresAt.getTime();
    return `/api/download/${fileId}?token=${token}&expires=${timestamp}`;
  }

  /**
   * Get active token count
   */
  getActiveTokenCount(): number {
    const now = new Date();
    let count = 0;

    for (const record of this.downloadRecords.values()) {
      if (!record.used && now <= record.expiresAt) {
        count++;
      }
    }

    return count;
  }

  /**
   * Invalidate all tokens for file
   */
  invalidateFileTokens(fileId: string): number {
    let invalidatedCount = 0;

    for (const [token, recordId] of this.tokenIndex.entries()) {
      const record = this.downloadRecords.get(recordId);
      if (record && record.fileId === fileId) {
        this.downloadRecords.delete(recordId);
        this.tokenIndex.delete(token);
        invalidatedCount++;
      }
    }

    return invalidatedCount;
  }
}
