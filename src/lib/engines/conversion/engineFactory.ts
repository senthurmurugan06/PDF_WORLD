/**
 * Engine Factory - Provides easy access to conversion engines
 *
 * This factory creates and manages conversion engine instances.
 * It provides methods for getting the best engine for a task,
 * registering custom engines, and managing engine lifecycle.
 *
 * Usage:
 * ```typescript
 * import { getEngineFactory } from './engineFactory';
 *
 * const factory = getEngineFactory();
 * const engine = factory.getBestEngine();
 * const result = await engine.convertWordToPdf(file);
 * ```
 */

import type {
  DocumentConversionEngine,
  EngineType,
  ConversionEngineFactory,
} from './conversionEngine';

import type { LocalOfficeConfig } from './localOfficeEngine';
import type { CloudOfficeConfig } from './cloudOfficeEngine';

import {
  ConversionEngineRegistry,
  getEngineRegistry,
  type EngineSelectionCriteria,
} from './engineRegistry';

import { createClientConversionEngine } from './clientEngine';
import { createLocalOfficeConversionEngine } from './localOfficeEngine';
import { createCloudOfficeConversionEngine } from './cloudOfficeEngine';
import { createCachedEngine } from './cachedEngine';
import { createValidatedEngine } from './validatedEngine';

/**
 * Engine configuration options
 */
export interface EngineConfig {
  /**
   * Enable client engine (always available)
   */
  readonly enableClient?: boolean;

  /**
   * Local Office server configuration
   */
  readonly localOffice?: LocalOfficeConfig;

  /**
   * Cloud service configuration
   */
  readonly cloudOffice?: CloudOfficeConfig;

  /**
   * Preferred engine type
   */
  readonly preferredType?: EngineType;

  /**
   * Auto-detect available engines
   */
  readonly autoDetect?: boolean;

  /**
   * Enable result caching for all engines
   */
  readonly enableCaching?: boolean;

  /**
   * Enable quality validation for all conversions
   */
  readonly enableValidation?: boolean;
}

/**
 * Engine Factory
 *
 * Creates and manages conversion engine instances.
 * Provides easy access to engines and handles engine selection.
 */
export class EngineFactory {
  private registry: ConversionEngineRegistry;
  private config: EngineConfig;

  constructor(config: EngineConfig = {}) {
    this.config = {
      enableClient: true,
      autoDetect: true,
      ...config,
    };
    this.registry = getEngineRegistry();
    this.initializeEngines();
  }

  /**
   * Initialize engines based on configuration
   */
  private initializeEngines(): void {
    // Register client engine (always available)
    if (this.config.enableClient !== false) {
      this.registry.register('client', () => this.wrapEngine(createClientConversionEngine()), 1);
    }

    // Register local Office engine
    if (this.config.localOffice) {
      const config = this.config.localOffice;
      this.registry.register(
        'local',
        () => this.wrapEngine(createLocalOfficeConversionEngine(config)),
        10,
        async () => {
          const engine = createLocalOfficeConversionEngine(config);
          const available = await engine.isAvailable();
          engine.dispose();
          return available;
        },
      );
    }

    // Register cloud engine
    if (this.config.cloudOffice) {
      const config = this.config.cloudOffice;
      this.registry.register(
        'cloud',
        () => this.wrapEngine(createCloudOfficeConversionEngine(config)),
        5,
        async () => {
          const engine = createCloudOfficeConversionEngine(config);
          const available = await engine.isAvailable();
          engine.dispose();
          return available;
        },
      );
    }
  }

  /**
   * Wrap engine with optional caching and validation layers
   */
  private wrapEngine(engine: DocumentConversionEngine): DocumentConversionEngine {
    let wrapped = engine;
    if (this.config.enableCaching) {
      wrapped = createCachedEngine(wrapped);
    }
    if (this.config.enableValidation) {
      wrapped = createValidatedEngine(wrapped);
    }
    return wrapped;
  }

  /**
   * Get the best available engine
   */
  getBestEngine(criteria?: EngineSelectionCriteria): DocumentConversionEngine | null {
    return this.registry.getBestEngine(criteria);
  }

  /**
   * Get engine by type
   */
  getEngine(type: EngineType): DocumentConversionEngine | null {
    return this.registry.getEngine(type);
  }

  /**
   * Get a fresh wrapped engine (with caching/validation) without registering
   */
  createWrappedEngine(type: EngineType): DocumentConversionEngine | null {
    let engine: DocumentConversionEngine | null = null;
    if (type === 'client') {
      engine = createClientConversionEngine();
    } else if (type === 'local' && this.config.localOffice) {
      engine = createLocalOfficeConversionEngine(this.config.localOffice);
    } else if (type === 'cloud' && this.config.cloudOffice) {
      engine = createCloudOfficeConversionEngine(this.config.cloudOffice);
    }
    return engine ? this.wrapEngine(engine) : null;
  }

  /**
   * Get client engine (always available)
   */
  getClientEngine(): DocumentConversionEngine {
    const engine = this.registry.getEngine('client');
    if (!engine) {
      throw new Error('Client engine not available');
    }
    return engine;
  }

  /**
   * Get local Office engine
   */
  getLocalOfficeEngine(): DocumentConversionEngine | null {
    return this.registry.getEngine('local');
  }

  /**
   * Get cloud engine
   */
  getCloudEngine(): DocumentConversionEngine | null {
    return this.registry.getEngine('cloud');
  }

  /**
   * Check engine availability
   */
  async checkAvailability(): Promise<Record<EngineType, boolean>> {
    const types = this.registry.getRegisteredTypes();
    const availability: Partial<Record<EngineType, boolean>> = {};

    for (const type of types) {
      const engine = this.registry.getEngine(type);
      if (engine) {
        availability[type] = await engine.isAvailable();
      }
    }

    return availability as Record<EngineType, boolean>;
  }

  /**
   * Get engine health status
   */
  async getHealthStatus() {
    return this.registry.getHealthStatus();
  }

  /**
   * Register custom engine
   */
  registerEngine(
    type: EngineType,
    factory: ConversionEngineFactory,
    priority: number = 0,
  ): void {
    this.registry.register(type, factory, priority);
  }

  /**
   * Dispose of all engines
   */
  dispose(): void {
    this.registry.dispose();
  }
}

/**
 * Global factory instance
 */
let globalFactory: EngineFactory | null = null;

/**
 * Get the global engine factory
 */
export function getEngineFactory(config?: EngineConfig): EngineFactory {
  if (!globalFactory) {
    globalFactory = new EngineFactory(config);
  }
  return globalFactory;
}

/**
 * Initialize engine factory with configuration
 */
export function initializeEngineFactory(config: EngineConfig): EngineFactory {
  if (globalFactory) {
    globalFactory.dispose();
  }
  globalFactory = new EngineFactory(config);
  return globalFactory;
}
