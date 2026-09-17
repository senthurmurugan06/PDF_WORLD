/**
 * Heartbeat Service
 *
 * Manages worker heartbeats and detects missing heartbeats.
 */

import type {
  WorkerInfo,
  WorkerHeartbeat,
  WorkerPoolConfiguration,
} from './WorkerTypes';
import { WorkerRegistry } from './WorkerRegistry';

// ── Heartbeat Service ───────────────────────────────────────────

export class HeartbeatService {
  private registry: WorkerRegistry;
  private config: WorkerPoolConfiguration;
  private heartbeats: Map<string, WorkerHeartbeat> = new Map();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private onHeartbeatMissing?: (workerId: string) => void;

  constructor(registry: WorkerRegistry, config: WorkerPoolConfiguration) {
    this.registry = registry;
    this.config = config;
  }

  /**
   * Start heartbeat monitoring
   */
  startMonitoring(): void {
    if (this.heartbeatInterval) return;

    this.heartbeatInterval = setInterval(
      () => this.checkHeartbeats(),
      this.config.heartbeatIntervalMs,
    );
  }

  /**
   * Stop heartbeat monitoring
   */
  stopMonitoring(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Set callback for missing heartbeats
   */
  onMissingHeartbeat(callback: (workerId: string) => void): void {
    this.onHeartbeatMissing = callback;
  }

  /**
   * Process incoming heartbeat
   */
  async processHeartbeat(heartbeat: WorkerHeartbeat): Promise<void> {
    // Store heartbeat
    this.heartbeats.set(heartbeat.workerId, heartbeat);

    // Update worker's last heartbeat time
    await this.registry.updateHeartbeat(heartbeat.workerId);

    // Update worker metrics based on heartbeat
    await this.registry.update(heartbeat.workerId, {
      cpuUsage: heartbeat.cpuUsage,
      memoryUsage: heartbeat.memoryUsage,
      currentJobId: heartbeat.currentJobId,
    });
  }

  /**
   * Check for missing heartbeats
   */
  async checkHeartbeats(): Promise<void> {
    const workers = await this.registry.getWorkers();
    const now = Date.now();

    for (const worker of workers) {
      const lastHeartbeat = this.heartbeats.get(worker.workerId);
      const lastHeartbeatTime = lastHeartbeat?.timestamp.getTime() ?? worker.lastHeartbeat.getTime();
      const heartbeatAge = now - lastHeartbeatTime;

      if (heartbeatAge > this.config.heartbeatTimeoutMs) {
        // Heartbeat missing
        if (this.onHeartbeatMissing) {
          this.onHeartbeatMissing(worker.workerId);
        }
      }
    }
  }

  /**
   * Get last heartbeat for worker
   */
  getLastHeartbeat(workerId: string): WorkerHeartbeat | null {
    return this.heartbeats.get(workerId) ?? null;
  }

  /**
   * Get heartbeat age
   */
  getHeartbeatAge(workerId: string): number | null {
    const heartbeat = this.heartbeats.get(workerId);
    if (!heartbeat) return null;

    return Date.now() - heartbeat.timestamp.getTime();
  }

  /**
   * Check if heartbeat is fresh
   */
  isHeartbeatFresh(workerId: string): boolean {
    const age = this.getHeartbeatAge(workerId);
    if (age === null) return false;

    return age < this.config.heartbeatTimeoutMs;
  }

  /**
   * Get all heartbeats
   */
  getAllHeartbeats(): readonly WorkerHeartbeat[] {
    return Array.from(this.heartbeats.values());
  }

  /**
   * Get heartbeat statistics
   */
  getHeartbeatStatistics(): {
    totalHeartbeats: number;
    averageHeartbeatAge: number;
    staleHeartbeats: number;
    freshHeartbeats: number;
  } {
    const heartbeats = Array.from(this.heartbeats.values());
    const now = Date.now();

    let totalAge = 0;
    let staleHeartbeats = 0;
    let freshHeartbeats = 0;

    for (const heartbeat of heartbeats) {
      const age = now - heartbeat.timestamp.getTime();
      totalAge += age;

      if (age > this.config.heartbeatTimeoutMs) {
        staleHeartbeats++;
      } else {
        freshHeartbeats++;
      }
    }

    return {
      totalHeartbeats: heartbeats.length,
      averageHeartbeatAge: heartbeats.length > 0 ? totalAge / heartbeats.length : 0,
      staleHeartbeats,
      freshHeartbeats,
    };
  }

  /**
   * Clear old heartbeats
   */
  clearOldHeartbeats(maxAgeMs: number): number {
    const now = Date.now();
    let cleared = 0;

    for (const [workerId, heartbeat] of this.heartbeats) {
      if (now - heartbeat.timestamp.getTime() > maxAgeMs) {
        this.heartbeats.delete(workerId);
        cleared++;
      }
    }

    return cleared;
  }

  /**
   * Clear all heartbeats
   */
  clearAll(): void {
    this.heartbeats.clear();
  }
}

// ── Heartbeat Utilities ─────────────────────────────────────────

/**
 * Create heartbeat from worker info
 */
export function createHeartbeatFromWorker(worker: WorkerInfo): WorkerHeartbeat {
  return {
    workerId: worker.workerId,
    timestamp: new Date(),
    status: worker.status,
    cpuUsage: worker.cpuUsage,
    memoryUsage: worker.memoryUsage,
    currentJobId: worker.currentJobId,
    queueLength: worker.currentJobId ? 1 : 0,
    errors: [],
    averageProcessingTimeMs: 0,
    successRate: 100,
  };
}

/**
 * Format heartbeat age
 */
export function formatHeartbeatAge(ageMs: number): string {
  if (ageMs < 1000) return `${ageMs}ms`;
  if (ageMs < 60000) return `${Math.floor(ageMs / 1000)}s`;
  if (ageMs < 3600000) return `${Math.floor(ageMs / 60000)}m`;
  return `${Math.floor(ageMs / 3600000)}h`;
}

/**
 * Check if heartbeat is stale
 */
export function isHeartbeatStale(heartbeat: WorkerHeartbeat, timeoutMs: number): boolean {
  return Date.now() - heartbeat.timestamp.getTime() > timeoutMs;
}
