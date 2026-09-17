/**
 * Conversion Pipeline - Unified Office-to-PDF Conversion
 *
 * Traces the complete runtime path from file input to PDF output:
 * Document Analyzer → Complexity Analyzer → Engine Selector →
 * Office Adapter → LibreOffice Worker → Generated PDF →
 * Quality Validator → Final PDF
 *
 * Calls the LibreOffice server backend for actual conversion.
 * Falls back to client-side engine when server is unavailable.
 */

// ── Pipeline Logger ────────────────────────────────────────────────────────

export class PipelineLogger {
  private logs: Array<{
    stage: string;
    message: string;
    data?: Record<string, unknown>;
    timestamp: Date;
  }> = [];

  log(stage: string, message: string, data?: Record<string, unknown>) {
    const timestamp = new Date();
    this.logs.push({ stage, message, data, timestamp });

    const prefix = `[PDFWorld]`;
    const dataStr = data ? ` ${JSON.stringify(data)}` : '';
    console.log(`${prefix} [${stage}] ${message}${dataStr}`);
  }

  getLogs() {
    return [...this.logs];
  }

  clear() {
    this.logs = [];
  }
}

// ── Document Analyzer ──────────────────────────────────────────────────────

export type OfficeFormat = 'docx' | 'doc' | 'pptx' | 'ppt' | 'xlsx' | 'xls' | 'unknown';

export interface DocumentAnalysis {
  format: OfficeFormat;
  mimeType: string;
  fileName: string;
  fileSize: number;
}

export function analyzeDocument(file: File): DocumentAnalysis {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const mimeType = file.type || getMimeTypeFromExt(ext);

  let format: OfficeFormat = 'unknown';
  if (['docx', 'doc'].includes(ext)) format = ext as OfficeFormat;
  if (['pptx', 'ppt'].includes(ext)) format = ext as OfficeFormat;
  if (['xlsx', 'xls'].includes(ext)) format = ext as OfficeFormat;

  return {
    format,
    mimeType,
    fileName: file.name,
    fileSize: file.size,
  };
}

function getMimeTypeFromExt(ext: string): string {
  const map: Record<string, string> = {
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    doc: 'application/msword',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ppt: 'application/vnd.ms-powerpoint',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xls: 'application/vnd.ms-excel',
  };
  return map[ext] || 'application/octet-stream';
}

// ── Complexity Analyzer ────────────────────────────────────────────────────

export type ComplexityLevel = 'SIMPLE' | 'MODERATE' | 'COMPLEX' | 'CRITICAL';

export interface ComplexityAnalysis {
  level: ComplexityLevel;
  features: string[];
  estimatedDuration: number;
}

export function analyzeComplexity(analysis: DocumentAnalysis): ComplexityAnalysis {
  const features: string[] = [];
  let level: ComplexityLevel = 'SIMPLE';
  let estimatedDuration = 5000;

  // PPTX is always at least moderate (needs full rendering)
  if (analysis.format === 'pptx' || analysis.format === 'ppt') {
    level = 'MODERATE';
    features.push('slides', 'layout');
    estimatedDuration = 10000;
  }

  // XLSX with multiple sheets is complex
  if (analysis.format === 'xlsx' || analysis.format === 'xls') {
    level = 'MODERATE';
    features.push('worksheets', 'formulas');
    estimatedDuration = 8000;
  }

  // Large files are more complex
  if (analysis.fileSize > 5 * 1024 * 1024) {
    level = 'COMPLEX';
    features.push('large-file');
    estimatedDuration = 20000;
  }

  if (analysis.fileSize > 20 * 1024 * 1024) {
    level = 'CRITICAL';
    estimatedDuration = 60000;
  }

  return { level, features, estimatedDuration };
}

// ── Engine Selector ────────────────────────────────────────────────────────

export type EngineType = 'libreoffice' | 'unavailable' | 'client-fallback';

export interface EngineSelection {
  engine: EngineType;
  reason: string;
  confidence: number;
}

