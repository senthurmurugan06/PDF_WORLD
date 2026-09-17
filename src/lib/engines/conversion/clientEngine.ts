/**
 * Client Engine - Browser-based Conversion Implementation
 *
 * This engine delegates to the existing high-quality conversion engines:
 * - wordToPdfEngine.ts for Word to PDF
 * - spreadsheetConversionEngine.ts for Excel to PDF
 * - presentationEngine.ts for PowerPoint to PDF
 * - pdfWordConversionEngine.ts for PDF to Word
 * - pdfPresentationConversionEngine.ts for PDF to PowerPoint
 * - spreadsheetExtractionEngine.ts for PDF to Excel
 *
 * Provides full-fidelity conversion using dedicated engines.
 */

import type {
  DocumentConversionEngine,
  EngineCapabilities,
  WordToPdfOptions,
  ExcelToPdfOptions,
  PowerPointToPdfOptions,
  PdfToWordOptions,
  PdfToPowerPointOptions,
  PdfToExcelOptions,
  ConversionValidationResult,
  ConversionValidationError,
  ConversionValidationWarning,
  ConversionPreview,
  ConversionProgressCallback,
} from './conversionEngine';

import type { ConversionResult } from '../../converters';

/**
 * Client-side conversion engine implementation
 *
 * Uses existing high-quality conversion engines for full fidelity.
 */
export class ClientConversionEngine implements DocumentConversionEngine {
  readonly type = 'client' as const;
  readonly name = 'Client Engine';
  readonly version = '1.0.0';
  readonly capabilities: EngineCapabilities = {
    wordToPdf: true,
    excelToPdf: true,
    powerPointToPdf: true,
    pdfToWord: true,
    pdfToPowerPoint: true,
    pdfToExcel: true,
    fontEmbedding: true,
    layoutPreservation: true,
    highFidelity: true,
    offlineSupport: true,
  };

  private abortController: AbortController | null = null;
  private onProgress?: ConversionProgressCallback;

  /**
   * Check if engine is available
   */
  async isAvailable(): Promise<boolean> {
    return true;
  }

