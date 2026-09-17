/**
 * Engine Registry Service
 *
 * Service layer providing high-level API for engine registry operations.
 */

import type {
  EngineRegistration,
  EngineMetadata,
  EngineCapabilities,
  RegistryQueryOptions,
  CapabilityReport,
  SupportedOperation,
  FileFormat,
  CapabilityCategory,
  RegistryEventType,
  RegistryEventListener,
} from './RegistryTypes';
import { EngineRegistry, getDefaultRegistry } from './EngineRegistry';
import { createEngineRegistration, validateEngineRegistration } from './EngineMetadata';

// ── Engine Registry Service ─────────────────────────────────────

export class EngineRegistryService {
  private registry: EngineRegistry;

  constructor(registry?: EngineRegistry) {
    this.registry = registry || getDefaultRegistry();
  }

  /**
   * Register a new engine with full metadata
   */
  registerEngine(params: {
    metadata: EngineMetadata;
    capabilities?: Partial<EngineCapabilities>;
    performance?: Record<string, unknown>;
    quality?: Record<string, unknown>;
  }): { success: boolean; errors: readonly string[] } {
    // Create registration with default capabilities if not provided
    const capabilities = params.capabilities || {
      supportedFormats: ['pdf'],
      supportedOperations: ['merge_pdf'],
    };

    const registration = createEngineRegistration({
      metadata: params.metadata,
      capabilities,
    });

    // Validate
    const errors = validateEngineRegistration(registration);
    if (errors.length > 0) {
      return { success: false, errors };
    }

    // Register
    this.registry.registerEngine(registration);
    return { success: true, errors: [] };
  }

  /**
   * Register a simple engine
   */
  registerSimpleEngine(params: {
    engineId: string;
    engineName: string;
    engineVersion: string;
    vendor: string;
    engineType: EngineMetadata['engineType'];
    description: string;
    supportedFormats: readonly FileFormat[];
    supportedOperations: readonly SupportedOperation[];
  }): void {
    const registration = createEngineRegistration({
      metadata: {
        engineId: params.engineId,
        engineName: params.engineName,
        engineVersion: params.engineVersion,
        vendor: params.vendor,
        engineType: params.engineType,
        description: params.description,
        enabled: true,
      },
      capabilities: {
        supportedFormats: params.supportedFormats,
        supportedOperations: params.supportedOperations,
      },
    });

    this.registry.registerEngine(registration);
  }

  /**
   * Unregister an engine
   */
  unregisterEngine(engineId: string): boolean {
    return this.registry.unregisterEngine(engineId);
  }

  /**
   * Update engine configuration
   */
  updateEngine(engineId: string, updates: Partial<EngineRegistration>): boolean {
    return this.registry.updateEngine(engineId, updates);
  }

  /**
   * Enable an engine
   */
  enableEngine(engineId: string): boolean {
    const existing = this.registry.getEngine(engineId);
    if (!existing) {
      return false;
    }

    return this.registry.updateEngine(engineId, {
      metadata: {
        ...existing.metadata,
        enabled: true,
      },
    });
  }

  /**
   * Disable an engine
   */
  disableEngine(engineId: string): boolean {
    const existing = this.registry.getEngine(engineId);
    if (!existing) {
      return false;
    }

    return this.registry.updateEngine(engineId, {
      metadata: {
        ...existing.metadata,
        enabled: false,
      },
    });
  }

  /**
   * Get engine by ID
   */
  getEngine(engineId: string): EngineRegistration | undefined {
    return this.registry.getEngine(engineId);
  }

  /**
   * Get all engines
   */
  getAllEngines(): readonly EngineRegistration[] {
    return this.registry.getAllEngines();
  }

  /**
   * Get healthy engines
   */
  getHealthyEngines(): readonly EngineRegistration[] {
    return this.registry.getHealthyEngines();
  }

  /**
   * Find best engine for operation
   */
  findBestEngine(
    operation: SupportedOperation,
    options?: RegistryQueryOptions,
  ): EngineRegistration | undefined {
    return this.registry.getBestEngine(operation, options);
  }

  /**
   * Find engines by operation
   */
  findEnginesByOperation(operation: SupportedOperation): readonly EngineRegistration[] {
    return this.registry.getEnginesByOperation(operation);
  }

  /**
   * Find engines by format
   */
  findEnginesByFormat(format: FileFormat): readonly EngineRegistration[] {
    return this.registry.getEnginesByFormat(format);
  }

  /**
   * Find engines by capability
   */
  findEnginesByCapability(capability: CapabilityCategory): readonly EngineRegistration[] {
    return this.registry.getEnginesByCapability(capability);
  }

  /**
   * Search engines
   */
  searchEngines(options: RegistryQueryOptions): readonly EngineRegistration[] {
    return this.registry.searchEngines(options);
  }

  /**
   * Get supported formats
   */
  getSupportedFormats(): readonly FileFormat[] {
    return this.registry.getSupportedFormats();
  }

  /**
   * Get supported operations
   */
  getSupportedOperations(): readonly SupportedOperation[] {
    return this.registry.getSupportedOperations();
  }

  /**
   * Get capability report
   */
  getCapabilityReport(): CapabilityReport {
    return this.registry.getCapabilityReport();
  }

  /**
   * Check if operation is supported
   */
  isOperationSupported(operation: SupportedOperation): boolean {
    return this.registry.getEnginesByOperation(operation).length > 0;
  }

  /**
   * Check if format is supported
   */
  isFormatSupported(format: FileFormat): boolean {
    return this.registry.getEnginesByFormat(format).length > 0;
  }

  /**
   * Get engine count
   */
  getEngineCount(): number {
    return this.registry.getEngineCount();
  }

  /**
   * Check if engine exists
   */
  hasEngine(engineId: string): boolean {
    return this.registry.hasEngine(engineId);
  }

  /**
   * Subscribe to events
   */
  on(eventType: RegistryEventType, listener: RegistryEventListener): () => void {
    return this.registry.on(eventType, listener);
  }

  /**
   * Subscribe to all events
   */
  onAll(listener: RegistryEventListener): () => void {
    return this.registry.onAll(listener);
  }

  /**
   * Enable logging
   */
  setLoggingEnabled(enabled: boolean): void {
    this.registry.setLoggingEnabled(enabled);
  }

  /**
   * Clear registry
   */
  clear(): void {
    this.registry.clear();
  }
}

// ── Singleton Instance ──────────────────────────────────────────

let defaultService: EngineRegistryService | null = null;

export function getDefaultService(): EngineRegistryService {
  if (!defaultService) {
    defaultService = new EngineRegistryService();
  }
  return defaultService;
}

export function resetDefaultService(): void {
  defaultService = null;
}
