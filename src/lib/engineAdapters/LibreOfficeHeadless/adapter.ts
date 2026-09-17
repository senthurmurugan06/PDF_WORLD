/**
 * LibreOffice Headless Adapter
 *
 * Production-ready adapter for converting Office documents (DOCX, PPTX, XLSX)
 * to PDF using LibreOffice in headless mode.
 *
 * This adapter extends the EngineAdapter framework and integrates with the
 * existing PDFWorld conversion pipeline.
 *
 * Architecture:
 *   Office File → LibreOfficeHeadlessExecutor → PDF → PdfQualityValidator → Result
 *
 * Security:
 * - Isolated temp directories per conversion
 * - Path traversal prevention
 * - No shell execution (child_process.execFile)
 * - Process timeout enforcement
 * - Automatic temp file cleanup
 * - No server filesystem paths exposed to clients
 */

import { EngineAdapter } from '../../engineFramework/EngineAdapter';
import type {
  IEngineCapability,
  IEngineHealth,
  IConversionRequest,
  IConversionResult,
  ConversionOperation,
  IEngineConfiguration,
} from '../../engineFramework/EngineTypes';
import { LibreOfficeHeadlessExecutor } from './executor';
import { PdfQualityValidator } from './validator';
import { mergeHeadlessConfig, type LibreOfficeHeadlessConfig } from './config';
import type { PdfValidationResult, ConversionLogEntry } from './types';
import { randomUUID } from 'crypto';

export interface LibreOfficeHeadlessAdapterOptions {
  /** Custom configuration overrides */
  config?: Partial<LibreOfficeHeadlessConfig>;

  /** Enable verbose logging */
  verbose?: boolean;
}

export class LibreOfficeHeadlessAdapter extends EngineAdapter {
  private loConfig: LibreOfficeHeadlessConfig;
  private executor: LibreOfficeHeadlessExecutor;
  private validator: PdfQualityValidator;
  private conversionLogs: ConversionLogEntry[] = [];
  private maxLogs = 1000;
  private verbose: boolean;

  constructor(
    id: string,
    name: string,
    options?: LibreOfficeHeadlessAdapterOptions
  ) {
    super(id, name, 'libreoffice');
    this.loConfig = mergeHeadlessConfig(options?.config);
    this.executor = new LibreOfficeHeadlessExecutor(this.loConfig);
    this.validator = new PdfQualityValidator();
    this.verbose = options?.verbose ?? false;
  }

  // ── EngineAdapter Implementation ──────────────────────────────

  protected async onInitialize(): Promise<void> {
    // Check LibreOffice availability
    const availability = await this.executor.checkAvailability();
    if (!availability.available) {
      throw new Error(
        `LibreOffice is not available at: ${this.loConfig.binaryPath}. ` +
        `Please install LibreOffice or configure the correct binary path.`
      );
    }

    if (this.verbose) {
      console.log(
        `[LibreOfficeHeadless] Initialized with LibreOffice ${availability.version} ` +
        `(build: ${availability.buildId})`
      );
    }

    // Ensure temp directory exists
    const fs = await import('fs');
    fs.mkdirSync(this.loConfig.tempDir, { recursive: true });
  }

  protected async onShutdown(): Promise<void> {
    // Cancel any active conversions
    this.executor.cancelAll();

    if (this.verbose) {
      console.log('[LibreOfficeHeadless] Shut down');
    }
  }

  protected async onHealthCheck(): Promise<Omit<IEngineHealth, 'lastHealthCheck' | 'uptime'>> {
    const availability = await this.executor.checkAvailability();

    return {
      status: availability.available ? 'healthy' : 'unhealthy',
      availability: availability.available ? 1 : 0,
      crashCount: 0,
      averageRuntime: this.conversionLogs.length > 0
        ? this.conversionLogs.reduce((sum, log) => sum + log.duration, 0) / this.conversionLogs.length
        : 0,
      successRate: this.conversionLogs.length > 0
        ? this.conversionLogs.filter(l => l.validationStatus === 'passed').length / this.conversionLogs.length
        : 0,
      failureRate: this.conversionLogs.length > 0
        ? this.conversionLogs.filter(l => l.validationStatus === 'failed').length / this.conversionLogs.length
        : 0,
      resourceUsage: this.executor.getActiveCount() / this.loConfig.maxConcurrent,
    };
  }

  protected onGetCapabilities(): IEngineCapability {
    return {
      formats: [
        'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt',
        'rtf', 'odt', 'ods', 'odp', 'txt', 'html', 'csv',
        'odf', 'wpd', 'wps', 'xml', 'json', 'markdown',
      ],
      operations: [
        'word-to-pdf',
        'excel-to-pdf',
        'powerpoint-to-pdf',
        'odf-to-pdf',
        'rtf-to-pdf',
        'html-to-pdf',
        'csv-to-pdf',
      ],
      maxFileSize: this.loConfig.maxFileSize,
      maxPages: 10000,
      maxResolution: 300,
      ocrSupport: false,
      passwordSupport: false,
      digitalSignatureSupport: false,
      pdfaSupport: this.loConfig.enablePdfA,
      fontEmbedding: true,
      metadataPreservation: true,
      accessibilitySupport: true,
      unicodeSupport: true,
    };
  }

