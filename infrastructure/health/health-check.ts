// ============================================================
// PDFWorld Health Check Endpoints
// ============================================================

import { Request, Response } from 'express';
import { Redis } from 'ioredis';

export interface HealthCheckResult {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: string;
  uptime: number;
  version: string;
  checks: {
    database: ComponentHealth;
    redis: ComponentHealth;
    libreoffice: ComponentHealth;
    storage: ComponentHealth;
    memory: ComponentHealth;
    cpu: ComponentHealth;
  };
}

export interface ComponentHealth {
  status: 'up' | 'down' | 'degraded';
  latencyMs?: number;
  message?: string;
  lastChecked: string;
}

export class HealthChecker {
  private redis: Redis;
  private startTime: number;
  private version: string;

  constructor(redis: Redis, version: string = '1.0.0') {
    this.redis = redis;
    this.startTime = Date.now();
    this.version = version;
  }

  async checkDatabase(): Promise<ComponentHealth> {
    const start = Date.now();
    try {
      const client = new (await import('pg')).Pool({
        connectionString: process.env.DATABASE_URL
      });
      await client.query('SELECT 1');
      await client.end();
      return {
        status: 'up',
        latencyMs: Date.now() - start,
        lastChecked: new Date().toISOString()
      };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkRedis(): Promise<ComponentHealth> {
    const start = Date.now();
    try {
      await this.redis.ping();
      return {
        status: 'up',
        latencyMs: Date.now() - start,
        lastChecked: new Date().toISOString()
      };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkLibreOffice(): Promise<ComponentHealth> {
    const start = Date.now();
    try {
      const libreofficeUrl = process.env.LIBREOFFICE_URL || 'http://localhost:8000';
      const response = await fetch(`${libreofficeUrl}/api/v1/health`, {
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) {
        throw new Error(`LibreOffice returned ${response.status}`);
      }
      return {
        status: 'up',
        latencyMs: Date.now() - start,
        lastChecked: new Date().toISOString()
      };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkStorage(): Promise<ComponentHealth> {
    const start = Date.now();
    try {
      const endpoint = process.env.STORAGE_ENDPOINT;
      if (!endpoint) {
        return {
          status: 'degraded',
          message: 'Storage not configured',
          lastChecked: new Date().toISOString()
        };
      }
      return {
        status: 'up',
        latencyMs: Date.now() - start,
        lastChecked: new Date().toISOString()
      };
    } catch (error) {
      return {
        status: 'down',
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : 'Unknown error',
        lastChecked: new Date().toISOString()
      };
    }
  }

  checkMemory(): ComponentHealth {
    const memUsage = process.memoryUsage();
    const totalMB = memUsage.heapTotal / 1024 / 1024;
    const usedMB = memUsage.heapUsed / 1024 / 1024;
    const percentage = (usedMB / totalMB) * 100;

    let status: 'up' | 'down' | 'degraded' = 'up';
    if (percentage > 90) {
      status = 'down';
    } else if (percentage > 70) {
      status = 'degraded';
    }

    return {
      status,
      message: `Heap: ${usedMB.toFixed(1)}MB / ${totalMB.toFixed(1)}MB (${percentage.toFixed(1)}%)`,
      lastChecked: new Date().toISOString()
    };
  }

  checkCPU(): ComponentHealth {
    const cpus = require('os').cpus();
    const loadAvg = require('os').loadavg();
    const cpuCount = cpus.length;
    const loadPercentage = (loadAvg[0] / cpuCount) * 100;

    let status: 'up' | 'down' | 'degraded' = 'up';
    if (loadPercentage > 90) {
      status = 'down';
    } else if (loadPercentage > 70) {
      status = 'degraded';
    }

    return {
      status,
      message: `Load: ${loadAvg[0].toFixed(2)} / ${cpuCount} cores (${loadPercentage.toFixed(1)}%)`,
      lastChecked: new Date().toISOString()
    };
  }

  async getFullHealthCheck(): Promise<HealthCheckResult> {
    const [database, redis, libreoffice, storage, memory, cpu] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkLibreOffice(),
      this.checkStorage(),
      Promise.resolve(this.checkMemory()),
      Promise.resolve(this.checkCPU())
    ]);

    const checks = { database, redis, libreoffice, storage, memory, cpu };
    
    let overallStatus: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';
    for (const check of Object.values(checks)) {
      if (check.status === 'down') {
        overallStatus = 'unhealthy';
        break;
      }
      if (check.status === 'degraded') {
        overallStatus = 'degraded';
      }
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: (Date.now() - this.startTime) / 1000,
      version: this.version,
      checks
    };
  }

  async getReadinessCheck(): Promise<{ ready: boolean; details: string }> {
    const health = await this.getFullHealthCheck();
    return {
      ready: health.status !== 'unhealthy',
      details: health.status
    };
  }

  async getLivenessCheck(): Promise<{ alive: boolean; uptime: number }> {
    return {
      alive: true,
      uptime: (Date.now() - this.startTime) / 1000
    };
  }
}

export function createHealthEndpoints(healthChecker: HealthChecker) {
  return {
    health: async (req: Request, res: Response) => {
      try {
        const result = await healthChecker.getFullHealthCheck();
        const statusCode = result.status === 'healthy' ? 200 : 
                          result.status === 'degraded' ? 200 : 503;
        res.status(statusCode).json(result);
      } catch (error) {
        res.status(503).json({
          status: 'unhealthy',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    },

    ready: async (req: Request, res: Response) => {
      try {
        const result = await healthChecker.getReadinessCheck();
        res.status(result.ready ? 200 : 503).json(result);
      } catch (error) {
        res.status(503).json({ ready: false, details: 'error' });
      }
    },

    live: async (req: Request, res: Response) => {
      try {
        const result = await healthChecker.getLivenessCheck();
        res.status(200).json(result);
      } catch (error) {
        res.status(503).json({ alive: false, uptime: 0 });
      }
    }
  };
}

export default HealthChecker;
