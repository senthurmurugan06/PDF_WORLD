import { EngineAdapter } from './EngineAdapter';
import {
  IEngineConfiguration,
  IEngineCapability,
  IEngineHealth,
  IConversionRequest,
  IConversionResult,
  ConversionOperation,
} from './EngineTypes';

export class BrowserAdapter extends EngineAdapter {
  constructor(id: string, name: string) {
    super(id, name, 'browser');
  }

  protected async onInitialize(): Promise<void> {
    // Browser engines (pdf-lib, pdfjs-dist) are always available
  }

  protected async onShutdown(): Promise<void> {
    // No cleanup needed for browser engines
  }

  protected async onHealthCheck(): Promise<Omit<IEngineHealth, 'lastHealthCheck' | 'uptime'>> {
    return {
      status: 'healthy',
      availability: 1,
      crashCount: 0,
      averageRuntime: 0,
      successRate: 1,
      failureRate: 0,
      resourceUsage: 0.3,
    };
  }

  protected onGetCapabilities(): IEngineCapability {
    return {
      formats: ['pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff'],
      operations: [
        'pdf-to-images',
        'images-to-pdf',
        'compression',
        'repair',
        'security',
      ],
      maxFileSize: 50 * 1024 * 1024,
      maxPages: 1000,
      maxResolution: 300,
      ocrSupport: false,
      passwordSupport: true,
      digitalSignatureSupport: false,
      pdfaSupport: false,
      fontEmbedding: true,
      metadataPreservation: true,
      accessibilitySupport: false,
      unicodeSupport: true,
    };
  }

  protected async onExecute(
    _request: IConversionRequest
  ): Promise<Omit<IConversionResult, 'conversionTime' | 'engineId'>> {
    // Browser-based conversion would be implemented here
    // This is a placeholder for the adapter pattern
    return {
      success: true,
      data: new Uint8Array(),
      mimeType: 'application/pdf',
      qualityScore: 0.85,
      similarityScore: 0.9,
      warnings: [],
    };
  }

  supportsOperation(operation: ConversionOperation): boolean {
    const capabilities = this.onGetCapabilities();
    return capabilities.operations.includes(operation);
  }
}

export function createBrowserAdapter(
  id: string,
  name: string,
  _config: IEngineConfiguration
): BrowserAdapter {
  return new BrowserAdapter(id, name);
}
