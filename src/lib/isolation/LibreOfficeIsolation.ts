/**
 * LibreOffice Worker Isolation
 *
 * Production-grade isolation for LibreOffice conversion processes.
 * Ensures concurrent conversions cannot interfere with each other.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { spawn, ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';

// ── Types ──────────────────────────────────────────────────────────────────

export interface IsolationConfig {
  /** Base temp directory for all conversions */
  tempDir: string;
  /** Path to LibreOffice binary */
  libreOfficePath: string;
  /** Conversion timeout in milliseconds */
  conversionTimeout: number;
  /** Whether to keep temp files for debugging */
  keepTempFiles: boolean;
}

export interface ConversionRequest {
  /** Unique conversion ID */
  conversionId: string;
  /** Input file buffer */
  inputBuffer: Buffer;
  /** Input filename (will be sanitized) */
  inputFilename: string;
  /** Input MIME type */
  mimeType: string;
}

export interface ConversionResult {
  /** Whether conversion succeeded */
  success: boolean;
  /** Output PDF buffer (if successful) */
  outputBuffer?: Buffer;
  /** Error message (if failed) */
  error?: string;
  /** Conversion duration in ms */
  duration: number;
  /** Number of pages in output */
  pageCount?: number;
  /** Quality score (0-100) */
  qualityScore?: number;
}

export interface WorkspaceInfo {
  /** Unique workspace ID */
  workspaceId: string;
  /** Full path to workspace directory */
  workDir: string;
  /** Path to input file */
  inputPath: string;
  /** Path to expected output file */
  outputPath: string;
  /** LibreOffice profile directory */
  profileDir: string;
  /** Creation timestamp */
  createdAt: Date;
}

// ── Default Configuration ──────────────────────────────────────────────────

export const DEFAULT_ISOLATION_CONFIG: IsolationConfig = {
  tempDir: process.env.TEMP_DIR || path.join(os.tmpdir(), 'pdfworld-conversions'),
  libreOfficePath: process.env.LIBREOFFICE_PATH || detectLibreOfficePath(),
  conversionTimeout: parseInt(process.env.CONVERSION_TIMEOUT || '120000', 10),
  keepTempFiles: process.env.KEEP_TEMP_FILES === 'true',
};

function detectLibreOfficePath(): string {
  switch (process.platform) {
    case 'darwin':
      return '/Applications/LibreOffice.app/Contents/MacOS/soffice';
    case 'win32':
      return 'C:\\Program Files\\LibreOffice\\program\\soffice.exe';
    default:
      return '/usr/bin/libreoffice';
  }
}

// ── Workspace Manager ──────────────────────────────────────────────────────

export class WorkspaceManager {
  private config: IsolationConfig;
  private activeWorkspaces: Map<string, WorkspaceInfo> = new Map();

  constructor(config: Partial<IsolationConfig> = {}) {
    this.config = { ...DEFAULT_ISOLATION_CONFIG, ...config };
    this.ensureBaseDirectory();
    this.cleanStaleWorkspaces();
  }

  /**
   * Ensure base temp directory exists
   */
  private ensureBaseDirectory(): void {
    if (!fs.existsSync(this.config.tempDir)) {
      fs.mkdirSync(this.config.tempDir, { recursive: true });
    }
  }

  /**
   * Clean up stale workspaces from previous runs
   */
  private cleanStaleWorkspaces(): void {
    try {
      const entries = fs.readdirSync(this.config.tempDir);
      const now = Date.now();
      const STALE_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

      for (const entry of entries) {
        // Only clean workspace directories (UUID format)
        if (entry.length !== 36) continue; // UUID length

        const dirPath = path.join(this.config.tempDir, entry);
        try {
          const stat = fs.statSync(dirPath);
          if (stat.isDirectory() && (now - stat.mtimeMs) > STALE_THRESHOLD_MS) {
            fs.rmSync(dirPath, { recursive: true, force: true });
            console.log(`[WORKSPACE] Cleaned stale workspace: ${entry}`);
          }
        } catch {
          // Ignore individual cleanup errors
        }
      }
    } catch {
      // Ignore directory read errors
    }
  }

  /**
   * Create isolated workspace for a conversion
   */
  createWorkspace(request: ConversionRequest): WorkspaceInfo {
    const workspaceId = request.conversionId || randomUUID();
    const workDir = path.join(this.config.tempDir, workspaceId);

    // Create workspace directory
    fs.mkdirSync(workDir, { recursive: true });

    // Create LibreOffice profile directory (isolated per conversion)
    const profileDir = path.join(workDir, '.libreoffice');
    fs.mkdirSync(profileDir, { recursive: true });

    // Sanitize input filename
    const safeFilename = this.sanitizeFilename(request.inputFilename);
    const inputPath = path.join(workDir, safeFilename);

    // Expected output path
    const outputBaseName = path.basename(safeFilename, path.extname(safeFilename));
    const outputPath = path.join(workDir, `${outputBaseName}.pdf`);

    const workspace: WorkspaceInfo = {
      workspaceId,
      workDir,
      inputPath,
      outputPath,
      profileDir,
      createdAt: new Date(),
    };

    this.activeWorkspaces.set(workspaceId, workspace);

    return workspace;
  }

