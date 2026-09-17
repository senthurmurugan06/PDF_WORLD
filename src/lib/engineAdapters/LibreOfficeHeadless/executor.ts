/**
 * LibreOffice Headless Executor
 *
 * Executes LibreOffice in headless mode as a child process.
 * Handles process spawning, timeout, output capture, and cleanup.
 */

import { execFile, spawn, ChildProcess } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { randomUUID } from 'crypto';
import type { LibreOfficeHeadlessConfig } from './config';

const execFileAsync = promisify(execFile);

export interface ExecutionResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  outputPath: string;
  duration: number;
}

export interface LibreOfficeVersionInfo {
  version: string;
  buildId: string;
  available: boolean;
}

export class LibreOfficeHeadlessExecutor {
  private config: LibreOfficeHeadlessConfig;
  private activeProcesses: Map<string, ChildProcess> = new Map();

  constructor(config: LibreOfficeHeadlessConfig) {
    this.config = config;
  }

  /**
   * Check if LibreOffice is available on the system
   */
  async checkAvailability(): Promise<LibreOfficeVersionInfo> {
    try {
      const { stdout } = await execFileAsync(this.config.binaryPath, ['--version'], {
        timeout: 10000,
      });

      const versionMatch = stdout.match(/LibreOffice\s+([\d.]+)/);
      const buildMatch = stdout.match(/Build ID:\s*(\S+)/);

      return {
        version: versionMatch?.[1] || 'unknown',
        buildId: buildMatch?.[1] || 'unknown',
        available: true,
      };
    } catch {
      return {
        version: '',
        buildId: '',
        available: false,
      };
    }
  }

  /**
   * Convert an Office document to PDF using LibreOffice headless mode.
   *
   * Security measures:
   * - Isolated temporary working directory per conversion
   * - Path traversal prevention
   * - No shell expansion (uses execFile, not exec)
   * - Process timeout enforcement
   * - Automatic cleanup of temporary files
   * - No server filesystem paths exposed to client
   */
  async convertToPdf(
    inputBuffer: Buffer,
    inputFilename: string,
    conversionId?: string
  ): Promise<ExecutionResult> {
    const id = conversionId || randomUUID();
    const startTime = Date.now();

    // Security: Sanitize filename to prevent path traversal
    const safeFilename = this.sanitizeFilename(inputFilename);

    // Create isolated working directory
    const workDir = this.createWorkingDirectory(id);

    try {
      // Write input file to working directory
      const inputPath = path.join(workDir, safeFilename);
      const outputPath = path.join(workDir, this.getOutputFilename(safeFilename));

      await fs.promises.writeFile(inputPath, inputBuffer);

      // Build LibreOffice command arguments for headless PDF conversion
      const args = this.buildConversionArgs(inputPath, workDir, safeFilename);

      // Execute LibreOffice with timeout
      const result = await this.executeProcess(args, workDir, id);

      // Verify output exists
      const expectedOutput = this.getExpectedOutputPath(workDir, safeFilename);
      if (fs.existsSync(expectedOutput)) {
        result.outputPath = expectedOutput;
        result.success = true;
      } else {
        // Try alternative output naming
        const altOutput = path.join(workDir, this.getPdfBasename(safeFilename));
        if (fs.existsSync(altOutput)) {
          result.outputPath = altOutput;
          result.success = true;
        } else {
          result.success = false;
          result.stderr += '\nOutput PDF file not found after conversion';
        }
      }

      result.duration = Date.now() - startTime;
      return result;
    } catch (error) {
      return {
        success: false,
        exitCode: -1,
        stdout: '',
        stderr: error instanceof Error ? error.message : String(error),
        outputPath: '',
        duration: Date.now() - startTime,
      };
    } finally {
      // Cleanup: Remove working directory unless keeping for debugging
      if (!this.config.keepTempFiles) {
        await this.cleanupDirectory(workDir);
      }
    }
  }

