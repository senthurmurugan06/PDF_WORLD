import {
  IEngineAdapter,
  IEngineConfiguration,
  IEngineCapability,
  IEngineHealth,
  IEngineMetrics,
  IConversionRequest,
  IConversionResult,
  EngineType,
  ConversionOperation,
  EngineStatus,
} from './EngineTypes';

export abstract class EngineAdapter implements IEngineAdapter {
  readonly id: string;
  readonly name: string;
  readonly type: EngineType;

  protected config: IEngineConfiguration;
  protected status: EngineStatus = 'idle';
  protected initialized = false;

  private _metrics: IEngineMetrics;
  private _health: IEngineHealth;
  private _startTime: Date | null = null;
  private _crashCount = 0;
  private _successCount = 0;
  private _failureCount = 0;
  private _totalConversionTime = 0;

  constructor(id: string, name: string, type: EngineType) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.config = {
      enabled: true,
      priority: 1,
      weight: 1,
      fallbackOrder: 1,
      timeout: 30000,
      retryPolicy: { maxRetries: 3, backoffMs: 1000 },
      concurrencyLimit: 5,
    };
    this._metrics = this.createDefaultMetrics();
    this._health = this.createDefaultHealth();
  }

  async initialize(config: IEngineConfiguration): Promise<void> {
    this.config = { ...this.config, ...config };
    this.status = 'initializing';
    try {
      await this.onInitialize();
      this.status = 'ready';
      this.initialized = true;
      this._startTime = new Date();
    } catch (error) {
      this.status = 'error';
      this._crashCount++;
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    this.status = 'maintenance';
    try {
      await this.onShutdown();
      this.status = 'disabled';
      this.initialized = false;
      this._startTime = null;
    } catch (error) {
      this.status = 'error';
      throw error;
    }
  }

  async healthCheck(): Promise<IEngineHealth> {
    try {
      const health = await this.onHealthCheck();
      this._health = {
        ...health,
        lastHealthCheck: new Date(),
        uptime: this._startTime ? Date.now() - this._startTime.getTime() : 0,
      };
      this.updateHealthStatus();
      return this._health;
    } catch (error) {
      this._health.status = 'unhealthy';
      this._health.lastHealthCheck = new Date();
      this._crashCount++;
      this._health.crashCount = this._crashCount;
      return this._health;
    }
  }

  getCapabilities(): IEngineCapability {
    return this.onGetCapabilities();
  }

  getMetrics(): IEngineMetrics {
    this.updateMetrics();
    return { ...this._metrics };
  }

  async execute(request: IConversionRequest): Promise<IConversionResult> {
    if (!this.initialized) {
      throw new Error(`Engine ${this.id} is not initialized`);
    }
    if (!this.config.enabled) {
      throw new Error(`Engine ${this.id} is disabled`);
    }
    if (!this.supportsOperation(request.operation)) {
      throw new Error(`Engine ${this.id} does not support operation: ${request.operation}`);
    }

    this.status = 'busy';
    const startTime = Date.now();

    try {
      const result = await this.onExecute(request);
      const conversionTime = Date.now() - startTime;

      this._successCount++;
      this._totalConversionTime += conversionTime;
      this.updateMetrics();

      this.status = 'ready';
      return {
        ...result,
        conversionTime,
        engineId: this.id,
      };
    } catch (error) {
      this._failureCount++;
      this.updateMetrics();
      this.status = 'error';
      throw error;
    }
  }

  isAvailable(): boolean {
    return this.config.enabled && this.initialized && (this.status === 'ready' || this.status === 'idle');
  }

  supportsOperation(operation: ConversionOperation): boolean {
    const capabilities = this.onGetCapabilities();
    return capabilities.operations.includes(operation);
  }

  protected abstract onInitialize(): Promise<void>;
  protected abstract onShutdown(): Promise<void>;
  protected abstract onHealthCheck(): Promise<Omit<IEngineHealth, 'lastHealthCheck' | 'uptime'>>;
  protected abstract onGetCapabilities(): IEngineCapability;
  protected abstract onExecute(request: IConversionRequest): Promise<Omit<IConversionResult, 'conversionTime' | 'engineId'>>;

  private createDefaultMetrics(): IEngineMetrics {
    return {
      conversionTime: 0,
      cpuUsage: 0,
      memoryUsage: 0,
      successRate: 0,
      failureRate: 0,
      qualityScore: 0,
      similarityScore: 0,
      totalConversions: 0,
      lastUpdated: new Date(),
    };
  }

  private createDefaultHealth(): IEngineHealth {
    return {
      status: 'unknown',
      availability: 0,
      crashCount: 0,
      averageRuntime: 0,
      successRate: 0,
      failureRate: 0,
      resourceUsage: 0,
      lastHealthCheck: new Date(),
      uptime: 0,
    };
  }

  private updateMetrics(): void {
    const total = this._successCount + this._failureCount;
    this._metrics.totalConversions = total;
    this._metrics.successRate = total > 0 ? this._successCount / total : 0;
    this._metrics.failureRate = total > 0 ? this._failureCount / total : 0;
    this._metrics.conversionTime = this._successCount > 0 ? this._totalConversionTime / this._successCount : 0;
    this._metrics.lastUpdated = new Date();
  }

  private updateHealthStatus(): void {
    const total = this._successCount + this._failureCount;
    const successRate = total > 0 ? this._successCount / total : 0;

    if (successRate >= 0.9 && this._crashCount < 3) {
      this._health.status = 'healthy';
    } else if (successRate >= 0.7) {
      this._health.status = 'degraded';
    } else {
      this._health.status = 'unhealthy';
    }

    this._health.successRate = successRate;
    this._health.failureRate = 1 - successRate;
    this._health.crashCount = this._crashCount;
    this._health.availability = this.config.enabled ? 1 : 0;
  }
}
