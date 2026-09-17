/**
 * Engine Registry Factory
 *
 * Factory for creating pre-configured registry instances.
 */

import { EngineRegistry } from './EngineRegistry';
import { EngineRegistryService } from './EngineRegistryService';
import { createEngineRegistration } from './EngineMetadata';
import {
  CLIENT_ENGINE_CAPABILITIES,
  LOCAL_OFFICE_CAPABILITIES,
  CLOUD_OFFICE_CAPABILITIES,
  ENTERPRISE_ENGINE_CAPABILITIES,
  OCR_ENGINE_CAPABILITIES,
  IMAGE_ENGINE_CAPABILITIES,
  AI_ENGINE_CAPABILITIES,
  PDF_EDITING_CAPABILITIES,
  SECURITY_ENGINE_CAPABILITIES,
  COMPARISON_ENGINE_CAPABILITIES,
} from './EngineCapabilities';

// ── Pre-configured Engine Definitions ───────────────────────────

const PREDEFINED_ENGINES = [
  {
    metadata: {
      engineId: 'client_engine',
      engineName: 'Client Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'client' as const,
      description: 'Browser-based conversion engine for client-side processing',
      enabled: true,
    },
    capabilities: CLIENT_ENGINE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'local_office_engine',
      engineName: 'Local Office Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'local' as const,
      description: 'LibreOffice-based conversion engine for high-fidelity rendering',
      enabled: true,
    },
    capabilities: LOCAL_OFFICE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'cloud_office_engine',
      engineName: 'Cloud Office Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'cloud' as const,
      description: 'Cloud-based conversion engine for complex documents',
      enabled: false, // Requires API key
    },
    capabilities: CLOUD_OFFICE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'enterprise_engine',
      engineName: 'Enterprise Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'enterprise' as const,
      description: 'Enterprise-grade conversion engine for mission-critical documents',
      enabled: false, // Requires license
    },
    capabilities: ENTERPRISE_ENGINE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'ocr_engine',
      engineName: 'OCR Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'ocr' as const,
      description: 'Optical Character Recognition engine for scanned documents',
      enabled: true,
    },
    capabilities: OCR_ENGINE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'image_engine',
      engineName: 'Image Processing Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'image' as const,
      description: 'Image processing engine for image-to-PDF conversion',
      enabled: true,
    },
    capabilities: IMAGE_ENGINE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'ai_engine',
      engineName: 'AI Processing Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'ai' as const,
      description: 'AI-powered engine for document analysis and translation',
      enabled: false, // Requires API key
    },
    capabilities: AI_ENGINE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'pdf_editing_engine',
      engineName: 'PDF Editing Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'pdf_editing' as const,
      description: 'PDF manipulation engine for editing and formatting',
      enabled: true,
    },
    capabilities: PDF_EDITING_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'security_engine',
      engineName: 'Security Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'security' as const,
      description: 'Security engine for encryption and digital signatures',
      enabled: true,
    },
    capabilities: SECURITY_ENGINE_CAPABILITIES,
  },
  {
    metadata: {
      engineId: 'comparison_engine',
      engineName: 'Comparison Engine',
      engineVersion: '1.0.0',
      vendor: 'PDFWorld',
      engineType: 'comparison' as const,
      description: 'Document comparison engine for diff analysis',
      enabled: true,
    },
    capabilities: COMPARISON_ENGINE_CAPABILITIES,
  },
];

// ── Engine Registry Factory ─────────────────────────────────────

export class EngineRegistryFactory {
  /**
   * Create empty registry
   */
  static createEmpty(): EngineRegistry {
    return new EngineRegistry();
  }

  /**
   * Create registry with default engines
   */
  static createWithDefaults(): EngineRegistry {
    const registry = new EngineRegistry();

    for (const engine of PREDEFINED_ENGINES) {
      const registration = createEngineRegistration({
        metadata: engine.metadata,
        capabilities: engine.capabilities,
      });
      registry.registerEngine(registration);
    }

    return registry;
  }

  /**
   * Create service with default engines
   */
  static createServiceWithDefaults(): EngineRegistryService {
    const registry = EngineRegistryFactory.createWithDefaults();
    return new EngineRegistryService(registry);
  }

  /**
   * Create registry with specific engines enabled
   */
  static createWithEnabledEngines(engineIds: string[]): EngineRegistry {
    const registry = new EngineRegistry();

    for (const engine of PREDEFINED_ENGINES) {
      const registration = createEngineRegistration({
        metadata: {
          ...engine.metadata,
          enabled: engineIds.includes(engine.metadata.engineId),
        },
        capabilities: engine.capabilities,
      });
      registry.registerEngine(registration);
    }

    return registry;
  }

  /**
   * Get list of all predefined engine IDs
   */
  static getPredefinedEngineIds(): readonly string[] {
    return PREDEFINED_ENGINES.map((e) => e.metadata.engineId);
  }

  /**
   * Get predefined engine metadata
   */
  static getPredefinedEngineMetadata(engineId: string) {
    return PREDEFINED_ENGINES.find((e) => e.metadata.engineId === engineId);
  }
}

// ── Quick Start Function ────────────────────────────────────────

export function createDefaultRegistry(): EngineRegistry {
  return EngineRegistryFactory.createWithDefaults();
}

export function createDefaultService(): EngineRegistryService {
  return EngineRegistryFactory.createServiceWithDefaults();
}
