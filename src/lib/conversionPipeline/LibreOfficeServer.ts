/**
 * LibreOffice Conversion Server
 *
 * Node.js server that runs LibreOffice headlessly for Office-to-PDF conversion.
 * Serves as the backend for the PDFWorld conversion pipeline.
 */

import { spawn, execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { randomBytes } from 'crypto';

const execFileAsync = promisify(execFile);

// ── Configuration ──────────────────────────────────────────────────────────

export interface LibreOfficeServerConfig {
  port: number;
  binaryPath: string;
  tempDir: string;
  conversionTimeout: number;
  maxConcurrent: number;
  keepTempFiles: boolean;
}

const DEFAULT_CONFIG: LibreOfficeServerConfig = {
  port: parseInt(process.env.PDFWORLD_PORT || '8181', 10),
  binaryPath: process.env.PDFWORLD_LIBREOFFICE_PATH || detectLibreOfficePath(),
  tempDir: process.env.PDFWORLD_TEMP_DIR || path.join(os.tmpdir(), 'pdfworld-lo'),
  conversionTimeout: parseInt(process.env.PDFWORLD_CONVERSION_TIMEOUT || '120000', 10),
  maxConcurrent: parseInt(process.env.PDFWORLD_MAX_CONCURRENT || '3', 10),
  keepTempFiles: process.env.PDFWORLD_KEEP_TEMP_FILES === 'true',
};

function detectLibreOfficePath(): string {
  switch (process.platform) {
    case 'darwin':
      return '/Applications/LibreOffice.app/Contents/MacOS/soffice';
    case 'win32':
      // soffice.com is the console launcher: it prints --version output
      // and waits for headless conversions. soffice.exe (GUI subsystem)
      // returns no stdout, so availability checks fail against it.
      return 'C:\\Program Files\\LibreOffice\\program\\soffice.com';
    default:
      return '/usr/bin/libreoffice';
  }
}

// ── Logging ────────────────────────────────────────────────────────────────

function log(stage: string, message: string, data?: Record<string, unknown>) {
  const timestamp = new Date().toISOString();
  const prefix = `[PDFWorld] [${timestamp}]`;
  const dataStr = data ? ` ${JSON.stringify(data)}` : '';
  console.log(`${prefix} [${stage}] ${message}${dataStr}`);
}

// ── Conversion Types ───────────────────────────────────────────────────────

export interface ConversionRequest {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  conversionId: string;
}

export interface ConversionResult {
  success: boolean;
  pdfBuffer?: Buffer;
  pageCount: number;
  blankPages: number[];
  qualityScore: number;
  duration: number;
  errors: string[];
  warnings: string[];
  validationStatus: 'passed' | 'failed' | 'warning';
}

// ── LibreOffice Executor ───────────────────────────────────────────────────

export class LibreOfficeExecutor {
  private config: LibreOfficeServerConfig;
  private activeCount = 0;
  private cachedVersion: { available: boolean; version: string; path: string } | null = null;
  private conversionHistory: Array<{
    conversionId: string;
    fileName: string;
    startTime: Date;
    endTime: Date;
    duration: number;
    success: boolean;
    pageCount: number;
    qualityScore: number;
    validationStatus: string;
  }> = [];

  constructor(config: Partial<LibreOfficeServerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.ensureTempDir();
    this.cleanStaleWorkspaces();
  }

  private ensureTempDir() {
    if (!fs.existsSync(this.config.tempDir)) {
      fs.mkdirSync(this.config.tempDir, { recursive: true });
    }
  }

  /**
   * Remove stale workspaces left over from crashed/timed-out conversions.
   * Only removes directories matching conv-{hex} pattern that are older than 1 hour.
   */
  private cleanStaleWorkspaces() {
    try {
      const entries = fs.readdirSync(this.config.tempDir);
      const now = Date.now();
      const STALE_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

      for (const entry of entries) {
        // Only clean conv-{hex} directories (our workspace pattern)
        if (!entry.startsWith('conv-')) continue;

        const dirPath = path.join(this.config.tempDir, entry);
        try {
          const stat = fs.statSync(dirPath);
          if (stat.isDirectory() && (now - stat.mtimeMs) > STALE_THRESHOLD_MS) {
            fs.rmSync(dirPath, { recursive: true, force: true });
            log('CLEANUP', `Removed stale workspace: ${entry}`);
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
   * Check if LibreOffice is available.
   * Result is cached after first successful check to avoid re-running --version on every health check.
   */
  async checkAvailability(): Promise<{ available: boolean; version: string; path: string }> {
    if (this.cachedVersion) {
      return this.cachedVersion;
    }

    try {
      const { stdout } = await execFileAsync(this.config.binaryPath, ['--version']);
      const version = stdout.trim();
      log('INIT', `LibreOffice available: ${version}`, { path: this.config.binaryPath });
      this.cachedVersion = { available: true, version, path: this.config.binaryPath };
      return this.cachedVersion;
    } catch (error) {
      log('INIT', 'LibreOffice not available', { path: this.config.binaryPath });
      // Do not cache failures: LibreOffice may be installed or finish
      // first-run setup after the helper starts; re-check next time.
      return { available: false, version: '', path: this.config.binaryPath };
    }
  }

  /**
   * Invalidate the cached LibreOffice version (e.g., after reinstall or update).
   */
  invalidateVersionCache() {
    this.cachedVersion = null;
  }

  /**
   * Convert an Office document to PDF using LibreOffice headless
   */
  async convertToPdf(request: ConversionRequest): Promise<ConversionResult> {
    const startTime = Date.now();
    this.activeCount++;

    const conversionId = request.conversionId;
    const inputFileName = request.fileName;

    log('INPUT', `${inputFileName}`, {
      conversionId,
      size: request.fileBuffer.length,
      mimeType: request.mimeType,
    });

    // Create isolated temp directory for this conversion
    const workDir = path.join(this.config.tempDir, `conv-${conversionId}`);
    fs.mkdirSync(workDir, { recursive: true });

    // Determine file extension
    const ext = this.getFileExtension(request.fileName, request.mimeType);
    const inputPath = path.join(workDir, `input${ext}`);
    const expectedOutputPath = path.join(workDir, 'input.pdf');

    try {
      // Write input file
      fs.writeFileSync(inputPath, request.fileBuffer);
      log('WORKER', 'started', { conversionId, inputPath });

      // Execute LibreOffice headless
      const args = [
        '--headless',
        '--norestore',
        '--nofirststartwizard',
        '--convert-to', 'pdf',
        '--outdir', workDir,
        inputPath,
      ];

      log('WORKER', `Executing: ${this.config.binaryPath} ${args.join(' ')}`, { conversionId });

      const { stdout, stderr } = await execFileAsync(
        this.config.binaryPath,
        args,
        {
          timeout: this.config.conversionTimeout,
          maxBuffer: 50 * 1024 * 1024,
        }
      );

      log('WORKER', 'completed', { conversionId, stdout: stdout.trim() });

      if (stderr && stderr.trim()) {
        log('WORKER', `stderr: ${stderr.trim()}`, { conversionId });
      }

      // Check output file exists
      if (!fs.existsSync(expectedOutputPath)) {
        // LibreOffice may use a different output name
        const pdfFiles = fs.readdirSync(workDir).filter(f => f.endsWith('.pdf'));
        if (pdfFiles.length === 0) {
          throw new Error('LibreOffice did not generate a PDF output file');
        }
      }

      // Find the output PDF
      const pdfFiles = fs.readdirSync(workDir).filter(f => f.endsWith('.pdf'));
      const outputPath = pdfFiles.length > 0
        ? path.join(workDir, pdfFiles[0])
        : expectedOutputPath;

      // Read the PDF
      const pdfBuffer = fs.readFileSync(outputPath);
      const duration = Date.now() - startTime;

      log('OUTPUT', `PDF generated`, {
        conversionId,
        size: pdfBuffer.length,
        duration,
      });

      // Validate the PDF
      const validation = this.validatePdf(pdfBuffer);

      log('QUALITY VALIDATOR', validation.valid ? 'PASS' : 'FAIL', {
        conversionId,
        pageCount: validation.pageCount,
        blankPages: validation.blankPages.length,
        qualityScore: validation.qualityScore,
      });

      log('BLANK PAGES', `${validation.blankPages.length}`, {
        conversionId,
        pages: validation.blankPages,
      });

      // Store conversion history
      this.conversionHistory.push({
        conversionId,
        fileName: inputFileName,
        startTime: new Date(startTime),
        endTime: new Date(),
        duration,
        success: validation.valid,
        pageCount: validation.pageCount,
        qualityScore: validation.qualityScore,
        validationStatus: validation.valid ? 'passed' : 'failed',
      });

      // Cleanup
      if (!this.config.keepTempFiles) {
        this.cleanupDir(workDir);
      }

      this.activeCount--;

      // If validation fails, return error without PDF buffer
      if (!validation.valid) {
        return {
          success: false,
          pageCount: validation.pageCount,
          blankPages: validation.blankPages,
          qualityScore: validation.qualityScore,
          duration,
          errors: ['PDF validation failed', ...validation.warnings],
          warnings: validation.warnings,
          validationStatus: 'failed',
        };
      }

      return {
        success: true,
        pdfBuffer,
        pageCount: validation.pageCount,
        blankPages: validation.blankPages,
        qualityScore: validation.qualityScore,
        duration,
        errors: [],
        warnings: validation.warnings,
        validationStatus: 'passed',
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);

      log('WORKER', `failed: ${errorMessage}`, { conversionId, duration });

      this.conversionHistory.push({
        conversionId,
        fileName: inputFileName,
        startTime: new Date(startTime),
        endTime: new Date(),
        duration,
        success: false,
        pageCount: 0,
        qualityScore: 0,
        validationStatus: 'failed',
      });

      if (!this.config.keepTempFiles) {
        this.cleanupDir(workDir);
      }

      this.activeCount--;

      return {
        success: false,
        pageCount: 0,
        blankPages: [],
        qualityScore: 0,
        duration,
        errors: [errorMessage],
        warnings: [],
        validationStatus: 'failed',
      };
    }
  }

  /**
   * Validate a generated PDF
   */
  private validatePdf(pdfBuffer: Buffer): {
    valid: boolean;
    pageCount: number;
    blankPages: number[];
    qualityScore: number;
    warnings: string[];
  } {
    const result = {
      valid: true,
      pageCount: 0,
      blankPages: [] as number[],
      qualityScore: 100,
      warnings: [] as string[],
    };

    // Check PDF magic bytes
    if (pdfBuffer.length < 4 || pdfBuffer.toString('ascii', 0, 4) !== '%PDF') {
      result.valid = false;
      result.qualityScore = 0;
      result.warnings.push('Output is not a valid PDF file');
      return result;
    }

    // Parse page count from PDF
    const pdfContent = pdfBuffer.toString('latin1');
    const pageMatches = pdfContent.match(/\/Type\s*\/Page[^s]/g);
    result.pageCount = pageMatches ? pageMatches.length : 0;

    // Check for zero pages
    if (result.pageCount === 0) {
      result.valid = false;
      result.qualityScore = 0;
      result.warnings.push('PDF has zero pages');
      return result;
    }

    // Check for blank pages (pages with very little content)
    const pageContents = pdfContent.split('/Type /Page');
    for (let i = 1; i < pageContents.length; i++) {
      const pageContent = pageContents[i];
      // Simple heuristic: if a page has very few stream objects, it might be blank
      const streamCount = (pageContent.match(/stream/g) || []).length;
      const textCount = (pageContent.match(/BT[\s\S]*?ET/g) || []).length;

      if (streamCount < 2 && textCount === 0) {
        result.blankPages.push(i);
        result.warnings.push(`Page ${i} may be blank (low content)`);
      }
    }

    // Calculate quality score
    if (result.blankPages.length > 0) {
      const blankRatio = result.blankPages.length / result.pageCount;
      result.qualityScore = Math.max(0, Math.round(100 - (blankRatio * 100)));
      if (blankRatio > 0.5) {
        result.valid = false;
        result.warnings.push('More than 50% of pages are blank');
      }
    }

    return result;
  }

  /**
   * Get file extension from filename or MIME type
   */
  private getFileExtension(fileName: string, mimeType: string): string {
    const ext = path.extname(fileName).toLowerCase();
    if (ext) return ext;

    const mimeMap: Record<string, string> = {
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
      'application/msword': '.doc',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
      'application/vnd.ms-powerpoint': '.ppt',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
      'application/vnd.ms-excel': '.xls',
      'application/pdf': '.pdf',
    };

    return mimeMap[mimeType] || '.bin';
  }

  /**
   * Cleanup a directory
   */
  private cleanupDir(dir: string) {
    try {
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  /**
   * Get conversion history
   */
  getConversionHistory() {
    return [...this.conversionHistory];
  }

  /**
   * Get active conversion count
   */
  getActiveCount() {
    return this.activeCount;
  }
}

// ── Express-like HTTP Server ───────────────────────────────────────────────

import * as http from 'http';

export class LibreOfficeConversionServer {
  private server: http.Server;
  private executor: LibreOfficeExecutor;
  private config: LibreOfficeServerConfig;

  constructor(config: Partial<LibreOfficeServerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.executor = new LibreOfficeExecutor(this.config);
    this.server = http.createServer(this.handleRequest.bind(this));
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://localhost:${this.config.port}`);

    // Health check
    if (url.pathname === '/api/health' && req.method === 'GET') {
      const availability = await this.executor.checkAvailability();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: availability.available ? 'healthy' : 'unhealthy',
        officeEngine: availability.available ? 'available' : 'unavailable',
        libreOfficeVersion: availability.version || 'not found',
        libreOfficePath: availability.path,
        activeConversions: this.executor.getActiveCount(),
        totalConversions: this.executor.getConversionHistory().length,
        uptime: process.uptime(),
      }));
      return;
    }

    // Conversion endpoint
    if (url.pathname === '/api/convert' && req.method === 'POST') {
      try {
        const body = await this.readBody(req);
        const data = JSON.parse(body);

        if (!data.file || !data.fileName || !data.mimeType) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Missing required fields: file, fileName, mimeType' }));
          return;
        }

        const conversionId = randomBytes(16).toString('hex');
        log('PIPELINE', `Conversion request received`, {
          conversionId,
          fileName: data.fileName,
          mimeType: data.mimeType,
        });

        const fileBuffer = Buffer.from(data.file, 'base64');
        const result = await this.executor.convertToPdf({
          fileBuffer,
          fileName: data.fileName,
          mimeType: data.mimeType,
          conversionId,
        });

        log('FINAL RESULT', result.success ? 'SUCCESS' : 'FAILURE', {
          conversionId,
          pageCount: result.pageCount,
          qualityScore: result.qualityScore,
          duration: result.duration,
        });

        if (result.success && result.pdfBuffer) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            pdf: result.pdfBuffer.toString('base64'),
            pageCount: result.pageCount,
            blankPages: result.blankPages,
            qualityScore: result.qualityScore,
            validationStatus: result.validationStatus,
            duration: result.duration,
            warnings: result.warnings,
            errors: result.errors,
          }));
        } else {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            errors: result.errors,
            warnings: result.warnings,
            duration: result.duration,
          }));
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        log('PIPELINE', `Conversion failed: ${errorMessage}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: errorMessage }));
      }
      return;
    }

    // History endpoint
    if (url.pathname === '/api/history' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ history: this.executor.getConversionHistory() }));
      return;
    }

    // 404
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  }

  private readBody(req: http.IncomingMessage, maxSize = 10 * 1024 * 1024): Promise<string> {
    return new Promise((resolve, reject) => {
      let body = '';
      let totalSize = 0;
      req.on('data', chunk => {
        totalSize += chunk.length;
        if (totalSize > maxSize) {
          req.destroy();
          reject(new Error(`Request body too large: ${totalSize} bytes (max: ${maxSize})`));
          return;
        }
        body += chunk;
      });
      req.on('end', () => resolve(body));
      req.on('error', reject);
    });
  }

  start(): Promise<void> {
    return new Promise((resolve) => {
      this.server.listen(this.config.port, () => {
        log('SERVER', `LibreOffice Conversion Server started on port ${this.config.port}`);
        this.executor.checkAvailability().then((avail) => {
          if (avail.available) {
            log('SERVER', `LibreOffice ready: ${avail.version}`);
          } else {
            log('SERVER', 'WARNING: LibreOffice not found - conversions will fail');
          }
          resolve();
        });
      });
    });
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      this.server.close(() => resolve());
    });
  }

  getExecutor(): LibreOfficeExecutor {
    return this.executor;
  }
}

// ── Start server if run directly ──────────────────────────────────────────

// Check if this module is the main entry point (ESM compatible)
const isMainModule = import.meta.url === `file://${process.argv[1]}`;
if (isMainModule || process.argv[1]?.includes('LibreOfficeServer')) {
  const server = new LibreOfficeConversionServer();
  server.start().then(() => {
    log('SERVER', 'Ready to accept conversion requests');
  });
}
