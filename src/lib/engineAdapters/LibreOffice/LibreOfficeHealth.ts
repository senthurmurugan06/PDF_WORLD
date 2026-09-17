// ============================================================
// LibreOffice Health Monitor
// Health monitoring with circuit breaker pattern
// ============================================================

import type { LibreOfficeClient } from './LibreOfficeClient';
import type {
  LibreOfficeHealthStatus,
  LibreOfficeHealthResponse,
  LibreOfficeCircuitBreakerState,
} from './LibreOfficeTypes';
import type { LibreOfficeEventEmitter } from './LibreOfficeEvents';

export class LibreOfficeHealth {
  private client: LibreOfficeClient;
  private events: LibreOfficeEventEmitter;
  private adapterId: string;
  private interval: ReturnType<typeof setInterval> | null = null;
  private lastHealth: LibreOfficeHealthResponse | null = null;
  private previousStatus: LibreOfficeHealthStatus = 'unknown';

  private circuitBreaker: {
    failures: number;
    lastFailureTime: number | null;
    state: 'closed' | 'open' | 'half-open';
    nextAttempt: number;
  } = {
    failures: 0,
    lastFailureTime: null,
    state: 'closed',
    nextAttempt: 0,
  };

  constructor(
    client: LibreOfficeClient,
    events: LibreOfficeEventEmitter,
    adapterId: string
  ) {
    this.client = client;
    this.events = events;
    this.adapterId = adapterId;
  }

  start(intervalMs: number): void {
    this.stop();
    this.interval = setInterval(() => this.check(), intervalMs);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  async check(): Promise<LibreOfficeHealthResponse | null> {
    if (this.circuitBreaker.state === 'open') {
      if (Date.now() < this.circuitBreaker.nextAttempt) {
        return this.lastHealth;
      }
      this.circuitBreaker.state = 'half-open';
    }

    try {
      const health = await this.client.healthCheck();
      this.lastHealth = health;
      this.onHealthSuccess(health);
      return health;
    } catch (error) {
      this.onHealthFailure(error as Error);
      return this.lastHealth;
    }
  }

  getLastHealth(): LibreOfficeHealthResponse | null {
    return this.lastHealth;
  }

  getStatus(): LibreOfficeHealthStatus {
    return this.lastHealth?.status || 'unknown';
  }

  isAvailable(): boolean {
    return this.circuitBreaker.state !== 'open' &&
      (this.lastHealth?.status === 'healthy' || this.lastHealth?.status === 'degraded');
  }

  getCircuitBreakerState(): LibreOfficeCircuitBreakerState {
    return { ...this.circuitBreaker };
  }

  resetCircuitBreaker(): void {
    this.circuitBreaker = {
      failures: 0,
      lastFailureTime: null,
      state: 'closed',
      nextAttempt: 0,
    };
  }

  recordFailure(): void {
    this.circuitBreaker.failures++;
    this.circuitBreaker.lastFailureTime = Date.now();

    const config = this.client.getConfig();
    if (this.circuitBreaker.failures >= config.circuitBreakerThreshold) {
      this.circuitBreaker.state = 'open';
      this.circuitBreaker.nextAttempt = Date.now() + config.circuitBreakerResetMs;
      this.events.emitCircuitBreakerOpened(this.adapterId, this.circuitBreaker.failures);
    }
  }

  recordSuccess(): void {
    if (this.circuitBreaker.state === 'half-open') {
      this.circuitBreaker.state = 'closed';
      this.circuitBreaker.failures = 0;
      this.circuitBreaker.lastFailureTime = null;
      this.events.emitCircuitBreakerClosed(this.adapterId);
    } else if (this.circuitBreaker.failures > 0) {
      this.circuitBreaker.failures = Math.max(0, this.circuitBreaker.failures - 1);
    }
  }

  private onHealthSuccess(health: LibreOfficeHealthResponse): void {
    const newStatus = health.status;

    if (newStatus !== this.previousStatus) {
      this.events.emitHealthChanged(this.adapterId, this.previousStatus, newStatus);
      this.previousStatus = newStatus;
    }

    if (this.circuitBreaker.state === 'half-open') {
      this.circuitBreaker.state = 'closed';
      this.circuitBreaker.failures = 0;
      this.events.emitCircuitBreakerClosed(this.adapterId);
    }
  }

  private onHealthFailure(_error: Error): void {
    this.recordFailure();

    const newStatus: LibreOfficeHealthStatus =
      this.circuitBreaker.state === 'open' ? 'unhealthy' : 'degraded';

    if (newStatus !== this.previousStatus) {
      this.events.emitHealthChanged(this.adapterId, this.previousStatus, newStatus);
      this.previousStatus = newStatus;
    }
  }
}
