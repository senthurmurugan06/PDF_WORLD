import {
  IEngineRegistry,
  IEngineAdapter,
  IEngineConfiguration,
  EngineType,
  ConversionOperation,
} from './EngineTypes';

interface RegistryEntry {
  adapter: IEngineAdapter;
  config: IEngineConfiguration;
  registeredAt: Date;
}

export class EngineRegistry implements IEngineRegistry {
  private engines = new Map<string, RegistryEntry>();

  registerEngine(adapter: IEngineAdapter, config: IEngineConfiguration): void {
    if (this.engines.has(adapter.id)) {
      throw new Error(`Engine with ID ${adapter.id} is already registered`);
    }
    this.engines.set(adapter.id, {
      adapter,
      config,
      registeredAt: new Date(),
    });
  }

  removeEngine(engineId: string): void {
    if (!this.engines.has(engineId)) {
      throw new Error(`Engine with ID ${engineId} is not registered`);
    }
    this.engines.delete(engineId);
  }

  getEngine(engineId: string): IEngineAdapter | undefined {
    return this.engines.get(engineId)?.adapter;
  }

  getEngineConfig(engineId: string): IEngineConfiguration | undefined {
    return this.engines.get(engineId)?.config;
  }

  getEnginesByType(type: EngineType): IEngineAdapter[] {
    const result: IEngineAdapter[] = [];
    for (const entry of this.engines.values()) {
      if (entry.adapter.type === type) {
        result.push(entry.adapter);
      }
    }
    return result;
  }

  getEnginesByOperation(operation: ConversionOperation): IEngineAdapter[] {
    const result: IEngineAdapter[] = [];
    for (const entry of this.engines.values()) {
      if (entry.adapter.supportsOperation(operation)) {
        result.push(entry.adapter);
      }
    }
    return result;
  }

  getAllEngines(): IEngineAdapter[] {
    return Array.from(this.engines.values()).map((entry) => entry.adapter);
  }

  getEngineCount(): number {
    return this.engines.size;
  }

  hasEngine(engineId: string): boolean {
    return this.engines.has(engineId);
  }

  clear(): void {
    this.engines.clear();
  }
}

export const engineRegistry = new EngineRegistry();