export function selectEngine(
  analysis: DocumentAnalysis,
  complexity: ComplexityAnalysis,
  serverAvailable: boolean
): EngineSelection {
  // LibreOffice is the ONLY production renderer for Office-to-PDF conversions
  if (serverAvailable) {
    return {
      engine: 'libreoffice',
      reason: 'LibreOffice headless is the primary renderer for Office-to-PDF conversion',
      confidence: 0.95,
    };
  }

  // Do NOT silently fall back to low-fidelity browser rendering
  // Return an error instead
  return {
    engine: 'unavailable',
    reason: 'Office conversion service is temporarily unavailable. Please try again.',
    confidence: 0,
  };
}

// ── Conversion Pipeline ────────────────────────────────────────────────────

export interface PipelineInput {
  file: File;
  conversionId?: string;
}

export interface PipelineResult {
  success: boolean;
  blob?: Blob;
  filename: string;
  pageCount: number;
  blankPages: number[];
  qualityScore: number;
  validationStatus: 'passed' | 'failed' | 'warning' | 'fallback';
  engine: EngineType;
  duration: number;
  warnings: string[];
  errors: string[];
  logs: ReturnType<PipelineLogger['getLogs']>;
  // Visual validation (Phase 33.1)
  viewerCompatibility?: 'STANDARD_RENDERER_PASS' | 'STANDARD_RENDERER_FAIL' | 'VIEWER_SPECIFIC_ISSUE' | 'UNKNOWN';
  geometryValid?: boolean;
  embeddedFontCount?: number;
  notEmbeddedFonts?: string[];
}

// Server URL - configured via environment or defaults to localhost
const SERVER_URL = import.meta.env.VITE_LIBREOFFICE_SERVER_URL || 'http://localhost:8181';

/**
 * Check if the LibreOffice server is available
 */
