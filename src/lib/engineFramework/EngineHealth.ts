import { IEngineHealth, IEngineAdapter, HealthStatus } from './EngineTypes';

export class EngineHealthManager {
  private healthHistory = new Map<string, IEngineHealth[]>();
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;

  async checkHealth(engine: IEngineAdapter): Promise<IEngineHealth> {
    const health = await engine.healthCheck();
    this.recordHealth(engine.id, health);
    return health;
  }

  async checkAllHealth(engines: IEngineAdapter[]): Promise<Map<string, IEngineHealth>> {
    const results = new Map<string, IEngineHealth>();
    for (const engine of engines) {
      try {
        const health = await this.checkHealth(engine);
        results.set(engine.id, health);
      } catch {
        results.set(engine.id, {
          status: 'unhealthy',
          availability: 0,
          crashCount: 1,
          averageRuntime: 0,
          successRate: 0,
          failureRate: 1,
          resourceUsage: 0,
          lastHealthCheck: new Date(),
          uptime: 0,
        });
      }
    }
    return results;
  }

  recordHealth(engineId: string, health: IEngineHealth): void {
    const history = this.healthHistory.get(engineId) || [];
    history.push(health);
    if (history.length > 100) {
      history.shift();
    }
    this.healthHistory.set(engineId, history);
  }

  getHealthHistory(engineId: string): IEngineHealth[] {
    return this.healthHistory.get(engineId) || [];
  }

  getAverageHealth(engineId: string): IEngineHealth | null {
    const history = this.healthHistory.get(engineId);
    if (!history || history.length === 0) {
      return null;
    }

    const avg: IEngineHealth = {
      status: this.getMostCommonStatus(history),
      availability: this.average(history.map((h) => h.availability)),
      crashCount: history[history.length - 1].crashCount,
      averageRuntime: this.average(history.map((h) => h.averageRuntime)),
      successRate: this.average(history.map((h) => h.successRate)),
      failureRate: this.average(history.map((h) => h.failureRate)),
      resourceUsage: this.average(history.map((h) => h.resourceUsage)),
      lastHealthCheck: history[history.length - 1].lastHealthCheck,
      uptime: history[history.length - 1].uptime,
    };

    return avg;
  }

  getHealthyEngines(engines: IEngineAdapter[]): IEngineAdapter[] {
    return engines.filter((engine) => {
      const history = this.healthHistory.get(engine.id);
      if (!history || history.length === 0) {
        return true;
      }
      const latest = history[history.length - 1];
      return latest.status === 'healthy' || latest.status === 'degraded';
    });
  }

  startPeriodicHealthCheck(engines: IEngineAdapter[], intervalMs: number): void {
    this.stopPeriodicHealthCheck();
    this.healthCheckInterval = setInterval(async () => {
      await this.checkAllHealth(engines);
    }, intervalMs);
  }

  stopPeriodicHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  private average(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  private getMostCommonStatus(history: IEngineHealth[]): HealthStatus {
    const counts = new Map<HealthStatus, number>();
    for (const health of history) {
      counts.set(health.status, (counts.get(health.status) || 0) + 1);
    }
    let maxCount = 0;
    let mostCommon: HealthStatus = 'unknown';
    for (const [status, count] of counts) {
      if (count > maxCount) {
        maxCount = count;
        mostCommon = status;
      }
    }
    return mostCommon;
  }
}

export const engineHealthManager = new EngineHealthManager();
