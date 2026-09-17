import {
  IEngineManager,
  IEngineAdapter,
  IEngineConfiguration,
  IEngineHealth,
  IEngineMetrics,
  IConversionRequest,
  IConversionResult,
  EngineType,
  ConversionOperation,
} from './EngineTypes';
import { EngineRegistry } from './EngineRegistry';
import { EngineFactory } from './EngineFactory';
import { EngineDiscovery } from './EngineDiscovery';
import { EngineHealthManager } from './EngineHealth';
import { EngineMetricsCollector } from './EngineMetrics';
import { EngineConfigurationManager } from './EngineConfiguration';
import { EngineSelector } from './EngineSelector';
import { EngineEventManager } from './EngineEvents';
import { EngineLogger } from './EngineLogger';

export class EngineManager implements IEngineManager {
  private registry: EngineRegistry;
  private factory: EngineFactory;
  private discovery: EngineDiscovery;
  private healthManager: EngineHealthManager;
  private metricsCollector: EngineMetricsCollector;
  private configManager: EngineConfigurationManager;
  private selector: EngineSelector;
  private eventManager: EngineEventManager;
  private logger: EngineLogger;

  constructor() {
    this.registry = new EngineRegistry();
    this.factory = new EngineFactory();
    this.discovery = new EngineDiscovery(this.factory);
    this.healthManager = new EngineHealthManager();
    this.metricsCollector = new EngineMetricsCollector();
    this.configManager = new EngineConfigurationManager();
    this.selector = new EngineSelector();
    this.eventManager = new EngineEventManager();
    this.logger = new EngineLogger();

    this.registerDefaultFactories();
  }

  registerEngine(adapter: IEngineAdapter, config: IEngineConfiguration): void {
    this.registry.registerEngine(adapter, config);
    this.configManager.setConfiguration(adapter.id, config);
    this.updateSelector();
    this.eventManager.emitEngineRegistered(adapter.id, { type: adapter.type });
    this.logger.info(`Engine registered: ${adapter.id}`, adapter.id, { type: adapter.type });
  }

  removeEngine(engineId: string): void {
    this.registry.removeEngine(engineId);
    this.configManager.removeConfiguration(engineId);
    this.updateSelector();
    this.eventManager.emitEngineRemoved(engineId);
    this.logger.info(`Engine removed: ${engineId}`, engineId);
  }

  async discoverEngines(): Promise<void> {
    const engines = await this.discovery.discoverEngines();
    for (const engine of engines) {
      const config = this.configManager.createConfiguration();
      this.registerEngine(engine, config);
    }
    this.logger.info(`Discovered ${engines.length} engines`);
  }

  async initializeEngine(engineId: string): Promise<void> {
    const engine = this.registry.getEngine(engineId);
    if (!engine) {
      throw new Error(`Engine not found: ${engineId}`);
    }
    const config = this.configManager.getConfiguration(engineId);
    if (!config) {
      throw new Error(`No configuration for engine: ${engineId}`);
    }
    await engine.initialize(config);
    this.eventManager.emitEngineStarted(engineId);
    this.logger.info(`Engine initialized: ${engineId}`, engineId);
  }

  async shutdownEngine(engineId: string): Promise<void> {
    const engine = this.registry.getEngine(engineId);
    if (!engine) {
      throw new Error(`Engine not found: ${engineId}`);
    }
    await engine.shutdown();
    this.eventManager.emitEngineStopped(engineId);
    this.logger.info(`Engine shutdown: ${engineId}`, engineId);
  }

  async executeConversion(request: IConversionRequest): Promise<IConversionResult> {
    const engine = this.selector.selectEngine(request);
    if (!engine) {
      throw new Error(`No engine available for operation: ${request.operation}`);
    }

    try {
      const result = await engine.execute(request);
      this.metricsCollector.collectMetricsFromEngine(engine);
      return result;
    } catch (error) {
      this.eventManager.emitEngineFailed(engine.id, error as Error);
      this.logger.error(`Conversion failed: ${error}`, engine.id, { operation: request.operation });

      const fallbackEngines = this.selector.selectEngineWithFallback(request);
      for (const fallbackEngine of fallbackEngines) {
        if (fallbackEngine.id === engine.id) continue;
        try {
          const result = await fallbackEngine.execute(request);
          this.metricsCollector.collectMetricsFromEngine(fallbackEngine);
          return result;
        } catch {
          continue;
        }
      }

      throw error;
    }
  }