  /**
   * Sanitize filename to prevent path traversal
   */
  private sanitizeFilename(filename: string): string {
    // Remove path components
    let sanitized = path.basename(filename);

    // Remove null bytes and dangerous characters
    sanitized = sanitized.replace(/[\x00-\x1f\x7f]/g, '');

    // Replace spaces and special characters
    sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '_');

    // Ensure reasonable length
    if (sanitized.length > 200) {
      const ext = path.extname(sanitized);
      sanitized = sanitized.substring(0, 200 - ext.length) + ext;
    }

    // Ensure it's not empty
    if (!sanitized || sanitized === '.') {
      sanitized = 'document.docx';
    }

    return sanitized;
  }

  /**
   * Write input file to workspace
   */
  writeInputFile(workspace: WorkspaceInfo, buffer: Buffer): void {
    fs.writeFileSync(workspace.inputPath, buffer);
  }

  /**
   * Read output file from workspace
   */
  readOutputFile(workspace: WorkspaceInfo): Buffer | null {
    if (fs.existsSync(workspace.outputPath)) {
      return fs.readFileSync(workspace.outputPath);
    }

    // Try to find any PDF in workspace
    const pdfFiles = fs.readdirSync(workspace.workDir).filter(f => f.endsWith('.pdf'));
    if (pdfFiles.length > 0) {
      return fs.readFileSync(path.join(workspace.workDir, pdfFiles[0]));
    }

    return null;
  }

  /**
   * Get workspace info
   */
  getWorkspace(workspaceId: string): WorkspaceInfo | undefined {
    return this.activeWorkspaces.get(workspaceId);
  }

  /**
   * Remove workspace
   */
  removeWorkspace(workspaceId: string): void {
    const workspace = this.activeWorkspaces.get(workspaceId);
    if (!workspace) return;

    if (!this.config.keepTempFiles) {
      try {
        fs.rmSync(workspace.workDir, { recursive: true, force: true });
      } catch {
        // Best effort cleanup
      }
    }

    this.activeWorkspaces.delete(workspaceId);
  }

  /**
   * Get active workspace count
   */
  getActiveCount(): number {
    return this.activeWorkspaces.size;
  }

  /**
   * Get all active workspace IDs
   */
  getActiveWorkspaceIds(): string[] {
    return Array.from(this.activeWorkspaces.keys());
  }
}

// ── Process Isolation Manager ──────────────────────────────────────────────

export class ProcessIsolationManager {
  private config: IsolationConfig;
  private activeProcesses: Map<string, ChildProcess> = new Map();

  constructor(config: Partial<IsolationConfig> = {}) {
    this.config = { ...DEFAULT_ISOLATION_CONFIG, ...config };
  }

