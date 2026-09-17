import {
  IEngineFactory,
  IEngineAdapter,
  IEngineConfiguration,
  EngineType,
} from './EngineTypes';

type AdapterFactory = (id: string, name: string, config: IEngineConfiguration) => IEngineAdapter;

export class EngineFactory implements IEngineFactory {
  private factories = new Map<EngineType, AdapterFactory>();

  createAdapter(type: EngineType, config: IEngineConfiguration): IEngineAdapter {
    const factory = this.factories.get(type);
    if (!factory) {
      throw new Error(`No factory registered for engine type: ${type}`);
    }
    const id = `${type}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const name = `${type.charAt(0).toUpperCase() + type.slice(1)} Engine`;
    return factory(id, name, config);
  }

  registerAdapter(type: EngineType, factory: AdapterFactory): void {
    this.factories.set(type, factory);
  }

  unregisterAdapter(type: EngineType): void {
    this.factories.delete(type);
  }

  hasFactory(type: EngineType): boolean {
    return this.factories.has(type);
  }

  getRegisteredTypes(): EngineType[] {
    return Array.from(this.factories.keys());
  }
}

export const engineFactory = new EngineFactory();