  async executeWithRetry(request: IConversionRequest, maxRetries = 3): Promise<IConversionResult> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await this.executeConversion(request);
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(`Retry attempt ${attempt + 1}/${maxRetries}`, undefined, {
          error: lastError.message,
        });
      }
    }

    throw lastError;
  }

  getEngineHealth(engineId: string): IEngineHealth {
    const engine = this.registry.getEngine(engineId);
    if (!engine) {
      throw new Error(`Engine not found: ${engineId}`);
    }
    const history = this.healthManager.getHealthHistory(engineId);
    if (history.length > 0) {
      return history[history.length - 1];
    }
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

  getEngineMetrics(engineId: string): IEngineMetrics {
    const metrics = this.metricsCollector.getMetrics(engineId);
    if (metrics) {
      return metrics;
    }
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

  getSupportedFormats(): string[] {
    const formats = new Set<string>();
    for (const engine of this.registry.getAllEngines()) {
      const capabilities = engine.getCapabilities();
      capabilities.formats.forEach((f) => formats.add(f));
    }
    return Array.from(formats);
  }

  getSupportedOperations(): ConversionOperation[] {
    const operations = new Set<ConversionOperation>();
    for (const engine of this.registry.getAllEngines()) {
      const capabilities = engine.getCapabilities();
      capabilities.operations.forEach((op) => operations.add(op));
    }
    return Array.from(operations);
  }

  getEngine(engineId: string): IEngineAdapter | undefined {
    return this.registry.getEngine(engineId);
  }

  getAllEngines(): IEngineAdapter[] {
    return this.registry.getAllEngines();
  }

  getEngineCount(): number {
    return this.registry.getEngineCount();
  }

  getEnginesByType(type: EngineType): IEngineAdapter[] {
    return this.registry.getEnginesByType(type);
  }

  getEnginesByOperation(operation: ConversionOperation): IEngineAdapter[] {
    return this.registry.getEnginesByOperation(operation);
  }

  getHealthManager(): EngineHealthManager {
    return this.healthManager;
  }

  getMetricsCollector(): EngineMetricsCollector {
    return this.metricsCollector;
  }

  getConfigManager(): EngineConfigurationManager {
    return this.configManager;
  }

  getEventManager(): EngineEventManager {
    return this.eventManager;
  }

  getLogger(): EngineLogger {
    return this.logger;
  }

  private updateSelector(): void {
    this.selector.setEngines(this.registry.getAllEngines());
    this.selector.setConfigurations(this.configManager.getAllConfigurations());
  }

  private registerDefaultFactories(): void {
    this.factory.registerAdapter('browser', (id, name, _config) => {
      const { BrowserAdapter } = require('./BrowserAdapter');
      return new BrowserAdapter(id, name);
    });

    this.factory.registerAdapter('libreoffice', (id, name, config) => {
      const { LibreOfficeAdapter } = require('./LibreOfficeAdapter');
      return new LibreOfficeAdapter(id, name, config.endpoint);
    });

    this.factory.registerAdapter('microsoft', (id, name, config) => {
      const { MicrosoftOfficeAdapter } = require('./MicrosoftOfficeAdapter');
      return new MicrosoftOfficeAdapter(id, name, config.endpoint);
    });

    this.factory.registerAdapter('onlyoffice', (id, name, config) => {
      const { OnlyOfficeAdapter } = require('./OnlyOfficeAdapter');
      return new OnlyOfficeAdapter(id, name, config.endpoint);
    });

    this.factory.registerAdapter('cloud', (id, name, config) => {
      const { CloudApiAdapter } = require('./CloudApiAdapter');
      return new CloudApiAdapter(id, name, config.apiKey, config.endpoint);
    });

    this.factory.registerAdapter('ai', (id, name, config) => {
      const { AIEngineAdapter } = require('./AIEngineAdapter');
      return new AIEngineAdapter(id, name, config.apiKey, config.endpoint);
    });
  }
}

export const engineManager = new EngineManager();
