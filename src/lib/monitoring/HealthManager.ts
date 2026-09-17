import { IHealthCheck, MonitoredModule, HealthStatus } from './MonitoringTypes';

type HealthCheckFn = () => Promise<IHealthCheck>;

export class HealthManager {
  private healthChecks = new Map<MonitoredModule, HealthCheckFn>();
  private latestHealth = new Map<MonitoredModule, IHealthCheck>();
  private healthHistory = new Map<MonitoredModule, IHealthCheck[]>();

  registerHealthCheck(module: MonitoredModule, check: HealthCheckFn): void {
    this.healthChecks.set(module, check);
  }

  unregisterHealthCheck(module: MonitoredModule): void {
    this.healthChecks.delete(module);
  }

  async checkHealth(module: MonitoredModule): Promise<IHealthCheck> {
    const check = this.healthChecks.get(module);
    if (!check) {
      return {
        module,
        status: 'unknown',
        timestamp: new Date(),
        message: 'No health check registered',
        details: {},
        responseTime: 0,
      };
    }

    const startTime = Date.now();
    try {
      const health = await check();
      health.responseTime = Date.now() - startTime;
      this.recordHealth(health);
      return health;
    } catch (error) {
      const health: IHealthCheck = {
        module,
        status: 'unhealthy',
        timestamp: new Date(),
        message: error instanceof Error ? error.message : 'Unknown error',
        details: { error: String(error) },
        responseTime: Date.now() - startTime,
      };
      this.recordHealth(health);
      return health;
    }
  }

  async checkAllHealth(): Promise<IHealthCheck[]> {
    const results: IHealthCheck[] = [];
    for (const module of this.healthChecks.keys()) {
      const health = await this.checkHealth(module);
      results.push(health);
    }
    return results;
  }

  getLatestHealth(module: MonitoredModule): IHealthCheck | undefined {
    return this.latestHealth.get(module);
  }

  getHealthHistory(module: MonitoredModule): IHealthCheck[] {
    return this.healthHistory.get(module) || [];
  }

  getAllLatestHealth(): IHealthCheck[] {
    return Array.from(this.latestHealth.values());
  }

  getOverallHealth(): HealthStatus {
    const statuses = Array.from(this.latestHealth.values()).map((h) => h.status);

    if (statuses.length === 0) return 'unknown';
    if (statuses.every((s) => s === 'healthy')) return 'healthy';
    if (statuses.some((s) => s === 'unhealthy')) return 'unhealthy';
    if (statuses.some((s) => s === 'degraded')) return 'degraded';
    return 'unknown';
  }

  recordHealth(health: IHealthCheck): void {
    this.latestHealth.set(health.module, health);

    const history = this.healthHistory.get(health.module) || [];
    history.push(health);
    if (history.length > 100) {
      history.shift();
    }
    this.healthHistory.set(health.module, history);
  }

  clearHistory(): void {
    this.healthHistory.clear();
  }

  getModules(): MonitoredModule[] {
    return Array.from(this.healthChecks.keys());
  }
}

export const healthManager = new HealthManager();
