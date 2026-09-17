/**
 * Engine Registry
 *
 * Core registry implementation for managing engine capabilities.
 */

import type {
  EngineRegistration,
  RegistryQueryOptions,
  CapabilityReport,
  RegistryEventListener,
  RegistryEventType,
  SupportedOperation,
  FileFormat,
  CapabilityCategory,
} from './RegistryTypes';
import { EngineEventEmitter, createRegistryEvent, REGISTRY_EVENTS } from './EngineEvents';
import { RegistryLogger } from './RegistryLogger';
import {
  filterEngines,
  getBestEngine as findBestEngine,
  getEnginesByCapability as findEnginesByCapability,
  getEnginesByOperation as findEnginesByOperation,
  getEnginesByFormat as findEnginesByFormat,
  getSupportedFormats as findSupportedFormats,
  getSupportedOperations as findSupportedOperations,
} from './CapabilityMatcher';

// ── In-Memory Storage ───────────────────────────────────────────

class InMemoryStorage {
  private engines: Map<string, EngineRegistration> = new Map();

  save(engineId: string, registration: EngineRegistration): void {
    this.engines.set(engineId, registration);
  }

  load(engineId: string): EngineRegistration | undefined {
    return this.engines.get(engineId);
  }

  loadAll(): readonly EngineRegistration[] {
    return Array.from(this.engines.values());
  }

  delete(engineId: string): boolean {
    return this.engines.delete(engineId);
  }

  exists(engineId: string): boolean {
    return this.engines.has(engineId);
  }

  clear(): void {
    this.engines.clear();
  }

  get size(): number {
    return this.engines.size;
  }
}

// ── Engine Registry ─────────────────────────────────────────────

export class EngineRegistry {
  private storage: InMemoryStorage;
  private eventEmitter: EngineEventEmitter;
  private logger: RegistryLogger;

  constructor() {
    this.storage = new InMemoryStorage();
    this.eventEmitter = new EngineEventEmitter();
    this.logger = new RegistryLogger();
  }

  /**
   * Register a new engine
   */
  registerEngine(registration: EngineRegistration): void {
    const engineId = registration.metadata.engineId;

    // Check if already registered
    if (this.storage.exists(engineId)) {
      this.logger.warn(`Engine ${engineId} already registered, updating instead`);
      this.updateEngine(engineId, registration);
      return;
    }

    // Save to storage
    this.storage.save(engineId, registration);

    // Log registration
    this.logger.logRegistration(registration);

    // Emit event
    this.eventEmitter.emit(
      createRegistryEvent(REGISTRY_EVENTS.ENGINE_REGISTERED, engineId, {
        engineName: registration.metadata.engineName,
        engineType: registration.metadata.engineType,
      }),
    );
  }

  /**
   * Unregister an engine
   */
  unregisterEngine(engineId: string): boolean {
    if (!this.storage.exists(engineId)) {
      this.logger.warn(`Engine ${engineId} not found for unregistration`);
      return false;
    }

    // Delete from storage
    const deleted = this.storage.delete(engineId);

    if (deleted) {
      // Log unregistration
      this.logger.logUnregistration(engineId);

      // Emit event
      this.eventEmitter.emit(
        createRegistryEvent(REGISTRY_EVENTS.ENGINE_DISABLED, engineId),
      );
    }

    return deleted;
  }

  /**
   * Update an engine's registration
   */
  updateEngine(engineId: string, updates: Partial<EngineRegistration>): boolean {
    const existing = this.storage.load(engineId);
    if (!existing) {
      this.logger.warn(`Engine ${engineId} not found for update`);
      return false;
    }

    // Merge updates
    const updated: EngineRegistration = {
      ...existing,
      ...updates,
      metadata: updates.metadata || existing.metadata,
      capabilities: updates.capabilities || existing.capabilities,
      performance: updates.performance || existing.performance,
      quality: updates.quality || existing.quality,
      health: updates.health || existing.health,
      updatedAt: new Date(),
    };

    // Save updated registration
    this.storage.save(engineId, updated);

    // Log update
    this.logger.logUpdate(engineId, updates);

    // Emit appropriate event
    if (updates.health && updates.health.status !== existing.health.status) {
      this.eventEmitter.emit(
        createRegistryEvent(REGISTRY_EVENTS.HEALTH_CHANGED, engineId, {
          oldStatus: existing.health.status,
          newStatus: updates.health.status,
        }),
      );
    } else if (updates.capabilities) {
      this.eventEmitter.emit(
        createRegistryEvent(REGISTRY_EVENTS.CAPABILITIES_CHANGED, engineId),
      );
    } else {
      this.eventEmitter.emit(
        createRegistryEvent(REGISTRY_EVENTS.ENGINE_UPDATED, engineId),
      );
    }

    return true;
  }

