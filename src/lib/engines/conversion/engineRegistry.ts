/**
 * Engine Registry - Manages Multiple Conversion Engines
 *
 * This registry maintains a collection of available conversion engines
 * and provides methods for engine selection, registration, and management.
 *
 * Features:
 * - Engine registration and deregistration
 * - Automatic engine selection based on capabilities
 * - Fallback engine support
 * - Engine health monitoring
 * - Engine priority management
 */

import type {
  DocumentConversionEngine,
  EngineType,
  EngineCapabilities,
  ConversionEngineFactory,
} from './conversionEngine';

/**
 * Engine registration entry
 */
interface EngineRegistration {
  readonly factory: ConversionEngineFactory;
  readonly priority: number;
  readonly healthCheck?: () => Promise<boolean>;
  lastHealthCheck?: Date;
  isHealthy?: boolean;
}

/**
 * Engine selection criteria
 */
export interface EngineSelectionCriteria {
  readonly requiredCapabilities?: Partial<EngineCapabilities>;
  readonly preferredType?: EngineType;
  readonly fallbackToAny?: boolean;
}

/**
 * Engine health status
 */
export interface EngineHealthStatus {
  readonly type: EngineType;
  readonly isHealthy: boolean;
  readonly lastCheck: Date;
  readonly error?: string;
}

/**
 * Engine Registry
 *
 * Manages the collection of available conversion engines and provides
 * methods for engine selection, registration, and health monitoring.
 */
export class ConversionEngineRegistry {
  private engines: Map<EngineType, EngineRegistration> = new Map();
  private instances: Map<EngineType, DocumentConversionEngine> = new Map();
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;

  /**
   * Register a new engine
   */
  register(
    type: EngineType,
    factory: ConversionEngineFactory,
    priority: number = 0,
    healthCheck?: () => Promise<boolean>,
  ): void {
    this.engines.set(type, {
      factory,
      priority,
      healthCheck,
      lastHealthCheck: undefined,
      isHealthy: undefined,
    });
  }

  /**
   * Deregister an engine
   */
  deregister(type: EngineType): void {
    const instance = this.instances.get(type);
    if (instance) {
      instance.dispose();
      this.instances.delete(type);
    }
    this.engines.delete(type);
  }

  /**
   * Get an engine by type
   */
  getEngine(type: EngineType): DocumentConversionEngine | null {
    let instance = this.instances.get(type);
    if (!instance) {
      const registration = this.engines.get(type);
      if (registration) {
        instance = registration.factory();
        this.instances.set(type, instance);
      }
    }
    return instance ?? null;
  }

  /**
   * Get the best available engine based on criteria
   */
  getBestEngine(criteria?: EngineSelectionCriteria): DocumentConversionEngine | null {
    const candidates = Array.from(this.engines.entries())
      .filter(([, reg]) => reg.isHealthy !== false)
      .sort(([, a], [, b]) => b.priority - a.priority);

    // Try to find engine matching criteria
    if (criteria?.requiredCapabilities || criteria?.preferredType) {
      for (const [type] of candidates) {
        const engine = this.getEngine(type);
        if (!engine) continue;

        // Check preferred type
        if (criteria.preferredType && type !== criteria.preferredType) {
          continue;
        }

        // Check required capabilities
        if (criteria.requiredCapabilities) {
          const hasAll = Object.entries(criteria.requiredCapabilities).every(
            ([key, value]) =>
              value === undefined || engine.capabilities[key as keyof EngineCapabilities] === value,
          );
          if (!hasAll) continue;
        }

        return engine;
      }
    }

    // Fallback to any available engine
    if (criteria?.fallbackToAny !== false && candidates.length > 0) {
      return this.getEngine(candidates[0][0]);
    }

    return null;
  }

  /**
   * Get all registered engine types
   */
  getRegisteredTypes(): readonly EngineType[] {
    return Array.from(this.engines.keys());
  }

  /**
   * Check if an engine is registered
   */
  isRegistered(type: EngineType): boolean {
    return this.engines.has(type);
  }

  /**
   * Get engine health status
   */
  async getHealthStatus(): Promise<readonly EngineHealthStatus[]> {
    const statuses: EngineHealthStatus[] = [];

    for (const [type, registration] of this.engines) {
      if (registration.healthCheck) {
        try {
          const isHealthy = await registration.healthCheck();
          registration.lastHealthCheck = new Date();
          registration.isHealthy = isHealthy;
          statuses.push({
            type,
            isHealthy,
            lastCheck: registration.lastHealthCheck,
          });
        } catch (error) {
          registration.isHealthy = false;
          registration.lastHealthCheck = new Date();
          statuses.push({
            type,
            isHealthy: false,
            lastCheck: registration.lastHealthCheck,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }
    }

    return statuses;
  }

  /**
   * Start periodic health checks
   */
  startHealthCheck(intervalMs: number = 60000): void {
    this.stopHealthCheck();
    this.healthCheckInterval = setInterval(() => {
      void this.getHealthStatus();
    }, intervalMs);
  }

  /**
   * Stop periodic health checks
   */
  stopHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  /**
   * Dispose of all engines
   */
  dispose(): void {
    this.stopHealthCheck();
    for (const instance of this.instances.values()) {
      instance.dispose();
    }
    this.instances.clear();
    this.engines.clear();
  }
}

/**
 * Global engine registry singleton
 */
let globalRegistry: ConversionEngineRegistry | null = null;

/**
 * Get the global engine registry
 */
export function getEngineRegistry(): ConversionEngineRegistry {
  if (!globalRegistry) {
    globalRegistry = new ConversionEngineRegistry();
  }
  return globalRegistry;
}

/**
 * Initialize the engine registry with default engines
 */
export function initializeEngineRegistry(): ConversionEngineRegistry {
  const registry = getEngineRegistry();
  // Default engines will be registered here
  return registry;
}
