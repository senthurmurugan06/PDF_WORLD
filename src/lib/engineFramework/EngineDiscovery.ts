import {
  IEngineDiscovery,
  IEngineAdapter,
  IEngineConfiguration,
  EngineType,
} from './EngineTypes';
import { EngineFactory } from './EngineFactory';

export class EngineDiscovery implements IEngineDiscovery {
  private factory: EngineFactory;
  private discoveredEngines: IEngineAdapter[] = [];

  constructor(factory: EngineFactory) {
    this.factory = factory;
  }

  async discoverEngines(): Promise<IEngineAdapter[]> {
    const engines: IEngineAdapter[] = [];

    const localEngines = await this.discoverLocalEngines();
    engines.push(...localEngines);

    const cloudEngines = await this.discoverCloudEngines();
    engines.push(...cloudEngines);

    const containerEngines = await this.discoverContainerEngines();
    engines.push(...containerEngines);

    this.discoveredEngines = engines;
    return engines;
  }

  async discoverLocalEngines(): Promise<IEngineAdapter[]> {
    const engines: IEngineAdapter[] = [];
    const localTypes: EngineType[] = ['libreoffice', 'microsoft', 'onlyoffice'];

    for (const type of localTypes) {
      if (this.factory.hasFactory(type)) {
        try {
          const config: IEngineConfiguration = {
            enabled: true,
            priority: 1,
            weight: 1,
            fallbackOrder: 1,
            timeout: 30000,
            retryPolicy: { maxRetries: 3, backoffMs: 1000 },
            concurrencyLimit: 5,
          };
          const adapter = this.factory.createAdapter(type, config);
          engines.push(adapter);
        } catch {
          // Skip engines that fail to create
        }
      }
    }

    return engines;
  }

  async discoverCloudEngines(): Promise<IEngineAdapter[]> {
    const engines: IEngineAdapter[] = [];
    const cloudTypes: EngineType[] = ['cloud'];

    for (const type of cloudTypes) {
      if (this.factory.hasFactory(type)) {
        try {
          const config: IEngineConfiguration = {
            enabled: true,
            priority: 2,
            weight: 1,
            fallbackOrder: 2,
            timeout: 60000,
            retryPolicy: { maxRetries: 2, backoffMs: 2000 },
            concurrencyLimit: 10,
          };
          const adapter = this.factory.createAdapter(type, config);
          engines.push(adapter);
        } catch {
          // Skip engines that fail to create
        }
      }
    }

    return engines;
  }

  async discoverContainerEngines(): Promise<IEngineAdapter[]> {
    const engines: IEngineAdapter[] = [];
    const containerTypes: EngineType[] = ['container', 'pdfium', 'ghostscript', 'aspose'];

    for (const type of containerTypes) {
      if (this.factory.hasFactory(type)) {
        try {
          const config: IEngineConfiguration = {
            enabled: true,
            priority: 3,
            weight: 1,
            fallbackOrder: 3,
            timeout: 45000,
            retryPolicy: { maxRetries: 2, backoffMs: 1500 },
            concurrencyLimit: 3,
          };
          const adapter = this.factory.createAdapter(type, config);
          engines.push(adapter);
        } catch {
          // Skip engines that fail to create
        }
      }
    }

    return engines;
  }

  getDiscoveredEngines(): IEngineAdapter[] {
    return [...this.discoveredEngines];
  }
}
