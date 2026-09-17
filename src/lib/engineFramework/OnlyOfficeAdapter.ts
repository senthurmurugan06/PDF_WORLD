import { EngineAdapter } from './EngineAdapter';
import {
  IEngineConfiguration,
  IEngineCapability,
  IEngineHealth,
  IConversionRequest,
  IConversionResult,
  ConversionOperation,
} from './EngineTypes';

export class OnlyOfficeAdapter extends EngineAdapter {
  constructor(id: string, name: string, endpoint = 'http://localhost:8082') {
    super(id, name, 'onlyoffice');
    void endpoint;
  }

  protected async onInitialize(): Promise<void> {
    // Would connect to OnlyOffice server
  }

  protected async onShutdown(): Promise<void> {
    // Would disconnect from OnlyOffice server
  }

  protected async onHealthCheck(): Promise<Omit<IEngineHealth, 'lastHealthCheck' | 'uptime'>> {
    return {
      status: 'healthy',
      availability: 1,
      crashCount: 0,
      averageRuntime: 4500,
      successRate: 0.96,
      failureRate: 0.04,
      resourceUsage: 0.55,
    };
  }

  protected onGetCapabilities(): IEngineCapability {
    return {
      formats: ['docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt', 'odt', 'ods', 'odp', 'rtf', 'html', 'txt'],
      operations: [
        'word-to-pdf',
        'excel-to-pdf',
        'powerpoint-to-pdf',
        'pdf-to-word',
        'pdf-to-excel',
        'pdf-to-powerpoint',
      ],
      maxFileSize: 250 * 1024 * 1024,
      maxPages: 10000,
      maxResolution: 600,
      ocrSupport: false,
      passwordSupport: true,
      digitalSignatureSupport: true,
      pdfaSupport: true,
      fontEmbedding: true,
      metadataPreservation: true,
      accessibilitySupport: true,
      unicodeSupport: true,
    };
  }

  protected async onExecute(
    _request: IConversionRequest
  ): Promise<Omit<IConversionResult, 'conversionTime' | 'engineId'>> {
    // Would send conversion request to OnlyOffice server
    return {
      success: true,
      data: new Uint8Array(),
      mimeType: 'application/pdf',
      qualityScore: 0.93,
      similarityScore: 0.96,
      warnings: [],
    };
  }

  supportsOperation(operation: ConversionOperation): boolean {
    const capabilities = this.onGetCapabilities();
    return capabilities.operations.includes(operation);
  }
}

export function createOnlyOfficeAdapter(
  id: string,
  name: string,
  config: IEngineConfiguration
): OnlyOfficeAdapter {
  return new OnlyOfficeAdapter(id, name, config.endpoint);
}