  protected async onExecute(
    request: IConversionRequest
  ): Promise<Omit<IConversionResult, 'conversionTime' | 'engineId'>> {
    const conversionId = randomUUID();
    const startTime = Date.now();

    // Convert input data to Buffer
    const inputBuffer = this.dataToBuffer(request.data);
    const inputFilename = request.fileName || this.getDefaultFilename(request.inputFormat);

    if (inputBuffer.length > this.loConfig.maxFileSize) {
      throw new Error(
        `File size ${inputBuffer.length} exceeds maximum ${this.loConfig.maxFileSize}`
      );
    }

    // Diagnostic logging for PPTX
    if (request.inputFormat === 'powerpoint-to-pdf' || inputFilename.endsWith('.pptx')) {
      const pptxDiags = this.extractPptxDiagnostics(inputBuffer);
      console.log(`[LibreOfficeHeadless] PPTX Diagnostics ${conversionId}:`, JSON.stringify(pptxDiags));
    }

    // Diagnostic logging for XLSX
    if (request.inputFormat === 'excel-to-pdf' || inputFilename.endsWith('.xlsx')) {
      const xlsxDiags = this.extractXlsxDiagnostics(inputBuffer);
      console.log(`[LibreOfficeHeadless] XLSX Diagnostics ${conversionId}:`, JSON.stringify(xlsxDiags));
    }

    // Execute LibreOffice conversion
    const execResult = await this.executor.convertToPdf(
      inputBuffer,
      inputFilename,
      conversionId
    );

    if (!execResult.success || !execResult.outputPath) {
      throw new Error(
        `LibreOffice conversion failed (exit code: ${execResult.exitCode}): ${execResult.stderr}`
      );
    }

    // Read the output PDF
    const fs = await import('fs');
    const outputBuffer = await fs.promises.readFile(execResult.outputPath);

    // Validate the output PDF
    const validation = await this.validator.validatePdf(outputBuffer, inputFilename);

    if (!validation.valid) {
      throw new Error(
        `PDF validation failed: ${validation.errors.join('; ')}`
      );
    }

    // Create conversion log entry
    const availability = await this.executor.checkAvailability();
    const log = this.validator.createLogEntry(
      conversionId,
      request.inputFormat,
      inputBuffer.length,
      outputBuffer,
      validation,
      Date.now() - startTime,
      availability.version
    );

    // Store log entry
    this.conversionLogs.push(log);
    if (this.conversionLogs.length > this.maxLogs) {
      this.conversionLogs.shift();
    }

    if (this.verbose) {
      console.log(
        `[LibreOfficeHeadless] Conversion ${conversionId} completed: ` +
        `${validation.pageCount} pages, score: ${validation.qualityScore}, ` +
        `blank pages: ${validation.blankPages.length}`
      );
    }

    return {
      success: true,
      data: new Uint8Array(outputBuffer),
      mimeType: 'application/pdf',
      fileName: this.getOutputFilename(inputFilename),
      qualityScore: validation.qualityScore,
      warnings: validation.warnings,
      metadata: {
        conversionId,
        pageCount: validation.pageCount,
        blankPages: validation.blankPages,
        engineVersion: availability.version,
        validationStatus: validation.valid ? 'passed' : 'failed',
      },
    };
  }

  /**
   * Extract PPTX diagnostics from the source file.
   */
  private extractPptxDiagnostics(buffer: Buffer): Record<string, unknown> {
    try {
      const AdmZip = require('adm-zip');
      const zip = new AdmZip(buffer);
      
      // Read presentation.xml for slide dimensions
      const presentationXml = zip.getEntry('ppt/presentation.xml')?.getData()?.toString() || '';
      const cxMatch = presentationXml.match(/cx="(\d+)"/);
      const cyMatch = presentationXml.match(/cy="(\d+)"/);
      
      // Convert EMU to inches (1 inch = 914400 EMU)
      const slideWidthEmu = cxMatch ? parseInt(cxMatch[1]) : 0;
      const slideHeightEmu = cyMatch ? parseInt(cyMatch[1]) : 0;
      const slideWidthInches = slideWidthEmu / 914400;
      const slideHeightInches = slideHeightEmu / 914400;
      
      // Count slides
      const slideFiles = zip.getEntries().filter((e: any) => e.entryName.startsWith('ppt/slides/slide') && e.entryName.endsWith('.xml'));
      
      // Check for images
      const imageFiles = zip.getEntries().filter((e: any) => e.entryName.startsWith('ppt/media/'));
      
      // Check for charts
      const chartFiles = zip.getEntries().filter((e: any) => e.entryName.startsWith('ppt/charts/'));
      
      return {
        slideCount: slideFiles.length,
        slideWidth: `${slideWidthInches.toFixed(2)}"`,
        slideHeight: `${slideHeightInches.toFixed(2)}"`,
        imageCount: imageFiles.length,
        chartCount: chartFiles.length,
      };
    } catch {
      return { error: 'Failed to parse PPTX' };
    }
  }

