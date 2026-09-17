/**
 * PDFWorld API Server Entry Point
 *
 * Production server that handles:
 * - File upload and conversion requests
 * - Health checks
 * - Job management
 */
import * as http from 'http';
import * as path from 'path';
import * as os from 'os';
import { randomBytes } from 'crypto';
// ── Configuration ──────────────────────────────────────────────────────────
const config = {
    port: parseInt(process.env.PORT || '3000', 10),
    tempDir: process.env.TEMP_DIR || path.join(os.tmpdir(), 'pdfworld'),
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '209715200', 10), // 200MB
    libreOfficeUrl: process.env.LIBREOFFICE_URL || 'http://localhost:8000',
    conversionTimeout: parseInt(process.env.MAX_CONVERSION_TIMEOUT || '300000', 10),
};
// ── Logging ────────────────────────────────────────────────────────────────
function log(level, stage, message, data) {
    const timestamp = new Date().toISOString();
    const logEntry = {
        timestamp,
        level,
        stage,
        message,
        ...data,
    };
    console.log(JSON.stringify(logEntry));
}
// ── Health Check ───────────────────────────────────────────────────────────
async function checkHealth() {
    const services = {};
    // Check LibreOffice service
    try {
        const response = await fetch(`${config.libreOfficeUrl}/api/v1/health`);
        services.libreoffice = response.ok ? 'healthy' : 'unhealthy';
    }
    catch {
        services.libreoffice = 'unreachable';
    }
    const status = Object.values(services).every(s => s === 'healthy') ? 'healthy' : 'degraded';
    return { status, services };
}
// ── Request Handlers ───────────────────────────────────────────────────────
async function handleHealth(_req, res) {
    const health = await checkHealth();
    res.writeHead(health.status === 'healthy' ? 200 : 503, {
        'Content-Type': 'application/json',
    });
    res.end(JSON.stringify(health));
}
async function handleConversion(req, res) {
    try {
        const body = await readBody(req);
        const data = JSON.parse(body);
        if (!data.file || !data.fileName || !data.mimeType) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Missing required fields: file, fileName, mimeType' }));
            return;
        }
        const conversionId = randomBytes(16).toString('hex');
        log('INFO', 'PIPELINE', 'Conversion request received', {
            conversionId,
            fileName: data.fileName,
            mimeType: data.mimeType,
        });
        // Forward to LibreOffice service
        const response = await fetch(`${config.libreOfficeUrl}/api/v1/convert`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                file: data.file,
                fileName: data.fileName,
                mimeType: data.mimeType,
                conversionId,
            }),
        });
        const result = await response.json();
        if (response.ok) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
        }
        else {
            res.writeHead(response.status, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
        }
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        log('ERROR', 'PIPELINE', 'Conversion failed', { error: errorMessage });
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: errorMessage }));
    }
}
function readBody(req, maxSize = 10 * 1024 * 1024) {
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
// ── Server ─────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
    // CORS headers - require explicit origin configuration
    const allowedOrigins = process.env.CORS_ORIGINS;
    if (!allowedOrigins) {
        log('WARN', 'SERVER', 'CORS_ORIGINS not set - denying all cross-origin requests');
        res.setHeader('Access-Control-Allow-Origin', 'null');
    }
    else {
        const origin = req.headers.origin;
        if (origin && allowedOrigins.split(',').includes(origin)) {
            res.setHeader('Access-Control-Allow-Origin', origin);
        }
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }
    const url = new URL(req.url || '/', `http://localhost:${config.port}`);
    if (url.pathname === '/api/health' && req.method === 'GET') {
        await handleHealth(req, res);
        return;
    }
    if (url.pathname === '/api/convert' && req.method === 'POST') {
        await handleConversion(req, res);
        return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
});
// ── Graceful Shutdown ──────────────────────────────────────────────────────
let isShuttingDown = false;
function gracefulShutdown(signal) {
    if (isShuttingDown)
        return;
    isShuttingDown = true;
    log('INFO', 'SERVER', `Received ${signal}, shutting down gracefully`);
    server.close(() => {
        log('INFO', 'SERVER', 'Server closed');
        process.exit(0);
    });
    // Force shutdown after 30 seconds
    setTimeout(() => {
        log('ERROR', 'SERVER', 'Forced shutdown after timeout');
        process.exit(1);
    }, 30000);
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// ── Start Server ───────────────────────────────────────────────────────────
server.listen(config.port, () => {
    log('INFO', 'SERVER', `PDFWorld API Server started on port ${config.port}`);
});