  /**
   * Get a specific engine
   */
  getEngine(engineId: string): EngineRegistration | undefined {
    return this.storage.load(engineId);
  }

  /**
   * Get all registered engines
   */
  getAllEngines(): readonly EngineRegistration[] {
    return this.storage.loadAll();
  }

  /**
   * Get only healthy engines
   */
  getHealthyEngines(): readonly EngineRegistration[] {
    return this.storage.loadAll().filter(
      (engine) =>
        engine.health.status === 'healthy' &&
        engine.metadata.enabled,
    );
  }

  /**
   * Get engines by capability category
   */
  getEnginesByCapability(category: CapabilityCategory): readonly EngineRegistration[] {
    return findEnginesByCapability(this.storage.loadAll(), category);
  }

  /**
   * Get engines that support a specific operation
   */
  getEnginesByOperation(operation: SupportedOperation): readonly EngineRegistration[] {
    return findEnginesByOperation(this.storage.loadAll(), operation);
  }

  /**
   * Get engines that support a specific format
   */
  getEnginesByFormat(format: FileFormat): readonly EngineRegistration[] {
    return findEnginesByFormat(this.storage.loadAll(), format);
  }

  /**
   * Get the best engine for a given operation
   */
  getBestEngine(
    operation: SupportedOperation,
    options?: RegistryQueryOptions,
  ): EngineRegistration | undefined {
    const queryOptions: RegistryQueryOptions = {
      ...options,
      operation,
    };
    return findBestEngine(this.storage.loadAll(), queryOptions);
  }

  /**
   * Get all supported formats across all engines
   */
  getSupportedFormats(): readonly FileFormat[] {
    return findSupportedFormats(this.storage.loadAll());
  }

  /**
   * Get all supported operations across all engines
   */
  getSupportedOperations(): readonly SupportedOperation[] {
    return findSupportedOperations(this.storage.loadAll());
  }

  /**
   * Search engines by query options
   */
  searchEngines(options: RegistryQueryOptions): readonly EngineRegistration[] {
    return filterEngines(this.storage.loadAll(), options);
  }

  /**
   * Get capability report
   */
  getCapabilityReport(): CapabilityReport {
    const engines = this.storage.loadAll();

    // Count by type
    const enginesByType: Record<string, number> = {};
    const enginesByHealth: Record<string, number> = {};
    const operationCoverage: Record<string, number> = {};
    const formatCoverage: Record<string, number> = {};

    for (const engine of engines) {
      // By type
      enginesByType[engine.metadata.engineType] =
        (enginesByType[engine.metadata.engineType] || 0) + 1;

      // By health
      enginesByHealth[engine.health.status] =
        (enginesByHealth[engine.health.status] || 0) + 1;

      // Operation coverage
      for (const op of engine.capabilities.supportedOperations) {
        operationCoverage[op] = (operationCoverage[op] || 0) + 1;
      }

      // Format coverage
      for (const fmt of engine.capabilities.supportedFormats) {
        formatCoverage[fmt] = (formatCoverage[fmt] || 0) + 1;
      }
    }

    return {
      totalEngines: engines.length,
      healthyEngines: engines.filter((e) => e.health.status === 'healthy').length,
      enginesByType: enginesByType as Record<string, number>,
      enginesByHealth: enginesByHealth as Record<string, number>,
      operationCoverage: operationCoverage as Record<string, number>,
      formatCoverage: formatCoverage as Record<string, number>,
      generatedAt: new Date(),
    };
  }

  /**
   * Subscribe to registry events
   */
  on(eventType: RegistryEventType, listener: RegistryEventListener): () => void {
    return this.eventEmitter.on(eventType, listener);
  }

  /**
   * Subscribe to all events
   */
  onAll(listener: RegistryEventListener): () => void {
    return this.eventEmitter.onAll(listener);
  }

  /**
   * Get logger instance
   */
  getLogger(): RegistryLogger {
    return this.logger;
  }

  /**
   * Enable or disable logging
   */
  setLoggingEnabled(enabled: boolean): void {
    this.logger.setEnabled(enabled);
  }

  /**
   * Get engine count
   */
  getEngineCount(): number {
    return this.storage.size;
  }

  /**
   * Check if engine exists
   */
  hasEngine(engineId: string): boolean {
    return this.storage.exists(engineId);
  }

  /**
   * Clear all engines
   */
  clear(): void {
    this.storage.clear();
    this.eventEmitter.clear();
    this.logger.clear();
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultRegistry: EngineRegistry | null = null;

export function getDefaultRegistry(): EngineRegistry {
  if (!defaultRegistry) {
    defaultRegistry = new EngineRegistry();
  }
  return defaultRegistry;
}

export function resetDefaultRegistry(): void {
  defaultRegistry = null;
}
