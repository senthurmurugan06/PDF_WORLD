// ============================================================
// LibreOffice Capabilities
// Capability discovery and reporting
// ============================================================

import type { IEngineCapability, ConversionOperation } from '../../engineFramework/EngineTypes';
import type { LibreOfficeClient } from './LibreOfficeClient';
import type {
  LibreOfficeInputFormat,
  LibreOfficeOutputFormat,
  LibreOfficeVersionResponse,
  LibreOfficeMetricsResponse,
} from './LibreOfficeTypes';

export class LibreOfficeCapabilities {
  private client: LibreOfficeClient;
  private cachedCapabilities: IEngineCapability | null = null;
  private versionInfo: LibreOfficeVersionResponse | null = null;
  private serverMetrics: LibreOfficeMetricsResponse | null = null;

  constructor(client: LibreOfficeClient) {
    this.client = client;
  }

  async discover(): Promise<IEngineCapability> {
    try {
      const [version, metrics] = await Promise.all([
        this.client.getVersion().catch(() => null),
        this.client.getMetrics().catch(() => null),
      ]);

      this.versionInfo = version;
      this.serverMetrics = metrics;

      this.cachedCapabilities = this.buildCapabilities(metrics);
      return this.cachedCapabilities;
    } catch {
      this.cachedCapabilities = this.buildCapabilities(null);
      return this.cachedCapabilities;
    }
  }

  getCached(): IEngineCapability | null {
    return this.cachedCapabilities;
  }

  getVersion(): LibreOfficeVersionResponse | null {
    return this.versionInfo;
  }

  getServerMetrics(): LibreOfficeMetricsResponse | null {
    return this.serverMetrics;
  }

  private buildCapabilities(_metrics: LibreOfficeMetricsResponse | null): IEngineCapability {
    const config = this.client.getConfig();

    return {
      formats: [...config.supportedInputFormats],
      operations: this.buildOperations(config.supportedInputFormats, config.supportedOutputFormats),
      maxFileSize: config.maxFileSize,
      maxPages: 10000,
      maxResolution: 600,
      ocrSupport: false,
      passwordSupport: true,
      digitalSignatureSupport: true,
      pdfaSupport: config.supportedOutputFormats.includes('pdf/a'),
      fontEmbedding: true,
      metadataPreservation: true,
      accessibilitySupport: true,
      unicodeSupport: true,
    };
  }

  private buildOperations(
    inputs: readonly LibreOfficeInputFormat[],
    outputs: readonly LibreOfficeOutputFormat[]
  ): ConversionOperation[] {
    const operations: ConversionOperation[] = [];

    const officeFormats = inputs.filter(f =>
      ['docx', 'doc', 'pptx', 'ppt', 'xlsx', 'xls'].includes(f)
    );

    if (officeFormats.some(f => ['docx', 'doc'].includes(f))) {
      operations.push('word-to-pdf');
    }
    if (officeFormats.some(f => ['xlsx', 'xls'].includes(f))) {
      operations.push('excel-to-pdf');
    }
    if (officeFormats.some(f => ['pptx', 'ppt'].includes(f))) {
      operations.push('powerpoint-to-pdf');
    }

    if (inputs.includes('odt') || inputs.includes('ods') || inputs.includes('odp')) {
      operations.push('odf-to-pdf' as ConversionOperation);
    }
    if (inputs.includes('rtf')) {
      operations.push('rtf-to-pdf' as ConversionOperation);
    }
    if (inputs.includes('html')) {
      operations.push('html-to-pdf' as ConversionOperation);
    }
    if (inputs.includes('csv')) {
      operations.push('csv-to-pdf' as ConversionOperation);
    }

    if (outputs.includes('png') || outputs.includes('jpeg')) {
      operations.push('pdf-to-images');
    }

    return operations;
  }
}
