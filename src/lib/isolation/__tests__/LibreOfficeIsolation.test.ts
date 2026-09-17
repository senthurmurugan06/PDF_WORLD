/**
 * LibreOffice Worker Isolation Tests
 *
 * Tests for concurrent conversion isolation, workspace management,
 * and process lifecycle.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  WorkspaceManager,
  ProcessIsolationManager,
  LibreOfficeIsolationService,
  createLibreOfficeIsolationService,
} from '../LibreOfficeIsolation';

// ── Test Helpers ──────────────────────────────────────────────────────────

function createTestConfig(overrides = {}) {
  const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'isolation-test-'));
  return {
    tempDir: testDir,
    libreOfficePath: '/Applications/LibreOffice.app/Contents/MacOS/soffice',
    conversionTimeout: 5000,
    keepTempFiles: false,
    ...overrides,
  };
}

function createDummyOfficeFile(dir: string, name: string): Buffer {
  // Create a minimal DOCX file (ZIP with basic structure)
  const content = Buffer.from('PK\u0003\u0004minimal docx content');
  fs.writeFileSync(path.join(dir, name), content);
  return content;
}

// ── WorkspaceManager Tests ────────────────────────────────────────────────

describe('WorkspaceManager', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(testDir, { recursive: true, force: true });
    } catch {
      // Best effort
    }
  });

  it('should create isolated workspace for each conversion', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const workspace1 = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc1.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const workspace2 = manager.createWorkspace({
      conversionId: 'conv-002',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc2.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Workspaces should be different
    expect(workspace1.workDir).not.toBe(workspace2.workDir);
    expect(workspace1.workspaceId).not.toBe(workspace2.workspaceId);

    // Both should exist
    expect(fs.existsSync(workspace1.workDir)).toBe(true);
    expect(fs.existsSync(workspace2.workDir)).toBe(true);
  });

  it('should sanitize filenames to prevent path traversal', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const workspace = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: '../../etc/passwd',
      mimeType: 'application/octet-stream',
    });

    // Filename should be sanitized
    expect(workspace.inputPath).not.toContain('..');
    expect(workspace.inputPath).not.toContain('/etc');
  });

  it('should create LibreOffice profile directory', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const workspace = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Profile directory should exist
    expect(fs.existsSync(workspace.profileDir)).toBe(true);
  });

  it('should write and read input file', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const workspace = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test content'),
      inputFilename: 'doc.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Write input file
    const testBuffer = Buffer.from('test content');
    manager.writeInputFile(workspace, testBuffer);

    // Verify file exists
    expect(fs.existsSync(workspace.inputPath)).toBe(true);

    // Verify content
    const readBuffer = fs.readFileSync(workspace.inputPath);
    expect(readBuffer.toString()).toBe('test content');
  });

  it('should cleanup workspace on removal', () => {
    const config = createTestConfig({ tempDir: testDir, keepTempFiles: false });
    const manager = new WorkspaceManager(config);

    const workspace = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Verify workspace exists
    expect(fs.existsSync(workspace.workDir)).toBe(true);

    // Remove workspace
    manager.removeWorkspace(workspace.workspaceId);

    // Verify workspace is removed
    expect(fs.existsSync(workspace.workDir)).toBe(false);
  });

  it('should keep workspace when keepTempFiles is true', () => {
    const config = createTestConfig({ tempDir: testDir, keepTempFiles: true });
    const manager = new WorkspaceManager(config);

    const workspace = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Write a file
    manager.writeInputFile(workspace, Buffer.from('test'));

    // Remove workspace
    manager.removeWorkspace(workspace.workspaceId);

    // Verify workspace still exists
    expect(fs.existsSync(workspace.workDir)).toBe(true);
  });

  it('should track active workspaces', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    expect(manager.getActiveCount()).toBe(0);

    const workspace1 = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc1.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    expect(manager.getActiveCount()).toBe(1);

    const workspace2 = manager.createWorkspace({
      conversionId: 'conv-002',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc2.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    expect(manager.getActiveCount()).toBe(2);

    manager.removeWorkspace(workspace1.workspaceId);
    expect(manager.getActiveCount()).toBe(1);
  });
});

// ── ProcessIsolationManager Tests ─────────────────────────────────────────

describe('ProcessIsolationManager', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'process-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(testDir, { recursive: true, force: true });
    } catch {
      // Best effort
    }
  });

  it('should track active processes', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new ProcessIsolationManager(config);

    expect(manager.getActiveCount()).toBe(0);
  });

  it('should cancel active conversion', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new ProcessIsolationManager(config);

    // No active process to cancel
    const result = manager.cancelConversion('nonexistent-id');
    expect(result).toBe(false);
  });

  it('should cancel all conversions', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new ProcessIsolationManager(config);

    // Should not throw
    manager.cancelAll();
    expect(manager.getActiveCount()).toBe(0);
  });
});

// ── LibreOfficeIsolationService Tests ─────────────────────────────────────

describe('LibreOfficeIsolationService', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'service-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(testDir, { recursive: true, force: true });
    } catch {
      // Best effort
    }
  });

  it('should create service with default config', () => {
    const service = createLibreOfficeIsolationService({ tempDir: testDir });
    expect(service).toBeDefined();
  });

  it('should report health status', async () => {
    const service = createLibreOfficeIsolationService({ tempDir: testDir });
    const health = await service.healthCheck();

    expect(health).toHaveProperty('status');
    expect(health).toHaveProperty('activeConversions');
    expect(health).toHaveProperty('libreOfficeAvailable');
  });

  it('should track active conversions', () => {
    const service = createLibreOfficeIsolationService({ tempDir: testDir });
    expect(service.getActiveCount()).toBe(0);
  });
});

// ── Security Tests ────────────────────────────────────────────────────────

describe('Security', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'security-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(testDir, { recursive: true, force: true });
    } catch {
      // Best effort
    }
  });

  it('should prevent path traversal in filenames', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const maliciousFilenames = [
      '../../etc/passwd',
      '..\\..\\windows\\system32\\config\\sam',
      '/etc/passwd',
      'C:\\Windows\\System32\\config\\sam',
      'doc/../../../secret.txt',
    ];

    for (const filename of maliciousFilenames) {
      const workspace = manager.createWorkspace({
        conversionId: `conv-${Date.now()}`,
        inputBuffer: Buffer.from('test'),
        inputFilename: filename,
        mimeType: 'application/octet-stream',
      });

      // Input path should not contain actual path traversal separators
      expect(workspace.inputPath).not.toContain('/../');
      expect(workspace.inputPath).not.toContain('/etc/');
      expect(workspace.inputPath).not.toContain('\\Windows\\');
      // The workspace portion should only be under the tempDir
      expect(workspace.inputPath.startsWith(testDir)).toBe(true);

      manager.removeWorkspace(workspace.workspaceId);
    }
  });

  it('should create unique profiles per conversion', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const workspace1 = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc1.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const workspace2 = manager.createWorkspace({
      conversionId: 'conv-002',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc2.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Profiles should be different
    expect(workspace1.profileDir).not.toBe(workspace2.profileDir);

    manager.removeWorkspace(workspace1.workspaceId);
    manager.removeWorkspace(workspace2.workspaceId);
  });
});

// ── Concurrency Tests ─────────────────────────────────────────────────────

describe('Concurrency', () => {
  let testDir: string;

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'concurrency-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(testDir, { recursive: true, force: true });
    } catch {
      // Best effort
    }
  });

  it('should handle multiple concurrent workspace creations', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const workspaces = [];
    for (let i = 0; i < 10; i++) {
      const workspace = manager.createWorkspace({
        conversionId: `conv-${i}`,
        inputBuffer: Buffer.from(`test ${i}`),
        inputFilename: `doc${i}.docx`,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      workspaces.push(workspace);
    }

    // All workspaces should be unique
    const workDirs = workspaces.map(w => w.workDir);
    const uniqueDirs = new Set(workDirs);
    expect(uniqueDirs.size).toBe(10);

    // All should exist
    for (const workspace of workspaces) {
      expect(fs.existsSync(workspace.workDir)).toBe(true);
    }

    // Cleanup
    for (const workspace of workspaces) {
      manager.removeWorkspace(workspace.workspaceId);
    }
  });

  it('should isolate concurrent file operations', () => {
    const config = createTestConfig({ tempDir: testDir });
    const manager = new WorkspaceManager(config);

    const workspace1 = manager.createWorkspace({
      conversionId: 'conv-001',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const workspace2 = manager.createWorkspace({
      conversionId: 'conv-002',
      inputBuffer: Buffer.from('test'),
      inputFilename: 'doc.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    // Write different files to each workspace
    manager.writeInputFile(workspace1, Buffer.from('content1'));
    manager.writeInputFile(workspace2, Buffer.from('content2'));

    // Verify isolation
    const content1 = fs.readFileSync(workspace1.inputPath, 'utf-8');
    const content2 = fs.readFileSync(workspace2.inputPath, 'utf-8');

    expect(content1).toBe('content1');
    expect(content2).toBe('content2');

    // Cleanup
    manager.removeWorkspace(workspace1.workspaceId);
    manager.removeWorkspace(workspace2.workspaceId);
  });
});