  /**
   * Extract XLSX diagnostics from the source file.
   */
  private extractXlsxDiagnostics(buffer: Buffer): Record<string, unknown> {
    try {
      const AdmZip = require('adm-zip');
      const zip = new AdmZip(buffer);
      
      // Read workbook.xml for sheet count
      const workbookXml = zip.getEntry('xl/workbook.xml')?.getData()?.toString() || '';
      const sheetMatches = workbookXml.match(/<sheet/g);
      const sheetCount = sheetMatches ? sheetMatches.length : 0;
      
      // Read sheet1.xml for print settings
      const sheet1Xml = zip.getEntry('xl/worksheets/sheet1.xml')?.getData()?.toString() || '';
      
      // Extract print settings
      const paperSizeMatch = sheet1Xml.match(/paperSize="(\d+)"/);
      const orientationMatch = sheet1Xml.match(/orientation="(\w+)"/);
      const scaleMatch = sheet1Xml.match(/scale="(\d+)"/);
      const fitToWidthMatch = sheet1Xml.match(/fitToWidth="(\d+)"/);
      const fitToHeightMatch = sheet1Xml.match(/fitToHeight="(\d+)"/);
      
      // Paper size mapping
      const paperSizes: Record<number, string> = {
        1: 'Letter', 2: 'Letter Small', 3: 'Tabloid', 4: 'Ledger',
        5: 'Legal', 6: 'Statement', 7: 'Executive', 8: 'A3',
        9: 'A4', 10: 'A4 Small', 11: 'A5', 12: 'B4', 13: 'B5',
        14: 'Folio', 15: 'Quarto', 16: '10x14',
      };
      
      const paperSizeNum = paperSizeMatch ? parseInt(paperSizeMatch[1]) : 0;
      
      return {
        sheetCount,
        paperSize: paperSizes[paperSizeNum] || `Unknown (${paperSizeNum})`,
        orientation: orientationMatch?.[1] || 'portrait',
        scale: scaleMatch ? parseInt(scaleMatch[1]) : 100,
        fitToWidth: fitToWidthMatch ? parseInt(fitToWidthMatch[1]) : 1,
        fitToHeight: fitToHeightMatch ? parseInt(fitToHeightMatch[1]) : 1,
      };
    } catch {
      return { error: 'Failed to parse XLSX' };
    }
  }

  // ── Public Methods ────────────────────────────────────────────

  /**
   * Get recent conversion logs.
   */
  getConversionLogs(limit?: number): readonly ConversionLogEntry[] {
    if (limit) {
      return this.conversionLogs.slice(-limit);
    }
    return [...this.conversionLogs];
  }

  /**
   * Get a specific conversion log by ID.
   */
  getConversionLog(conversionId: string): ConversionLogEntry | undefined {
    return this.conversionLogs.find(log => log.conversionId === conversionId);
  }

  /**
   * Get the PDF validation config.
   */
  getValidationConfig() {
    return { ...this.loConfig };
  }

  // ── Private Helpers ───────────────────────────────────────────

  private dataToBuffer(data: ArrayBuffer | Uint8Array | string): Buffer {
    if (data instanceof ArrayBuffer) {
      return Buffer.from(data);
    }
    if (data instanceof Uint8Array) {
      return Buffer.from(data);
    }
    if (typeof data === 'string') {
      return Buffer.from(data, 'base64');
    }
    throw new Error('Unsupported data type');
  }

  private getDefaultFilename(inputFormat: string): string {
    const formatMap: Record<string, string> = {
      'word-to-pdf': 'document.docx',
      'excel-to-pdf': 'spreadsheet.xlsx',
      'powerpoint-to-pdf': 'presentation.pptx',
      'odf-to-pdf': 'document.odt',
      'rtf-to-pdf': 'document.rtf',
      'html-to-pdf': 'document.html',
      'csv-to-pdf': 'data.csv',
    };
    return formatMap[inputFormat] || 'document.docx';
  }

  private getOutputFilename(inputFilename: string): string {
    const baseName = inputFilename.replace(/\.[^.]+$/, '');
    return `${baseName}.pdf`;
  }
}

/**
 * Factory function to create a LibreOffice headless adapter.
 */
export function createLibreOfficeHeadlessAdapter(
  options?: LibreOfficeHeadlessAdapterOptions
): LibreOfficeHeadlessAdapter {
  return new LibreOfficeHeadlessAdapter(
    'libreoffice-headless',
    'LibreOffice Headless',
    options
  );
}
