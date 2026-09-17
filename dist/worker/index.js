/**
 * PDFWorld Worker Entry Point
 *
 * Production worker that:
 * - Receives conversion jobs from Redis queue
 * - Processes conversions via LibreOffice
 * - Returns results to Redis
 */
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { randomUUID } from 'crypto';
const execFileAsync = promisify(execFile);
// ── Configuration ──────────────────────────────────────────────────────────
const config = {
    workerId: process.env.WORKER_ID || `worker-${randomUUID().slice(0, 8)}`,
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    libreOfficePath: process.env.LIBREOFFICE_PATH || detectLibreOfficePath(),
    tempDir: process.env.TEMP_DIR || path.join(os.tmpdir(), 'pdfworld-worker'),
    conversionTimeout: parseInt(process.env.CONVERSION_TIMEOUT || '120000', 10),
    maxConcurrent: parseInt(process.env.WORKER_CONCURRENCY || '4', 10),
    pollInterval: parseInt(process.env.POLL_INTERVAL || '1000', 10),
};
function detectLibreOfficePath() {
    switch (process.platform) {
        case 'darwin':
            return '/Applications/LibreOffice.app/Contents/MacOS/soffice';
        case 'win32':
            return 'C:\\Program Files\\LibreOffice\\program\\soffice.exe';
        default:
            return '/usr/bin/libreoffice';
    }
}
// ── Logging ────────────────────────────────────────────────────────────────
function log(level, stage, message, data) {
    const timestamp = new Date().toISOString();
    const logEntry = {
        timestamp,
        level,
        stage,
        workerId: config.workerId,
        message,
        ...data,
    };
    console.log(JSON.stringify(logEntry));
}
// ── Worker State ───────────────────────────────────────────────────────────
let activeJobs = 0;
let isShuttingDown = false;
const activeProcesses = new Map();
/**
 * Create isolated working directory for conversion
 */
function createWorkDir(conversionId) {
    const workDir = path.join(config.tempDir, conversionId);
    fs.mkdirSync(workDir, { recursive: true });
    return workDir;
}
/**
 * Clean up working directory
 */
function cleanupWorkDir(workDir) {
    try {
        if (fs.existsSync(workDir)) {
            fs.rmSync(workDir, { recursive: true, force: true });
        }
    }
    catch {
        // Best effort cleanup
    }
}
/**
 * Convert document using LibreOffice
 */