  /**
   * Execute LibreOffice with full process isolation
   */
  async executeConversion(
    workspace: WorkspaceInfo,
    inputBuffer: Buffer
  ): Promise<ConversionResult> {
    const startTime = Date.now();
    const workspaceId = workspace.workspaceId;

    return new Promise((resolve) => {
      // Build LibreOffice arguments
      const args = [
        '--headless',
        '--norestore',
        '--convert-to', 'pdf',
        '--outdir', workspace.workDir,
        workspace.inputPath,
      ];

      // Spawn LibreOffice with isolated environment
      const child = spawn(this.config.libreOfficePath, args, {
        cwd: workspace.workDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          // Isolated environment for each conversion
          HOME: workspace.profileDir,
          TMPDIR: workspace.workDir,
          USER: `pdfworld-${workspaceId.slice(0, 8)}`,
          // Ensure no shared state
          LibreOffice_User: workspace.profileDir,
          // Remove potentially shared env vars
          PATH: process.env.PATH,
        },
        // Security: No shell execution
        shell: false,
      });

      this.activeProcesses.set(workspaceId, child);

      let stdout = '';
      let stderr = '';
      let killed = false;

      child.stdout?.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      child.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      // Set timeout
      const timeoutId = setTimeout(() => {
        killed = true;
        child.kill('SIGTERM');

        // Force kill after 5 seconds
        setTimeout(() => {
          if (!child.killed) {
            child.kill('SIGKILL');
          }
        }, 5000);
      }, this.config.conversionTimeout);

      child.on('close', (code) => {
        clearTimeout(timeoutId);
        this.activeProcesses.delete(workspaceId);

        const duration = Date.now() - startTime;

        if (killed) {
          resolve({
            success: false,
            error: 'Conversion timed out',
            duration,
          });
          return;
        }

        if (code !== 0) {
          resolve({
            success: false,
            error: `LibreOffice exited with code ${code}: ${stderr}`,
            duration,
          });
          return;
        }

        // Read output
        const outputBuffer = workspace.workDir
          ? this.readOutput(workspace)
          : null;

        if (!outputBuffer) {
          resolve({
            success: false,
            error: 'Failed to read output PDF',
            duration,
          });
          return;
        }

        // Validate PDF
        if (outputBuffer.length < 4 || outputBuffer.toString('ascii', 0, 4) !== '%PDF') {
          resolve({
            success: false,
            error: 'Output is not a valid PDF',
            duration,
          });
          return;
        }

        // Parse page count
        const pdfContent = outputBuffer.toString('latin1');
        const pageMatches = pdfContent.match(/\/Type\s*\/Page[^s]/g);
        const pageCount = pageMatches ? pageMatches.length : 0;

        resolve({
          success: true,
          outputBuffer,
          duration,
          pageCount,
          qualityScore: 100,
        });
      });

      child.on('error', (error) => {
        clearTimeout(timeoutId);
        this.activeProcesses.delete(workspaceId);

        resolve({
          success: false,
          error: error.message,
          duration: Date.now() - startTime,
        });
      });
    });
  }

  /**
   * Read output PDF from workspace
   */
  private readOutput(workspace: WorkspaceInfo): Buffer | null {
    if (fs.existsSync(workspace.outputPath)) {
      return fs.readFileSync(workspace.outputPath);
    }

    // Try to find any PDF in workspace
    const pdfFiles = fs.readdirSync(workspace.workDir).filter(f => f.endsWith('.pdf'));
    if (pdfFiles.length > 0) {
      return fs.readFileSync(path.join(workspace.workDir, pdfFiles[0]));
    }

    return null;
  }

  /**
   * Cancel a conversion
   */
  cancelConversion(conversionId: string): boolean {
    const child = this.activeProcesses.get(conversionId);
    if (child && !child.killed) {
      child.kill('SIGTERM');
      this.activeProcesses.delete(conversionId);
      return true;
    }
    return false;
  }

  /**
   * Cancel all active conversions
   */
  cancelAll(): void {
    for (const [id, child] of this.activeProcesses) {
      if (!child.killed) {
        child.kill('SIGTERM');
      }
    }
    this.activeProcesses.clear();
  }

  /**
   * Get active process count
   */
  getActiveCount(): number {
    return this.activeProcesses.size;
  }
}

// ── Main Isolation Service ─────────────────────────────────────────────────

export class LibreOfficeIsolationService {
  private workspaceManager: WorkspaceManager;
  private processManager: ProcessIsolationManager;
  private config: IsolationConfig;

  constructor(config: Partial<IsolationConfig> = {}) {
    this.config = { ...DEFAULT_ISOLATION_CONFIG, ...config };
    this.workspaceManager = new WorkspaceManager(this.config);
    this.processManager = new ProcessIsolationManager(this.config);
  }

  /**
   * Convert document with full isolation
   */
  async convert(request: ConversionRequest): Promise<ConversionResult> {
    // Create isolated workspace
    const workspace = this.workspaceManager.createWorkspace(request);

    try {
      // Write input file
      this.workspaceManager.writeInputFile(workspace, request.inputBuffer);

      // Execute conversion with process isolation
      const result = await this.processManager.executeConversion(
        workspace,
        request.inputBuffer
      );

      return result;
    } finally {
      // Always cleanup workspace
      this.workspaceManager.removeWorkspace(workspace.workspaceId);
    }
  }

  /**
   * Cancel a conversion
   */
  cancel(conversionId: string): boolean {
    return this.processManager.cancelConversion(conversionId);
  }

  /**
   * Cancel all conversions
   */
  cancelAll(): void {
    this.processManager.cancelAll();
    // Cleanup all workspaces
    for (const id of this.workspaceManager.getActiveWorkspaceIds()) {
      this.workspaceManager.removeWorkspace(id);
    }
  }

  /**
   * Get active conversion count
   */
  getActiveCount(): number {
    return this.processManager.getActiveCount();
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{
    status: string;
    activeConversions: number;
    libreOfficeAvailable: boolean;
  }> {
    let libreOfficeAvailable = false;
    try {
      const { execFile } = await import('child_process');
      const { promisify } = await import('util');
      const execFileAsync = promisify(execFile);
      await execFileAsync(this.config.libreOfficePath, ['--version']);
      libreOfficeAvailable = true;
    } catch {
      // LibreOffice not available
    }

    return {
      status: libreOfficeAvailable ? 'healthy' : 'unhealthy',
      activeConversions: this.getActiveCount(),
      libreOfficeAvailable,
    };
  }
}

// ── Factory Function ───────────────────────────────────────────────────────

export function createLibreOfficeIsolationService(
  config?: Partial<IsolationConfig>
): LibreOfficeIsolationService {
  return new LibreOfficeIsolationService(config);
}
