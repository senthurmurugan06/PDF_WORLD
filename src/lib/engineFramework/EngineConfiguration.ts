import { IEngineConfiguration, EngineType } from './EngineTypes';

interface EngineConfigPreset {
  name: string;
  type: EngineType;
  config: IEngineConfiguration;
}

export class EngineConfigurationManager {
  private configurations = new Map<string, IEngineConfiguration>();
  private presets = new Map<string, EngineConfigPreset>();

  constructor() {
    this.registerDefaultPresets();
  }

  setConfiguration(engineId: string, config: IEngineConfiguration): void {
    this.validateConfiguration(config);
    this.configurations.set(engineId, { ...config });
  }

  getConfiguration(engineId: string): IEngineConfiguration | undefined {
    return this.configurations.get(engineId);
  }

  removeConfiguration(engineId: string): void {
    this.configurations.delete(engineId);
  }

  updateConfiguration(engineId: string, updates: Partial<IEngineConfiguration>): void {
    const existing = this.configurations.get(engineId);
    if (!existing) {
      throw new Error(`No configuration found for engine: ${engineId}`);
    }
    const updated = { ...existing, ...updates };
    this.validateConfiguration(updated);
    this.configurations.set(engineId, updated);
  }

  registerPreset(name: string, type: EngineType, config: IEngineConfiguration): void {
    this.presets.set(name, { name, type, config });
  }

  getPreset(name: string): EngineConfigPreset | undefined {
    return this.presets.get(name);
  }

  applyPreset(engineId: string, presetName: string): void {
    const preset = this.presets.get(presetName);
    if (!preset) {
      throw new Error(`Preset not found: ${presetName}`);
    }
    this.setConfiguration(engineId, { ...preset.config });
  }

  getPresets(): EngineConfigPreset[] {
    return Array.from(this.presets.values());
  }

  getPresetsByType(type: EngineType): EngineConfigPreset[] {
    return Array.from(this.presets.values()).filter((preset) => preset.type === type);
  }

  createConfiguration(
    overrides: Partial<IEngineConfiguration> = {}
  ): IEngineConfiguration {
    return {
      enabled: true,
      priority: 1,
      weight: 1,
      fallbackOrder: 1,
      timeout: 30000,
      retryPolicy: {
        maxRetries: 3,
        backoffMs: 1000,
      },
      concurrencyLimit: 5,
      ...overrides,
    };
  }

  validateConfiguration(config: IEngineConfiguration): boolean {
    if (config.priority < 0) {
      throw new Error('Priority must be non-negative');
    }
    if (config.weight < 0) {
      throw new Error('Weight must be non-negative');
    }
    if (config.fallbackOrder < 0) {
      throw new Error('Fallback order must be non-negative');
    }
    if (config.timeout <= 0) {
      throw new Error('Timeout must be positive');
    }
    if (config.retryPolicy.maxRetries < 0) {
      throw new Error('Max retries must be non-negative');
    }
    if (config.retryPolicy.backoffMs < 0) {
      throw new Error('Backoff ms must be non-negative');
    }
    if (config.concurrencyLimit <= 0) {
      throw new Error('Concurrency limit must be positive');
    }
    return true;
  }

  getAllConfigurations(): Map<string, IEngineConfiguration> {
    return new Map(this.configurations);
  }

  clear(): void {
    this.configurations.clear();
  }

  private registerDefaultPresets(): void {
    this.registerPreset('browser-default', 'browser', {
      enabled: true,
      priority: 1,
      weight: 1,
      fallbackOrder: 1,
      timeout: 30000,
      retryPolicy: { maxRetries: 3, backoffMs: 1000 },
      concurrencyLimit: 5,
    });

    this.registerPreset('libreoffice-default', 'libreoffice', {
      enabled: true,
      priority: 2,
      weight: 1,
      fallbackOrder: 2,
      timeout: 60000,
      retryPolicy: { maxRetries: 2, backoffMs: 2000 },
      concurrencyLimit: 3,
    });

    this.registerPreset('cloud-default', 'cloud', {
      enabled: true,
      priority: 3,
      weight: 1,
      fallbackOrder: 3,
      timeout: 120000,
      retryPolicy: { maxRetries: 2, backoffMs: 3000 },
      concurrencyLimit: 10,
    });

    this.registerPreset('microsoft-default', 'microsoft', {
      enabled: true,
      priority: 2,
      weight: 1,
      fallbackOrder: 2,
      timeout: 60000,
      retryPolicy: { maxRetries: 2, backoffMs: 2000 },
      concurrencyLimit: 3,
    });

    this.registerPreset('onlyoffice-default', 'onlyoffice', {
      enabled: true,
      priority: 2,
      weight: 1,
      fallbackOrder: 2,
      timeout: 60000,
      retryPolicy: { maxRetries: 2, backoffMs: 2000 },
      concurrencyLimit: 3,
    });

    this.registerPreset('ai-default', 'ai', {
      enabled: true,
      priority: 4,
      weight: 1,
      fallbackOrder: 4,
      timeout: 180000,
      retryPolicy: { maxRetries: 1, backoffMs: 5000 },
      concurrencyLimit: 2,
    });
  }
}

export const engineConfigManager = new EngineConfigurationManager();