  /**
   * Build the command-line arguments for LibreOffice headless conversion.
   */
  private buildConversionArgs(
    inputPath: string,
    workDir: string,
    _filename: string
  ): string[] {
    const args: string[] = [
      '--headless',
      '--norestore',
      '--outdir', workDir,
    ];

    // Use format-specific export filter for best compatibility
    // PPTX uses impress_pdf_Export, XLSX uses calc_pdf_Export, DOCX uses writer_pdf_Export
    // Just using 'pdf' lets LibreOffice auto-detect the correct filter
    args.push('--convert-to', 'pdf');

    // Add any extra arguments
    args.push(...this.config.extraArgs);

    // Add the input file last
    args.push(inputPath);

    return args;
  }

  /**
   * Execute the LibreOffice process with timeout and monitoring.
   */
  private executeProcess(
    args: string[],
    workDir: string,
    conversionId: string
  ): Promise<ExecutionResult> {
    return new Promise((resolve) => {
      const startTime = Date.now();
      let stdout = '';
      let stderr = '';
      let killed = false;

      const child = spawn(this.config.binaryPath, args, {
        cwd: workDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          HOME: this.config.profileDir || workDir,
          TMPDIR: workDir,
          USER: this.config.userProfileName,
        },
        // Security: Do not use shell to prevent command injection
        shell: false,
      });

      this.activeProcesses.set(conversionId, child);

      child.stdout?.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      child.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      const timeoutId = setTimeout(() => {
        killed = true;
        child.kill('SIGTERM');
        // Force kill after 5 seconds if still alive
        setTimeout(() => {
          if (!child.killed) {
            child.kill('SIGKILL');
          }
        }, 5000);
      }, this.config.conversionTimeout);

      child.on('close', (code) => {
        clearTimeout(timeoutId);
        this.activeProcesses.delete(conversionId);

        resolve({
          success: code === 0 && !killed,
          exitCode: code ?? -1,
          stdout,
          stderr,
          outputPath: '',
          duration: Date.now() - startTime,
        });
      });

      child.on('error', (error) => {
        clearTimeout(timeoutId);
        this.activeProcesses.delete(conversionId);

        resolve({
          success: false,
          exitCode: -1,
          stdout,
          stderr: stderr + '\n' + error.message,
          outputPath: '',
          duration: Date.now() - startTime,
        });
      });
    });
  }

  /**
   * Cancel an active conversion by its ID.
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
   * Cancel all active conversions.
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
   * Create an isolated temporary working directory for a conversion.
   */
  private createWorkingDirectory(conversionId: string): string {
    const dir = path.join(this.config.tempDir, conversionId);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  /**
   * Clean up a directory recursively.
   */
  private async cleanupDirectory(dirPath: string): Promise<void> {
    try {
      await fs.promises.rm(dirPath, { recursive: true, force: true });
    } catch {
      // Best effort cleanup
    }
  }

  /**
   * Sanitize a filename to prevent path traversal and dangerous characters.
   */
  private sanitizeFilename(filename: string): string {
    // Remove path components (prevent traversal)
    let sanitized = path.basename(filename);

    // Remove null bytes and other dangerous characters
    sanitized = sanitized.replace(/[\x00-\x1f\x7f]/g, '');

    // Replace spaces and special characters
    sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '_');

    // Ensure the filename has a reasonable length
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
   * Get the output PDF filename for a given input filename.
   */
  private getOutputFilename(inputFilename: string): string {
    const baseName = path.basename(inputFilename, path.extname(inputFilename));
    return `${baseName}.pdf`;
  }

  /**
   * Get the expected output PDF basename.
   */
  private getPdfBasename(inputFilename: string): string {
    return this.getOutputFilename(inputFilename);
  }

  /**
   * Get the expected output path.
   */
  private getExpectedOutputPath(workDir: string, inputFilename: string): string {
    return path.join(workDir, this.getOutputFilename(inputFilename));
  }

  /**
   * Get the number of currently active conversions.
   */
  getActiveCount(): number {
    return this.activeProcesses.size;
  }
}
