/**
 * Vite Plugin: LibreOffice Server Auto-Start
 *
 * Automatically starts the LibreOffice conversion server when the Vite dev server starts.
 * Ensures the server is available for the conversion pipeline.
 *
 * Features:
 * - Prevents duplicate server processes
 * - Waits for health endpoint to be ready
 * - Handles crashes and restarts
 * - Clean shutdown on Vite server close
 */

import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import http from 'http';

let serverProcess: ChildProcess | null = null;

const SERVER_PORT = 8181;
const HEALTH_CHECK_INTERVAL = 500; // ms
const HEALTH_CHECK_TIMEOUT = 30000; // ms
const SERVER_PATH = path.resolve(__dirname, 'src/lib/conversionPipeline/LibreOfficeServer.ts');

function checkServerHealth(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${SERVER_PORT}/api/health`, { timeout: 2000 }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const health = JSON.parse(data);
          resolve(health.status === 'healthy');
        } catch {
          resolve(false);
        }
      });
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

function waitForServerReady(): Promise<boolean> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const check = async () => {
      if (Date.now() - startTime > HEALTH_CHECK_TIMEOUT) {
        console.log('[PDFWorld] LibreOffice server health check timed out');
        resolve(false);
        return;
      }
      const healthy = await checkServerHealth();
      if (healthy) {
        console.log('[PDFWorld] LibreOffice server is ready and healthy');
        resolve(true);
      } else {
        setTimeout(check, HEALTH_CHECK_INTERVAL);
      }
    };
    check();
  });
}

export function libreOfficeServerPlugin() {
  return {
    name: 'libreoffice-server',
    async configureServer(server: any) {
      // Prevent duplicate server processes
      if (serverProcess) {
        console.log('[PDFWorld] LibreOffice server already running');
        return;
      }

      // Check if server is already running (from previous process)
      const alreadyRunning = await checkServerHealth();
      if (alreadyRunning) {
        console.log('[PDFWorld] LibreOffice server already running on port', SERVER_PORT);
        return;
      }

      console.log('[PDFWorld] Starting LibreOffice conversion server...');

      // Windows cannot spawn 'npx' directly (it is npx.cmd and spawn
      // without a shell fails with ENOENT), which previously meant the
      // helper server silently never started on Windows and every
      // conversion fell back to the low-fidelity browser engine.
      const isWindows = process.platform === 'win32';
      const npxCommand = isWindows ? 'npx.cmd' : 'npx';

      serverProcess = spawn(npxCommand, ['tsx', isWindows ? `"${SERVER_PATH}"` : SERVER_PATH], {
        stdio: 'pipe',
        // .cmd shims need a shell on Windows; quote the script path so
        // project folders containing spaces still work.
        shell: isWindows,
        env: {
          ...process.env,
          PORT: String(SERVER_PORT),
          PDFWORLD_PORT: String(SERVER_PORT),
        },
      });

      // Log server output
      serverProcess.stdout?.on('data', (data) => {
        const msg = data.toString().trim();
        if (msg) console.log(`[PDFWorld] ${msg}`);
      });

      serverProcess.stderr?.on('data', (data) => {
        const msg = data.toString().trim();
        if (msg && !msg.includes('ExperimentalWarning')) {
          console.error(`[PDFWorld] Server error: ${msg}`);
        }
      });

      serverProcess.on('error', (err) => {
        console.error('[PDFWorld] LibreOffice server failed to start:', err.message);
        serverProcess = null;
      });

      serverProcess.on('exit', (code, signal) => {
        if (signal !== 'SIGTERM') {
          console.log(`[PDFWorld] LibreOffice server exited (code=${code}, signal=${signal})`);
        }
        serverProcess = null;
      });

      // Wait for server to be ready
      const ready = await waitForServerReady();
      if (!ready) {
        console.error('[PDFWorld] WARNING: LibreOffice server did not become ready');
      }

      // Clean up on Vite server close
      server.httpServer?.on('close', () => {
        if (serverProcess) {
          console.log('[PDFWorld] Shutting down LibreOffice server...');
          serverProcess.kill('SIGTERM');
          serverProcess = null;
        }
      });

      // Handle process termination
      process.on('SIGTERM', () => {
        if (serverProcess) {
          serverProcess.kill('SIGTERM');
          serverProcess = null;
        }
      });

      process.on('SIGINT', () => {
        if (serverProcess) {
          serverProcess.kill('SIGTERM');
          serverProcess = null;
        }
      });
    },
  };
}
