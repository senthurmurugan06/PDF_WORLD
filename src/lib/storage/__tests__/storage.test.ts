/**
 * Storage Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LocalStorageProvider } from '../LocalStorageProvider';
import { MemoryStorageProvider } from '../MemoryStorageProvider';
import { StorageMetadataManager } from '../StorageMetadata';
import { CacheManager } from '../CacheManager';
import { StorageEventEmitter, createFileStoredEvent, createFileDeletedEvent, formatStorageEvent } from '../StorageEvents';
import { StorageLogger } from '../StorageLogger';
import { StorageManager, createStorageManager } from '../StorageManager';
import {
  generateStoragePath,
  generateStoredFilename,
  validateFileMetadata,
  getRetentionPolicyLabel,
  isFileExpired,
  canDeleteFile,
  isFileArchived,
} from '../StorageTypes';
import type { StorageFileMetadata } from '../StorageTypes';

// ── Mock Data ───────────────────────────────────────────────────

const createMockFileData = () => new Uint8Array([72, 101, 108, 108, 111]); // "Hello"

const createMockMetadata = (overrides?: Partial<StorageFileMetadata>): StorageFileMetadata => ({
  fileId: 'file-123',
  jobId: 'job-123',
  userId: 'user-123',
  sessionId: 'session-123',
  originalFilename: 'test.pdf',
  storedFilename: 'file-123.pdf',
  storagePath: 'output/job-123/file-123/file-123.pdf',
  storageType: 'output',
  storageProvider: 'local',
  mimeType: 'application/pdf',
  fileExtension: 'pdf',
  fileSize: 1024,
  sha256Hash: 'abc123',
  createdAt: new Date(),
  modifiedAt: new Date(),
  expiresAt: null,
  retentionPolicy: 'keep_forever',
  retentionDays: null,
  encrypted: false,
  encryptionKey: null,
  compressed: false,
  compressionType: 'none',
  compressionRatio: null,
  version: 1,
  previousVersionId: null,
  latestVersionId: 'file-123',
  owner: 'user-123',
  accessPolicy: 'private',
  accessControlList: [],
  tags: [],
  downloadCount: 0,
  lastDownloadedAt: null,
  state: 'active',
  stateHistory: [{ state: 'active', timestamp: new Date(), reason: 'Created', changedBy: 'user-123' }],
  customMetadata: {},
  ...overrides,
});

// ── LocalStorageProvider Tests ───────────────────────────────────

describe('LocalStorageProvider', () => {
  let provider: LocalStorageProvider;

  beforeEach(() => {
    provider = new LocalStorageProvider({
      type: 'local',
      name: 'test-local',
      enabled: true,
      priority: 1,
      rootPath: './test-storage',
      maxFileSize: 1024 * 1024,
      allowedExtensions: ['pdf', 'docx'],
    });
  });

  it('should store file', async () => {
    const result = await provider.store('test/file.pdf', createMockFileData());
    expect(result.success).toBe(true);
    expect(result.path).toBe('test/file.pdf');
    expect(result.size).toBe(5);
  });

  it('should retrieve file', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const result = await provider.retrieve('test/file.pdf');
    expect(result.success).toBe(true);
    expect(result.data).toEqual(createMockFileData());
  });

  it('should delete file', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const deleted = await provider.delete('test/file.pdf');
    expect(deleted).toBe(true);
  });

  it('should copy file', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const copied = await provider.copy('test/file.pdf', 'test/file2.pdf');
    expect(copied).toBe(true);

    const exists = await provider.exists('test/file2.pdf');
    expect(exists).toBe(true);
  });

  it('should move file', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const moved = await provider.move('test/file.pdf', 'test/file2.pdf');
    expect(moved).toBe(true);

    const existsOld = await provider.exists('test/file.pdf');
    const existsNew = await provider.exists('test/file2.pdf');
    expect(existsOld).toBe(false);
    expect(existsNew).toBe(true);
  });

  it('should check file exists', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const exists = await provider.exists('test/file.pdf');
    expect(exists).toBe(true);
  });

  it('should get file size', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const size = await provider.getSize('test/file.pdf');
    expect(size).toBe(5);
  });

  it('should get storage usage', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const usage = await provider.getUsage();
    expect(usage.fileCount).toBe(1);
    expect(usage.totalSize).toBe(5);
  });

  it('should list files', async () => {
    await provider.store('test/file1.pdf', createMockFileData());
    await provider.store('test/file2.pdf', createMockFileData());
    const files = await provider.list('test/');
    expect(files.length).toBe(2);
  });

  it('should create directory', async () => {
    const created = await provider.mkdir('test/dir');
    expect(created).toBe(true);
  });

  it('should check directory exists', async () => {
    await provider.mkdir('test/dir');
    const exists = await provider.dirExists('test/dir');
    expect(exists).toBe(true);
  });

  it('should check if available', async () => {
    const available = await provider.isAvailable();
    expect(available).toBe(true);
  });
});

// ── MemoryStorageProvider Tests ──────────────────────────────────

describe('MemoryStorageProvider', () => {
  let provider: MemoryStorageProvider;

  beforeEach(() => {
    provider = new MemoryStorageProvider({
      type: 'memory',
      name: 'test-memory',
      enabled: true,
      priority: 1,
      maxSize: 1024 * 1024,
      maxFiles: 100,
    });
  });

  it('should store file', async () => {
    const result = await provider.store('test/file.pdf', createMockFileData());
    expect(result.success).toBe(true);
    expect(result.path).toBe('test/file.pdf');
  });

  it('should retrieve file', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const result = await provider.retrieve('test/file.pdf');
    expect(result.success).toBe(true);
    expect(result.data).toEqual(createMockFileData());
  });

  it('should delete file', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const deleted = await provider.delete('test/file.pdf');
    expect(deleted).toBe(true);
  });

  it('should check file exists', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const exists = await provider.exists('test/file.pdf');
    expect(exists).toBe(true);
  });

  it('should get storage usage', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    const usage = await provider.getUsage();
    expect(usage.fileCount).toBe(1);
    expect(usage.totalSize).toBe(5);
  });

  it('should clear all files', async () => {
    await provider.store('test/file.pdf', createMockFileData());
    provider.clear();
    const count = provider.getFileCount();
    expect(count).toBe(0);
  });

  it('should check if available', async () => {
    const available = await provider.isAvailable();
    expect(available).toBe(true);
  });
});

// ── StorageMetadataManager Tests ─────────────────────────────────

describe('StorageMetadataManager', () => {
  let manager: StorageMetadataManager;

  beforeEach(() => {
    manager = new StorageMetadataManager();
  });

  it('should create metadata', () => {
    const metadata = manager.createMetadata({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      originalFilename: 'test.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc123',
    });

    expect(metadata.fileId).toBe('file-123');
    expect(metadata.version).toBe(1);
  });

  it('should get metadata', () => {
    manager.createMetadata({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: null,
      originalFilename: 'test.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc123',
    });

    const metadata = manager.getMetadata('file-123');
    expect(metadata).not.toBeNull();
    expect(metadata?.fileId).toBe('file-123');
  });

  it('should update metadata', () => {
    manager.createMetadata({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: null,
      originalFilename: 'test.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc123',
    });

    const updated = manager.updateMetadata('file-123', { fileSize: 2048 });
    expect(updated?.fileSize).toBe(2048);
  });

  it('should delete metadata', () => {
    manager.createMetadata({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: null,
      originalFilename: 'test.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc123',
    });

    const deleted = manager.deleteMetadata('file-123');
    expect(deleted).toBe(true);
  });

  it('should list by type', () => {
    manager.createMetadata({
      fileId: 'file-1',
      jobId: null,
      userId: 'user-1',
      sessionId: null,
      originalFilename: 'test1.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc1',
    });

    manager.createMetadata({
      fileId: 'file-2',
      jobId: null,
      userId: 'user-1',
      sessionId: null,
      originalFilename: 'test2.pdf',
      storageType: 'input',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc2',
    });

    const outputFiles = manager.listByType('output');
    expect(outputFiles.length).toBe(1);
  });

  it('should record download', () => {
    manager.createMetadata({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: null,
      originalFilename: 'test.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc123',
    });

    manager.recordDownload('file-123');
    const metadata = manager.getMetadata('file-123');
    expect(metadata?.downloadCount).toBe(1);
  });

  it('should change file state', () => {
    manager.createMetadata({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: null,
      originalFilename: 'test.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc123',
    });

    const updated = manager.changeState('file-123', 'archived', 'Archived', 'user-123');
    expect(updated?.state).toBe('archived');
  });

  it('should get count', () => {
    manager.createMetadata({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: null,
      originalFilename: 'test.pdf',
      storageType: 'output',
      storageProvider: 'local',
      mimeType: 'application/pdf',
      fileSize: 1024,
      sha256Hash: 'abc123',
    });

    expect(manager.getCount()).toBe(1);
  });
});

// ── CacheManager Tests ──────────────────────────────────────────

describe('CacheManager', () => {
  let manager: CacheManager;

  beforeEach(() => {
    manager = new CacheManager();
  });

  it('should set cache entry', async () => {
    const entry = await manager.set('key-1', 'file-123', 1024);
    expect(entry).not.toBeNull();
    expect(entry?.fileId).toBe('file-123');
  });

  it('should get cache entry', async () => {
    await manager.set('key-1', 'file-123', 1024);
    const entry = await manager.get('key-1');
    expect(entry).not.toBeNull();
    expect(entry?.fileId).toBe('file-123');
  });

  it('should delete cache entry', async () => {
    await manager.set('key-1', 'file-123', 1024);
    const deleted = await manager.delete('key-1');
    expect(deleted).toBe(true);
  });

  it('should check if key exists', async () => {
    await manager.set('key-1', 'file-123', 1024);
    const exists = await manager.has('key-1');
    expect(exists).toBe(true);
  });

  it('should clear cache', async () => {
    await manager.set('key-1', 'file-123', 1024);
    await manager.clear();
    const count = manager.getEntryCount();
    expect(count).toBe(0);
  });

  it('should get cache statistics', async () => {
    await manager.set('key-1', 'file-123', 1024);
    const stats = manager.getStatistics();
    expect(stats.entryCount).toBe(1);
    expect(stats.totalSize).toBe(1024);
  });

  it('should get hit rate', async () => {
    await manager.set('key-1', 'file-123', 1024);
    await manager.get('key-1');
    await manager.get('nonexistent');
    const hitRate = manager.getHitRate();
    expect(hitRate).toBeGreaterThan(0);
  });

  it('should cleanup expired entries', async () => {
    await manager.set('key-1', 'file-123', 1024, -1000); // Already expired
    const cleaned = manager.cleanupExpired();
    expect(cleaned).toBe(1);
  });
});

// ── StorageEventEmitter Tests ────────────────────────────────────

describe('StorageEventEmitter', () => {
  let emitter: StorageEventEmitter;

  beforeEach(() => {
    emitter = new StorageEventEmitter();
  });

  it('should emit events', () => {
    const listener = vi.fn();
    emitter.on('file_stored', listener);

    emitter.emit(createFileStoredEvent('file-123', 'job-123'));

    expect(listener).toHaveBeenCalled();
  });

  it('should unsubscribe from events', () => {
    const listener = vi.fn();
    const unsub = emitter.on('file_stored', listener);

    emitter.emit(createFileStoredEvent('file-123', 'job-123'));
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    emitter.emit(createFileStoredEvent('file-456', 'job-456'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should track event history', () => {
    emitter.emit(createFileStoredEvent('file-1', 'job-1'));
    emitter.emit(createFileDeletedEvent('file-2', 'job-2'));

    const history = emitter.getHistory();
    expect(history.length).toBe(2);
  });

  it('should subscribe to all events', () => {
    const listener = vi.fn();
    emitter.onAny(listener);

    emitter.emit(createFileStoredEvent('file-1', 'job-1'));
    emitter.emit(createFileDeletedEvent('file-2', 'job-2'));

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('should format event', () => {
    const event = createFileStoredEvent('file-123', 'job-123');
    const formatted = formatStorageEvent(event);
    expect(formatted).toContain('file_stored');
    expect(formatted).toContain('file-123');
  });
});

// ── StorageLogger Tests ──────────────────────────────────────────

describe('StorageLogger', () => {
  let logger: StorageLogger;

  beforeEach(() => {
    logger = new StorageLogger({ minLevel: 'debug' });
  });

  it('should log storage operation', () => {
    logger.logOperation('store', 'file-123', true);
    const log = logger.getAuditLog();
    expect(log.length).toBe(0); // No audit entry for operations
  });

  it('should record audit entry', () => {
    logger.recordAudit({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      action: 'FILE_CREATED',
    });

    const log = logger.getAuditLog();
    expect(log.length).toBe(1);
    expect(log[0].action).toBe('FILE_CREATED');
  });

  it('should format audit entry', () => {
    const entry = {
      entryId: 'audit-123',
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      action: 'FILE_CREATED' as const,
      timestamp: new Date(),
      details: {},
      ipAddress: null,
      userAgent: null,
    };

    const formatted = logger.formatAuditEntry(entry);
    expect(formatted).toContain('FILE_CREATED');
    expect(formatted).toContain('file-123');
  });

  it('should generate audit report', () => {
    logger.recordAudit({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      action: 'FILE_CREATED',
    });

    const report = logger.generateAuditReport();
    expect(report).toContain('Audit Report');
    expect(report).toContain('FILE_CREATED');
  });
});

// ── StorageManager Tests ─────────────────────────────────────────

describe('StorageManager', () => {
  let manager: StorageManager;

  beforeEach(() => {
    manager = createStorageManager();
  });

  it('should create storage manager', () => {
    expect(manager).toBeDefined();
  });

  it('should store file', async () => {
    const result = await manager.store({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      originalFilename: 'test.pdf',
      data: createMockFileData(),
      mimeType: 'application/pdf',
      storageType: 'output',
    });

    expect(result.success).toBe(true);
    expect(result.fileId).toBe('file-123');
  });

  it('should retrieve file', async () => {
    await manager.store({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      originalFilename: 'test.pdf',
      data: createMockFileData(),
      mimeType: 'application/pdf',
      storageType: 'output',
    });

    const result = await manager.retrieve({ fileId: 'file-123' });
    expect(result.success).toBe(true);
    expect(result.data).toEqual(createMockFileData());
  });

  it('should delete file', async () => {
    await manager.store({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      originalFilename: 'test.pdf',
      data: createMockFileData(),
      mimeType: 'application/pdf',
      storageType: 'output',
    });

    const deleted = await manager.delete('file-123', 'user-123');
    expect(deleted).toBe(true);
  });

  it('should get metadata', async () => {
    await manager.store({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      originalFilename: 'test.pdf',
      data: createMockFileData(),
      mimeType: 'application/pdf',
      storageType: 'output',
    });

    const metadata = manager.getMetadata('file-123');
    expect(metadata).not.toBeNull();
    expect(metadata?.fileId).toBe('file-123');
  });

  it('should list files by type', async () => {
    await manager.store({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      originalFilename: 'test.pdf',
      data: createMockFileData(),
      mimeType: 'application/pdf',
      storageType: 'output',
    });

    const files = manager.listByType('output');
    expect(files.length).toBe(1);
  });

  it('should generate download link', async () => {
    await manager.store({
      fileId: 'file-123',
      jobId: 'job-123',
      userId: 'user-123',
      sessionId: 'session-123',
      originalFilename: 'test.pdf',
      data: createMockFileData(),
      mimeType: 'application/pdf',
      storageType: 'output',
    });

    const result = await manager.generateDownloadLink({
      fileId: 'file-123',
      userId: 'user-123',
    });

    expect(result.success).toBe(true);
    expect(result.downloadUrl).toContain('/api/download/');
  });

  it('should get storage metrics', async () => {
    const metrics = await manager.getStorageMetrics();
    expect(metrics.totalFiles).toBe(0);
  });

  it('should subscribe to events', () => {
    const listener = vi.fn();
    manager.onEvent(listener);
    // No error means success
  });

  it('should get health status', async () => {
    const health = await manager.getHealthStatus();
    // Status is 'critical' when no files exist, 'healthy' otherwise
    expect(['healthy', 'critical']).toContain(health.status);
    expect(health.providers).toBeDefined();
    expect(health.metrics).toBeDefined();
  });
});

// ── Type Utilities Tests ────────────────────────────────────────

describe('Type Utilities', () => {
  it('should generate storage path', () => {
    const path = generateStoragePath('output', 'job-123', 'file-123', 'test.pdf');
    expect(path).toContain('output/');
    expect(path).toContain('job-123/');
    expect(path).toContain('file-123');
  });

  it('should generate stored filename', () => {
    const filename = generateStoredFilename('test.pdf', 'file-123');
    expect(filename).toBe('file-123.pdf');
  });

  it('should validate file metadata', () => {
    const errors = validateFileMetadata({});
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should get retention policy label', () => {
    const label = getRetentionPolicyLabel('keep_forever');
    expect(label).toBe('Keep Forever');
  });

  it('should check if file is expired', () => {
    const metadata = createMockMetadata({
      expiresAt: new Date(Date.now() - 1000),
    });
    expect(isFileExpired(metadata)).toBe(true);
  });

  it('should check if file can be deleted', () => {
    const metadata = createMockMetadata({ state: 'active' });
    expect(canDeleteFile(metadata)).toBe(true);
  });

  it('should check if file is archived', () => {
    const metadata = createMockMetadata({ state: 'archived' });
    expect(isFileArchived(metadata)).toBe(true);
  });
});