  /**
   * Convert Word document to PDF
   * Delegates to wordToPdfEngine.ts for high-fidelity conversion
   */
  async convertWordToPdf(
    file: File,
    options?: WordToPdfOptions,
  ): Promise<ConversionResult> {
    this.abortController = new AbortController();
    this.onProgress = options?.onProgress;

    try {
      this.onProgress?.(10, 'Loading Word conversion engine');

      // Dynamic import for code splitting
      const { convertWordToPdf } = await import('../../wordToPdfEngine');

      this.onProgress?.(30, 'Converting Word to PDF');

      const blob = await convertWordToPdf(file, {
        pageSize: (options?.paperSize as 'a4' | 'letter' | 'legal') || 'letter',
        orientation: 'portrait',
        margins: options?.margins || { top: 72, right: 72, bottom: 72, left: 72 },
        preserveColors: true,
      });

      this.onProgress?.(100, 'Complete');

      return {
        blob,
        filename: file.name.replace(/\.[^/.]+$/, '.pdf'),
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Conversion cancelled');
      }
      throw new Error(
        `Word to PDF conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Convert Excel workbook to PDF
   * Delegates to spreadsheetConversionEngine.ts for high-fidelity conversion
   */
  async convertExcelToPdf(
    file: File,
    options?: ExcelToPdfOptions,
  ): Promise<ConversionResult> {
    this.abortController = new AbortController();
    this.onProgress = options?.onProgress;

    try {
      this.onProgress?.(10, 'Loading Excel conversion engine');

      // Dynamic import for code splitting
      const { createSpreadsheetEngine } = await import('../../spreadsheetConversionEngine');

      const engine = createSpreadsheetEngine();

      this.onProgress?.(20, 'Loading workbook');

      // Load the workbook
      const workbookData = await engine.loadWorkbook(file);

      this.onProgress?.(40, 'Converting to PDF');

      // Get all sheet indices
      const sheetIndices = workbookData.worksheets.map((_, i) => i);

      // Convert workbook to PDF using proper ConversionSettings
      const blob = await engine.convertWorkbookToPDF(
        sheetIndices,
        {
          pageSize: (options?.paperSize as 'auto' | 'a4' | 'letter' | 'legal' | 'a3' | 'a5' | 'tabloid') || 'a4',
          customPageSize: { width: 0, height: 0 },
          orientation: options?.orientation || 'landscape',
          margins: {
            preset: 'normal',
            customTop: 36,
            customRight: 36,
            customBottom: 36,
            customLeft: 36,
          },
          scaling: options?.fitToPage ? 'fitSheet' : 'actualSize',
          customScalePercent: 100,
          printOptions: {
            respectPrintArea: true,
            showGridlines: options?.showGridlines ?? true,
            printRowHeaders: false,
            printColumnHeaders: options?.showHeaders ?? false,
            repeatHeaderRow: options?.repeatingRows ? true : false,
            repeatFirstColumn: options?.repeatingColumns ? true : false,
            printComments: false,
            includeHiddenSheets: false,
          },
          preserveOptions: {
            hyperlinks: true,
            charts: true,
            images: true,
            cellColors: true,
            conditionalFormatting: true,
            mergedCells: true,
          },
          advancedOptions: {
            ignoreBlankPages: true,
            compressImages: false,
            optimizePdfSize: false,
            highQuality: true,
            embedFonts: false,
            passwordProtect: false,
            outputPassword: '',
            watermark: '',
          },
          outputMode: 'singlePdf',
          metadata: { title: file.name, author: '', subject: '', keywords: '', creator: 'PDFWorld' },
        },
        (progress, stage) => {
          this.onProgress?.(40 + progress * 0.5, stage);
        },
        this.abortController.signal,
      );

      this.onProgress?.(90, 'Finalizing');

      this.onProgress?.(100, 'Complete');

      engine.dispose();

      return {
        blob,
        filename: file.name.replace(/\.[^/.]+$/, '.pdf'),
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Conversion cancelled');
      }
      throw new Error(
        `Excel to PDF conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Convert PowerPoint presentation to PDF
   * Delegates to presentationEngine.ts for high-fidelity conversion
   */
  async convertPowerPointToPdf(
    file: File,
    options?: PowerPointToPdfOptions,
  ): Promise<ConversionResult> {
    this.abortController = new AbortController();
    this.onProgress = options?.onProgress;

    try {
      this.onProgress?.(10, 'Loading PowerPoint conversion engine');

      // Dynamic import for code splitting
      const { createPresentationEngine } = await import('../../presentationEngine');

      const engine = createPresentationEngine();

      this.onProgress?.(20, 'Loading presentation');

      // Load the presentation
      await engine.loadPresentation(file);

      this.onProgress?.(40, 'Converting to PDF');

      // Convert to PDF using proper ConversionSettings
      const blob = await engine.convertToPDF(
        {
          pageSize: 'letter',
          customPageSize: { width: 0, height: 0 },
          orientation: 'landscape',
          margins: { preset: 'medium', customTop: 36, customRight: 36, customBottom: 36, customLeft: 36 },
          scaling: options?.fitToPage ? 'fitPage' : 'maintainAspect',
          quality: { preset: 'high', imageCompression: 0.85, embedFonts: false, preserveVector: true, preserveHyperlinks: true },
          outputMode: 'singlePdf',
          metadata: { title: file.name, author: '', subject: '', keywords: '', creator: 'PDFWorld' },
        },
        (progress, stage) => {
          this.onProgress?.(40 + progress * 0.5, stage);
        },
        this.abortController.signal,
      );

      this.onProgress?.(90, 'Finalizing');

      this.onProgress?.(100, 'Complete');

      engine.dispose();

      return {
        blob,
        filename: file.name.replace(/\.[^/.]+$/, '.pdf'),
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Conversion cancelled');
      }
      throw new Error(
        `PowerPoint to PDF conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Convert PDF to Word document
   * Delegates to pdfWordConversionEngine.ts for full-fidelity conversion
   */
  async convertPdfToWord(
    file: File,
    options?: PdfToWordOptions,
  ): Promise<ConversionResult> {
    this.abortController = new AbortController();
    this.onProgress = options?.onProgress;

    try {
      this.onProgress?.(10, 'Loading PDF to Word engine');

      // Dynamic import for code splitting
      const { createPdfWordConversionEngine } = await import('../../pdfWordConversionEngine');

      const engine = createPdfWordConversionEngine();

      this.onProgress?.(20, 'Loading PDF');

      // Load the PDF
      await engine.loadPdf(file);

      this.onProgress?.(30, 'Analyzing document');

      // Analyze all pages (get page count first)
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pageIndices = Array.from({ length: pdf.numPages }, (_, i) => i);

      // Convert to Word
      const result = await engine.convertToWord(
        file,
        pageIndices,
        {
          outputFormat: 'docx',
          conversionMode: options?.useOcr ? 'ocr' : 'standard',
          layoutMode: 'preserve',
          pageSelection: 'all',
          customPageRange: '',
          ocrLanguage: (options?.ocrLanguage as 'eng' | 'spa' | 'fra' | 'deu' | 'ita' | 'por' | 'zho' | 'jpn' | 'kor' | 'ara' | 'hin' | 'rus') || 'eng',
          ocrQuality: 'accurate',
          preserveTables: options?.extractTables ?? true,
          preserveImages: options?.extractImages ?? true,
          preserveLists: true,
          preserveHyperlinks: true,
          preserveHeadersFooters: true,
          preserveMetadata: true,
        },
        file.name.replace(/\.[^/.]+$/, '.docx'),
        undefined,
        (progress, stage) => {
          this.onProgress?.(30 + progress * 0.6, stage);
        },
      );

      this.onProgress?.(100, 'Complete');

      engine.dispose();

      return {
        blob: result.blob,
        filename: file.name.replace(/\.[^/.]+$/, '.docx'),
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Conversion cancelled');
      }
      throw new Error(
        `PDF to Word conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Convert PDF to PowerPoint presentation
   * Delegates to pdfPresentationConversionEngine.ts for full-fidelity conversion
   */
  async convertPdfToPowerPoint(
    file: File,
    options?: PdfToPowerPointOptions,
  ): Promise<ConversionResult> {
    this.abortController = new AbortController();
    this.onProgress = options?.onProgress;

    try {
      this.onProgress?.(10, 'Loading PDF to PowerPoint engine');

      // Dynamic import for code splitting
      const { createPdfPresentationConversionEngine } = await import('../../pdfPresentationConversionEngine');

      const engine = createPdfPresentationConversionEngine();

      this.onProgress?.(20, 'Loading PDF');

      // Load the PDF
      await engine.loadPdf(file);

      this.onProgress?.(30, 'Analyzing document');

      // Get page count for page indices
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pageIndices = Array.from({ length: pdf.numPages }, (_, i) => i);

      // Convert to PowerPoint
      const result = await engine.convertToPresentation(
        file,
        pageIndices,
        {
          outputFormat: 'pptx',
          conversionMode: 'standard',
          layoutMode: 'preserve',
          slideSize: 'widescreen',
          slideLayout: 'onePerPage',
          slideOrientation: 'landscape',
          customWidth: 13.33,
          customHeight: 7.5,
          pageSelection: 'all',
          customPageRange: '',
          ocrLanguage: 'eng',
          ocrQuality: 'accurate',
          preserveTables: options?.extractTables ?? true,
          preserveImages: options?.extractImages ?? true,
          preserveLists: true,
          preserveHyperlinks: true,
          preserveHeadersFooters: true,
          preserveMetadata: true,
          backgroundColor: '#FFFFFF',
        },
        file.name.replace(/\.[^/.]+$/, '.pptx'),
        undefined,
        (progress, stage) => {
          this.onProgress?.(30 + progress * 0.6, stage);
        },
      );

      this.onProgress?.(100, 'Complete');

      engine.dispose();

      return {
        blob: result.blob,
        filename: file.name.replace(/\.[^/.]+$/, '.pptx'),
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Conversion cancelled');
      }
      throw new Error(
        `PDF to PowerPoint conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Convert PDF to Excel workbook
   * Delegates to spreadsheetExtractionEngine.ts for full-fidelity conversion
   */
  async convertPdfToExcel(
    file: File,
    options?: PdfToExcelOptions,
  ): Promise<ConversionResult> {
    this.abortController = new AbortController();
    this.onProgress = options?.onProgress;

    try {
      this.onProgress?.(10, 'Loading PDF to Excel engine');

      // Dynamic import for code splitting
      const { createSpreadsheetExtractionEngine } = await import('../../spreadsheetExtractionEngine');

      const engine = createSpreadsheetExtractionEngine();

      this.onProgress?.(20, 'Loading PDF');

      // Load the PDF
      await engine.loadPdf(file);

      this.onProgress?.(30, 'Analyzing document');

      // Get page count for page indices
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pageIndices = Array.from({ length: pdf.numPages }, (_, i) => i);

      // Convert to Excel
      const result = await engine.convertToSpreadsheet(
        file,
        pageIndices,
        {
          outputFormat: 'xlsx',
          conversionMode: 'standard',
          worksheetMode: options?.oneSheetPerTable ? 'onePerTable' : 'mergeAll',
          tableDetectionMode: options?.extractTables ? 'auto' : 'none',
          pageSelection: 'all',
          customPageRange: '',
          ocrLanguage: 'eng',
          ocrQuality: 'accurate',
          columnOptions: {
            autoFitColumns: true,
            autoRowHeight: true,
            customColumnWidth: null,
            freezeHeaderRow: true,
            repeatHeaderRow: false,
          },
          preserveColors: options?.preserveFormatting ?? true,
          preserveFonts: true,
          preserveBorders: true,
          preserveMergedCells: true,
          preserveHyperlinks: true,
          preserveMetadata: true,
        },
        file.name.replace(/\.[^/.]+$/, '.xlsx'),
        undefined,
        (progress, stage) => {
          this.onProgress?.(30 + progress * 0.6, stage);
        },
      );

      this.onProgress?.(100, 'Complete');

      engine.dispose();

      return {
        blob: result.blob,
        filename: file.name.replace(/\.[^/.]+$/, '.xlsx'),
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Conversion cancelled');
      }
      throw new Error(
        `PDF to Excel conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Validate a conversion before executing
   */
  async validate(
    sourceFile: File,
    _targetFormat: string,
  ): Promise<ConversionValidationResult> {
    const errors: ConversionValidationError[] = [];
    const warnings: ConversionValidationWarning[] = [];

    // Check file type
    const validSourceTypes = [
      '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt', '.pdf',
    ];
    const fileExt = sourceFile.name.split('.').pop()?.toLowerCase();

    if (!fileExt || !validSourceTypes.includes(`.${fileExt}`)) {
      errors.push({
        code: 'INVALID_SOURCE_FORMAT',
        message: `Unsupported source format: ${fileExt}`,
      });
    }

    // Check file size (100MB limit)
    const maxSize = 100 * 1024 * 1024;
    if (sourceFile.size > maxSize) {
      warnings.push({
        code: 'FILE_TOO_LARGE',
        message: 'File is larger than 100MB. Conversion may be slow.',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Preview conversion result without executing
   */
  async preview(
    sourceFile: File,
    targetFormat: string,
  ): Promise<ConversionPreview> {
    return {
      pageCount: 1,
      fileSize: sourceFile.size,
      metadata: {
        title: sourceFile.name,
        format: targetFormat,
      },
    };
  }

  /**
   * Cancel an in-progress conversion
   */
  cancel(): void {
    this.abortController?.abort();
    this.abortController = null;
  }

  /**
   * Dispose of engine resources
   */
  dispose(): void {
    this.cancel();
  }
}

/**
 * Factory function for creating ClientConversionEngine
 */
export function createClientConversionEngine(): ClientConversionEngine {
  return new ClientConversionEngine();
}