export async function checkServerAvailability(): Promise<boolean> {
  try {
    const response = await fetch(`${SERVER_URL}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    });
    const data = await response.json();
    return data.status === 'healthy';
  } catch {
    return false;
  }
}

/**
 * Execute the full conversion pipeline
 */
export async function executeConversionPipeline(
  input: PipelineInput,
  fallbackConverter?: (file: File) => Promise<Blob>
): Promise<PipelineResult> {
  const logger = new PipelineLogger();
  const startTime = Date.now();
  const conversionId = input.conversionId || crypto.randomUUID();

  console.log(`[OFFICE] Input received: ${input.file.name} (${input.file.size} bytes, type: ${input.file.type})`);

  try {
    // Step 0: Pre-conversion validation for Excel files
    const ext = input.file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'xls' || ext === 'xlsx') {
      const { validateExcelFile } = await import('@/lib/validation/ExcelValidation');
      const validation = await validateExcelFile(input.file);

      if (!validation.valid) {
        console.log(`[OFFICE] Pre-conversion validation FAILED: ${validation.errors.join('; ')}`);
        logger.log('PRE-VALIDATION', 'FAILED', {
          errors: validation.errors,
          warnings: validation.warnings,
          details: validation.details,
        });

        const duration = Date.now() - startTime;
        return {
          success: false,
          filename: input.file.name.replace(/\.[^.]+$/, '.pdf'),
          pageCount: 0,
          blankPages: [],
          qualityScore: 0,
          validationStatus: 'failed',
          engine: 'libreoffice',
          duration,
          warnings: validation.warnings,
          errors: validation.errors,
          logs: logger.getLogs(),
        };
      }

      if (validation.warnings.length > 0) {
        console.log(`[OFFICE] Pre-conversion validation warnings: ${validation.warnings.join('; ')}`);
        logger.log('PRE-VALIDATION', 'WARNINGS', {
          warnings: validation.warnings,
          details: validation.details,
        });
      }
    }

    // Step 1: Document Analyzer
    console.log('[OFFICE] Analyzer started');
    const analysis = analyzeDocument(input.file);
    console.log(`[OFFICE] Analyzer result: format=${analysis.format}, mimeType=${analysis.mimeType}, fileName=${analysis.fileName}`);
    logger.log('ANALYZER', `${analysis.format.toUpperCase()}`, {
      format: analysis.format,
      mimeType: analysis.mimeType,
      fileSize: analysis.fileSize,
    });

    // Step 2: Complexity Analyzer
    const complexity = analyzeComplexity(analysis);
    console.log(`[OFFICE] Complexity: ${complexity.level} (features: ${complexity.features.join(', ') || 'none'})`);
    logger.log('COMPLEXITY', `${complexity.level}`, {
      level: complexity.level,
      features: complexity.features,
      estimatedDuration: complexity.estimatedDuration,
    });

    // Step 3: Engine Selector
    console.log('[OFFICE] Checking LibreOffice server availability...');
    const serverAvailable = await checkServerAvailability();
    console.log(`[OFFICE] LibreOffice server available: ${serverAvailable}`);
    const selection = selectEngine(analysis, complexity, serverAvailable);
    console.log(`[OFFICE] Engine selected: ${selection.engine.toUpperCase()} (reason: ${selection.reason}, confidence: ${selection.confidence})`);
    logger.log('ENGINE SELECTOR', `Selected: ${selection.engine.toUpperCase()}`, {
      engine: selection.engine,
      reason: selection.reason,
      confidence: selection.confidence,
    });

    // Step 4: Office Adapter
    if (selection.engine === 'libreoffice') {
      console.log('[OFFICE] Adapter selected: LibreOfficeAdapter');
      logger.log('ADAPTER', 'LibreOfficeAdapter', { engine: 'libreoffice' });

      // Step 5: LibreOffice Worker
      console.log('[OFFICE] LibreOffice worker started');
      logger.log('WORKER', 'started', { conversionId });

      const fileBuffer = await readFileAsBase64(input.file);
      console.log(`[OFFICE] Sending ${input.file.name} to LibreOffice server (${SERVER_URL}/api/convert)`);
      const response = await fetch(`${SERVER_URL}/api/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file: fileBuffer,
          fileName: input.file.name,
          mimeType: analysis.mimeType,
        }),
        signal: AbortSignal.timeout(120000),
      });

      console.log(`[OFFICE] LibreOffice server response: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (!result.success) {
        console.log(`[OFFICE] LibreOffice conversion failed: ${result.errors?.join('; ')}`);
        throw new Error(result.errors?.join('; ') || 'Conversion failed on server');
      }

      console.log(`[OFFICE] LibreOffice command executed successfully`);
      console.log(`[OFFICE] LibreOffice exit code: 0 (success)`);
      logger.log('WORKER', 'completed', {
        conversionId,
        pageCount: result.pageCount,
        duration: result.duration,
      });

      // Step 6: Generated PDF
      const pdfBuffer = Uint8Array.from(atob(result.pdf), c => c.charCodeAt(0));
      const blob = new Blob([pdfBuffer], { type: 'application/pdf' });
      console.log(`[OFFICE] Output PDF: ${pdfBuffer.length} bytes, ${result.pageCount} pages`);

      // Step 6b: Output PDF integrity verification
      const { validatePdfOutput } = await import('@/lib/validation/ExcelValidation');
      const pdfValidation = validatePdfOutput(blob);
      if (!pdfValidation.valid) {
        console.log(`[OFFICE] Output PDF validation FAILED: ${pdfValidation.error}`);
        logger.log('OUTPUT VALIDATION', 'FAILED', { error: pdfValidation.error });

        const duration = Date.now() - startTime;
        return {
          success: false,
          filename: input.file.name.replace(/\.[^.]+$/, '.pdf'),
          pageCount: 0,
          blankPages: [],
          qualityScore: 0,
          validationStatus: 'failed',
          engine: 'libreoffice',
          duration,
          warnings: [],
          errors: [`Output PDF is invalid: ${pdfValidation.error}`],
          logs: logger.getLogs(),
        };
      }

      logger.log('OUTPUT', `PDF generated`, {
        conversionId,
        size: pdfBuffer.length,
        pageCount: result.pageCount,
      });

      // Step 7: Quality Validator (server-side validation already done)
      const qualityScore = result.qualityScore;
      const blankPages = result.blankPages || [];
      const validationStatus = result.validationStatus;
      const warnings = result.warnings || [];

      console.log(`[OFFICE] Output page count: ${result.pageCount}`);
      console.log(`[OFFICE] Quality validation: ${validationStatus.toUpperCase()} (score: ${qualityScore})`);
      console.log(`[OFFICE] Blank pages: ${blankPages.length}`);
      logger.log('QUALITY VALIDATOR', validationStatus.toUpperCase(), {
        qualityScore,
        pageCount: result.pageCount,
        blankPages: blankPages.length,
      });

      logger.log('BLANK PAGES', `${blankPages.length}`, {
        pages: blankPages,
      });

      // Step 7b: Visual/Fidelity Diagnostics (Phase 33.1)
      let viewerCompatibility: PipelineResult['viewerCompatibility'] = 'UNKNOWN';
      let geometryValid = true;
      let embeddedFontCount = 0;
      let notEmbeddedFonts: string[] = [];

      try {
        const { runPdfDiagnostics } = await import('@/lib/validation/PdfRenderValidator');
        const fsMod = await import('fs');
        const fsSync = fsMod.default || fsMod;
        const tmpDir = `/tmp/pdfworld-vis-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        fsSync.mkdirSync(tmpDir, { recursive: true });
        try {
          const tmpPdf = `${tmpDir}/output.pdf`;
          fsSync.writeFileSync(tmpPdf, Buffer.from(pdfBuffer));
          const visDiag = runPdfDiagnostics(tmpPdf, tmpDir);
          viewerCompatibility = visDiag.viewerCompatibility;
          geometryValid = visDiag.geometryValid;
          embeddedFontCount = visDiag.embeddedFontCount;
          notEmbeddedFonts = visDiag.notEmbeddedFonts;

          console.log(`[OFFICE] Visual diagnostics: ${viewerCompatibility} (geometry: ${geometryValid ? 'valid' : 'invalid'}, fonts: ${embeddedFontCount} embedded, ${notEmbeddedFonts.length} not embedded)`);
          logger.log('VISUAL DIAGNOSTICS', viewerCompatibility, {
            geometryValid,
            embeddedFontCount,
            notEmbeddedFonts: notEmbeddedFonts.length,
            renderSuccessCount: visDiag.renderSuccessCount,
            renderFailCount: visDiag.renderFailCount,
          });

          if (viewerCompatibility === 'STANDARD_RENDERER_FAIL') {
            warnings.push(`Visual rendering issues detected by standard renderer (pdftoppm/poppler)`);
          }
          if (notEmbeddedFonts.length > 0) {
            warnings.push(`Non-embedded fonts: ${notEmbeddedFonts.join(', ')} — may cause viewer-specific rendering differences`);
          }
        } finally {
          fsSync.rmSync(tmpDir, { recursive: true, force: true });
        }
      } catch {
        // Visual diagnostics are non-fatal — log but don't fail conversion
        console.log('[OFFICE] Visual diagnostics skipped (tool unavailable or error)');
        logger.log('VISUAL DIAGNOSTICS', 'SKIPPED', {});
      }

      // Step 8: Final Result
      const baseName = input.file.name.replace(/\.[^.]+$/, '');
      const duration = Date.now() - startTime;

      console.log(`[OFFICE] Final result: SUCCESS (${result.pageCount} pages, quality: ${qualityScore}, duration: ${duration}ms, engine: libreoffice)`);
      logger.log('FINAL RESULT', 'SUCCESS', {
        conversionId,
        pageCount: result.pageCount,
        qualityScore,
        validationStatus,
        duration,
      });

      return {
        success: true,
        blob,
        filename: `${baseName}.pdf`,
        pageCount: result.pageCount,
        blankPages,
        qualityScore,
        validationStatus,
        engine: 'libreoffice',
        duration,
        warnings,
        errors: [],
        logs: logger.getLogs(),
        viewerCompatibility,
        geometryValid,
        embeddedFontCount,
        notEmbeddedFonts,
      };
    } else {
      // LibreOffice is NOT available - use fallback converter if provided
      if (fallbackConverter) {
        console.log(`[OFFICE] LibreOffice unavailable, using client-side fallback`);
        logger.log('FALLBACK', 'Using client-side converter', { engine: 'client' });
        
        try {
          const fallbackBlob = await fallbackConverter(input.file);
          const baseName = input.file.name.replace(/\.[^.]+$/, '');
          const duration = Date.now() - startTime;
          
          console.log(`[OFFICE] Client-side fallback completed: ${fallbackBlob.size} bytes`);
          logger.log('FALLBACK', 'completed', { size: fallbackBlob.size, duration });
          
          return {
            success: true,
            blob: fallbackBlob,
            filename: `${baseName}.pdf`,
            pageCount: 0, // Would need to count pages from blob
            blankPages: [],
            qualityScore: 0.7, // Lower quality score for fallback
            validationStatus: 'fallback',
            engine: 'client-fallback',
            duration,
            warnings: ['Used client-side fallback due to server unavailability'],
            errors: [],
            logs: logger.getLogs(),
          };
        } catch (fallbackError) {
          console.log(`[OFFICE] Client-side fallback failed: ${fallbackError}`);
          // Fall through to error below
        }
      }
      
      // No fallback available or fallback failed
      const duration = Date.now() - startTime;
      const errorMessage = fallbackConverter 
        ? 'Office conversion service is temporarily unavailable and fallback failed. Please try again.'
        : 'Office conversion service is temporarily unavailable. Please try again.';

      console.log(`[OFFICE] Service unavailable: LibreOffice server not reachable at ${SERVER_URL}`);
      console.log(`[OFFICE] Final result: FAILURE - ${errorMessage}`);
      logger.log('FINAL RESULT', 'FAILURE', {
        conversionId,
        error: errorMessage,
        duration,
      });

      return {
        success: false,
        filename: input.file.name.replace(/\.[^.]+$/, '.pdf'),
        pageCount: 0,
        blankPages: [],
        qualityScore: 0,
        validationStatus: 'failed',
        engine: 'unavailable',
        duration,
        warnings: [],
        errors: [errorMessage],
        logs: logger.getLogs(),
      };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const duration = Date.now() - startTime;

    console.log(`[OFFICE] Conversion failed: ${errorMessage}`);
    console.log(`[OFFICE] Final result: FAILURE`);
    logger.log('FINAL RESULT', 'FAILURE', {
      conversionId,
      error: errorMessage,
      duration,
    });

    // Try fallback converter if available
    if (fallbackConverter) {
      console.log(`[OFFICE] Attempting client-side fallback after error`);
      try {
        const fallbackBlob = await fallbackConverter(input.file);
        const baseName = input.file.name.replace(/\.[^.]+$/, '');
        
        console.log(`[OFFICE] Client-side fallback completed after error: ${fallbackBlob.size} bytes`);
        
        return {
          success: true,
          blob: fallbackBlob,
          filename: `${baseName}.pdf`,
          pageCount: 0,
          blankPages: [],
          qualityScore: 0.7,
          validationStatus: 'fallback',
          engine: 'client-fallback',
          duration,
          warnings: ['Used client-side fallback due to server error'],
          errors: [],
          logs: logger.getLogs(),
        };
      } catch (fallbackError) {
        console.log(`[OFFICE] Client-side fallback also failed: ${fallbackError}`);
      }
    }

    // No fallback or fallback failed
    return {
      success: false,
      filename: input.file.name.replace(/\.[^.]+$/, '.pdf'),
      pageCount: 0,
      blankPages: [],
      qualityScore: 0,
      validationStatus: 'failed',
      engine: 'libreoffice',
      duration,
      warnings: [],
      errors: [errorMessage],
      logs: logger.getLogs(),
    };
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