async function convertDocument(inputBuffer, inputFilename, conversionId) {
    const startTime = Date.now();
    const workDir = createWorkDir(conversionId);
    // Sanitize filename
    const safeFilename = path.basename(inputFilename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const inputPath = path.join(workDir, safeFilename);
    const outputPath = path.join(workDir, `${path.basename(safeFilename, path.extname(safeFilename))}.pdf`);
    const job = {
        id: conversionId,
        inputPath,
        outputPath,
        workDir,
    };
    activeProcesses.set(conversionId, job);
    try {
        // Write input file
        fs.writeFileSync(inputPath, inputBuffer);
        log('INFO', 'WORKER', 'Starting conversion', {
            conversionId,
            inputFilename: safeFilename,
            inputSize: inputBuffer.length,
        });
        // Execute LibreOffice
        const args = [
            '--headless',
            '--norestore',
            '--convert-to', 'pdf',
            '--outdir', workDir,
            inputPath,
        ];
        const { stdout, stderr } = await new Promise((resolve, reject) => {
            const child = spawn(config.libreOfficePath, args, {
                cwd: workDir,
                stdio: ['ignore', 'pipe', 'pipe'],
                env: {
                    ...process.env,
                    HOME: workDir,
                    TMPDIR: workDir,
                },
                shell: false,
            });
            job.process = child;
            let stdout = '';
            let stderr = '';
            child.stdout?.on('data', (data) => {
                stdout += data.toString();
            });
            child.stderr?.on('data', (data) => {
                stderr += data.toString();
            });
            // Set timeout
            job.timeout = setTimeout(() => {
                child.kill('SIGTERM');
                setTimeout(() => {
                    if (!child.killed) {
                        child.kill('SIGKILL');
                    }
                }, 5000);
                reject(new Error('Conversion timed out'));
            }, config.conversionTimeout);
            child.on('close', (code) => {
                clearTimeout(job.timeout);
                if (code === 0) {
                    resolve({ stdout, stderr });
                }
                else {
                    reject(new Error(`LibreOffice exited with code ${code}: ${stderr}`));
                }
            });
            child.on('error', (error) => {
                clearTimeout(job.timeout);
                reject(error);
            });
        });
        // Check if output exists
        if (!fs.existsSync(outputPath)) {
            // Try to find any PDF in workDir
            const pdfFiles = fs.readdirSync(workDir).filter(f => f.endsWith('.pdf'));
            if (pdfFiles.length === 0) {
                throw new Error('LibreOffice did not generate a PDF output file');
            }
        }
        // Find the output PDF
        const pdfFiles = fs.readdirSync(workDir).filter(f => f.endsWith('.pdf'));
        const actualOutputPath = pdfFiles.length > 0
            ? path.join(workDir, pdfFiles[0])
            : outputPath;
        // Read output
        const outputBuffer = fs.readFileSync(actualOutputPath);
        const duration = Date.now() - startTime;
        log('INFO', 'WORKER', 'Conversion completed', {
            conversionId,
            outputSize: outputBuffer.length,
            duration,
        });
        return { success: true, outputBuffer };
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        log('ERROR', 'WORKER', 'Conversion failed', {
            conversionId,
            error: errorMessage,
            duration: Date.now() - startTime,
        });
        return { success: false, error: errorMessage };
    }
    finally {
        // Cleanup
        activeProcesses.delete(conversionId);
        cleanupWorkDir(workDir);
    }
}
// ── Queue Polling (Placeholder) ────────────────────────────────────────────
/**
 * In production, this would use Redis BRPOP to wait for jobs.
 * For now, this is a placeholder that would be replaced with Redis integration.
 */
async function pollForJobs() {
    if (isShuttingDown)
        return;
    // TODO: Replace with Redis BRPOP
    // const job = await redis.brpop('pdfworld:queue', 0);
    // For now, just wait
    await new Promise(resolve => setTimeout(resolve, config.pollInterval));
}
// ── Graceful Shutdown ──────────────────────────────────────────────────────
function gracefulShutdown(signal) {
    if (isShuttingDown)
        return;
    isShuttingDown = true;
    log('INFO', 'WORKER', `Received ${signal}, shutting down gracefully`);
    // Cancel all active conversions
    for (const [id, job] of activeProcesses) {
        if (job.process && !job.process.killed) {
            job.process.kill('SIGTERM');
        }
        if (job.timeout) {
            clearTimeout(job.timeout);
        }
    }
    // Wait for active jobs to complete (with timeout)
    const maxWait = 30000;
    const startWait = Date.now();
    const checkDone = () => {
        if (activeJobs === 0 || Date.now() - startWait > maxWait) {
            log('INFO', 'WORKER', 'Worker shut down');
            process.exit(0);
        }
        setTimeout(checkDone, 100);
    };
    checkDone();
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// ── Start Worker ───────────────────────────────────────────────────────────
async function startWorker() {
    log('INFO', 'WORKER', 'PDFWorld Worker started', {
        workerId: config.workerId,
        libreOfficePath: config.libreOfficePath,
        tempDir: config.tempDir,
        maxConcurrent: config.maxConcurrent,
    });
    // Ensure temp directory exists
    fs.mkdirSync(config.tempDir, { recursive: true });
    // Check LibreOffice availability
    try {
        const { stdout } = await execFileAsync(config.libreOfficePath, ['--version']);
        log('INFO', 'WORKER', 'LibreOffice available', { version: stdout.trim() });
    }
    catch {
        log('ERROR', 'WORKER', 'LibreOffice not available', { path: config.libreOfficePath });
        process.exit(1);
    }
    // Start polling for jobs
    while (!isShuttingDown) {
        await pollForJobs();
    }
}
startWorker().catch((error) => {
    log('ERROR', 'WORKER', 'Worker failed to start', { error: error.message });
    process.exit(1);
});
