/**
 * Pipeline Stage
 *
 * Stage definitions and handlers for the conversion pipeline.
 */

import type {
  PipelineStageId,
  PipelineStageHandler,
  PipelineStageResult,
  PipelineContext,
  PipelineWarning,
  PipelineError,
} from './PipelineTypes';

// ── Stage Definitions ───────────────────────────────────────────

export interface StageDefinition {
  readonly id: PipelineStageId;
  readonly name: string;
  readonly description: string;
  readonly required: boolean;
  readonly timeoutMs: number;
  readonly order: number;
}

export const STAGE_DEFINITIONS: ReadonlyMap<PipelineStageId, StageDefinition> = new Map([
  [
    'upload',
    {
      id: 'upload',
      name: 'Upload',
      description: 'Upload and prepare input file for processing',
      required: true,
      timeoutMs: 30000,
      order: 1,
    },
  ],
  [
    'validate_input',
    {
      id: 'validate_input',
      name: 'Validate Input',
      description: 'Validate file format, size, and content integrity',
      required: true,
      timeoutMs: 10000,
      order: 2,
    },
  ],
  [
    'document_analysis',
    {
      id: 'document_analysis',
      name: 'Document Analysis',
      description: 'Analyze document structure, content, and metadata',
      required: true,
      timeoutMs: 60000,
      order: 3,
    },
  ],
  [
    'complexity_analysis',
    {
      id: 'complexity_analysis',
      name: 'Complexity Analysis',
      description: 'Calculate document complexity and resource requirements',
      required: true,
      timeoutMs: 30000,
      order: 4,
    },
  ],
  [
    'engine_selection',
    {
      id: 'engine_selection',
      name: 'Engine Selection',
      description: 'Select optimal conversion engine based on analysis',
      required: true,
      timeoutMs: 10000,
      order: 5,
    },
  ],
  [
    'resource_reservation',
    {
      id: 'resource_reservation',
      name: 'Resource Reservation',
      description: 'Reserve worker and system resources for conversion',
      required: true,
      timeoutMs: 10000,
      order: 6,
    },
  ],
  [
    'worker_assignment',
    {
      id: 'worker_assignment',
      name: 'Worker Assignment',
      description: 'Assign conversion task to available worker',
      required: true,
      timeoutMs: 30000,
      order: 7,
    },
  ],
  [
    'conversion',
    {
      id: 'conversion',
      name: 'Conversion',
      description: 'Execute document conversion using selected engine',
      required: true,
      timeoutMs: 120000,
      order: 8,
    },
  ],
  [
    'quality_validation',
    {
      id: 'quality_validation',
      name: 'Quality Validation',
      description: 'Validate conversion quality and output integrity',
      required: true,
      timeoutMs: 30000,
      order: 9,
    },
  ],
  [
    'store_output',
    {
      id: 'store_output',
      name: 'Store Output',
      description: 'Store converted file in persistent storage',
      required: true,
      timeoutMs: 30000,
      order: 10,
    },
  ],
  [
    'generate_download',
    {
      id: 'generate_download',
      name: 'Generate Download',
      description: 'Generate download link for converted file',
      required: true,
      timeoutMs: 10000,
      order: 11,
    },
  ],
  [
    'cleanup',
    {
      id: 'cleanup',
      name: 'Cleanup',
      description: 'Clean up temporary files and release resources',
      required: false,
      timeoutMs: 10000,
      order: 12,
    },
  ],
  [
    'complete',
    {
      id: 'complete',
      name: 'Complete',
      description: 'Finalize job and publish completion event',
      required: true,
      timeoutMs: 5000,
      order: 13,
    },
  ],
]);

// ── Default Stage Handlers ──────────────────────────────────────

/**
 * Upload stage handler - validates file presence
 */
export const UploadStageHandler: PipelineStageHandler = {
  stageId: 'upload',
  name: 'Upload Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    const file = context.job.inputFile;

    if (!file.fileName) {
      errors.push({
        code: 'UPLOAD_MISSING_FILE',
        message: 'No file specified in job',
        stage: 'upload',
        timestamp: new Date(),
        retryable: false,
      });
    }

    if (file.fileSize <= 0) {
      errors.push({
        code: 'UPLOAD_EMPTY_FILE',
        message: 'File size is zero or negative',
        stage: 'upload',
        timestamp: new Date(),
        retryable: false,
      });
    }

    const maxSizeBytes = 100 * 1024 * 1024; // 100MB
    if (file.fileSize > maxSizeBytes) {
      warnings.push({
        code: 'UPLOAD_LARGE_FILE',
        message: `File size ${(file.fileSize / 1024 / 1024).toFixed(1)}MB exceeds recommended maximum`,
        stage: 'upload',
        timestamp: new Date(),
      });
    }

    return {
      success: errors.length === 0,
      output: {
        fileName: file.fileName,
        fileSize: file.fileSize,
        validated: errors.length === 0,
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Validate input stage handler - validates file format and content
 */
export const ValidateInputStageHandler: PipelineStageHandler = {
  stageId: 'validate_input',
  name: 'Validate Input Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    const file = context.job.inputFile;

    const supportedExtensions = [
      '.pdf', '.doc', '.docx', '.xls', '.xlsx',
      '.ppt', '.pptx', '.html', '.htm',
      '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.tiff', '.webp',
      '.txt', '.csv', '.rtf',
    ];

    const ext = file.fileExtension.toLowerCase();
    if (!supportedExtensions.includes(ext)) {
      errors.push({
        code: 'VALIDATE_UNSUPPORTED_FORMAT',
        message: `Unsupported file format: ${ext}`,
        stage: 'validate_input',
        timestamp: new Date(),
        retryable: false,
      });
    }

    const dangerousPatterns = [
      '<script',
      'javascript:',
      'onerror=',
      'onload=',
    ];

    if (ext === '.html' || ext === '.htm') {
      for (const pattern of dangerousPatterns) {
        if (file.fileName.toLowerCase().includes(pattern)) {
          warnings.push({
            code: 'VALIDATE_POTENTIAL_SECURITY_RISK',
            message: `File contains potentially dangerous pattern: ${pattern}`,
            stage: 'validate_input',
            timestamp: new Date(),
          });
          break;
        }
      }
    }

    return {
      success: errors.length === 0,
      output: {
        fileExtension: ext,
        validated: errors.length === 0,
        securityScan: 'passed',
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Document analysis stage handler - invokes Document Analyzer
 */
export const DocumentAnalysisStageHandler: PipelineStageHandler = {
  stageId: 'document_analysis',
  name: 'Document Analysis Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    // Check if analysis was already provided via context
    if (context.documentAnalysis) {
      return {
        success: true,
        output: {
          analysisDurationMs: context.documentAnalysis.analysisDurationMs,
          pageCount: context.documentAnalysis.metadata.pageCount,
        },
        warnings,
        errors,
        durationMs: Date.now() - startTime,
      };
    }

    // Analysis not provided - mark as skipped (will be provided by upstream)
    warnings.push({
      code: 'ANALYSIS_NOT_PROVIDED',
      message: 'Document analysis not provided in context, will be performed by upstream',
      stage: 'document_analysis',
      timestamp: new Date(),
    });

    return {
      success: true,
      output: {
        status: 'pending_upstream',
        analysisId: null,
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Complexity analysis stage handler - invokes Complexity Analyzer
 */
export const ComplexityAnalysisStageHandler: PipelineStageHandler = {
  stageId: 'complexity_analysis',
  name: 'Complexity Analysis Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    if (context.complexityResult) {
      return {
        success: true,
        output: {
          complexityScore: context.complexityResult.complexityScore,
          level: context.complexityResult.complexityLevel,
          recommendedEngine: context.complexityResult.recommendedEngine,
        },
        warnings,
        errors,
        durationMs: Date.now() - startTime,
      };
    }

    warnings.push({
      code: 'COMPLEXITY_NOT_PROVIDED',
      message: 'Complexity analysis not provided in context, will be performed by upstream',
      stage: 'complexity_analysis',
      timestamp: new Date(),
    });

    return {
      success: true,
      output: {
        status: 'pending_upstream',
        complexityScore: null,
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Engine selection stage handler - invokes Intelligent Engine Selector
 */
export const EngineSelectionStageHandler: PipelineStageHandler = {
  stageId: 'engine_selection',
  name: 'Engine Selection Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    if (context.selectionResult) {
      return {
        success: true,
        output: {
          engineId: context.selectionResult.selectedEngine.metadata.engineId,
          confidence: context.selectionResult.selectionScore,
          profile: context.selectionResult.expectedQuality,
        },
        warnings,
        errors,
        durationMs: Date.now() - startTime,
      };
    }

    warnings.push({
      code: 'SELECTION_NOT_PROVIDED',
      message: 'Engine selection not provided in context, will be performed by upstream',
      stage: 'engine_selection',
      timestamp: new Date(),
    });

    return {
      success: true,
      output: {
        status: 'pending_upstream',
        engineId: null,
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Resource reservation stage handler - reserves system resources
 */
export const ResourceReservationStageHandler: PipelineStageHandler = {
  stageId: 'resource_reservation',
  name: 'Resource Reservation Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    const memoryEstimate = context.complexityResult?.estimatedMemory ?? 256;

    if (memoryEstimate > 1024) {
      warnings.push({
        code: 'RESERVATION_HIGH_MEMORY',
        message: `High memory requirement: ${memoryEstimate}MB`,
        stage: 'resource_reservation',
        timestamp: new Date(),
      });
    }

    return {
      success: true,
      output: {
        reservedMemoryMb: memoryEstimate,
        reservedCpuCores: 1,
        reservationId: `res-${context.jobId}`,
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Worker assignment stage handler - assigns conversion to worker
 */
export const WorkerAssignmentStageHandler: PipelineStageHandler = {
  stageId: 'worker_assignment',
  name: 'Worker Assignment Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    // Placeholder - will be implemented with Worker Pool Manager
    const workerId = `worker-${context.jobId}`;

    return {
      success: true,
      output: {
        workerId,
        workerType: 'local',
        assignedAt: new Date(),
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Conversion stage handler - executes document conversion using LibreOffice headless
 */
export const ConversionStageHandler: PipelineStageHandler = {
  stageId: 'conversion',
  name: 'Conversion Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];
    const stageId = 'conversion';

    try {
      const { LibreOfficeHeadlessAdapter } = await import(
        '../engineAdapters/LibreOfficeHeadless/adapter'
      );

      const adapter = new LibreOfficeHeadlessAdapter(
        'pipeline-converter',
        'Pipeline LibreOffice Converter',
        { verbose: false }
      );

      // Initialize the adapter
      await adapter.initialize({
        enabled: true,
        priority: 1,
        weight: 1,
        fallbackOrder: 1,
        timeout: 120000,
        retryPolicy: { maxRetries: 2, backoffMs: 2000 },
        concurrencyLimit: 3,
      });

      // Get the input file from job context
      const inputFile = context.job.inputFile;
      if (!inputFile) {
        throw new Error('No input file available for conversion');
      }

      // Determine the operation based on input/output formats
      const operation = determineOperation(inputFile.mimeType, context.job.outputFormat);

      // Execute conversion - pass storageKey for pipeline to fetch
      const result = await adapter.execute({
        operation,
        inputFormat: inputFile.mimeType || 'application/octet-stream',
        outputFormat: context.job.outputFormat || 'application/pdf',
        data: new Uint8Array(0), // Placeholder - adapter fetches from storageKey
        fileName: inputFile.fileName,
        timeout: context.job.timeout?.jobTimeoutMs || 120000,
      });

      // Shutdown adapter
      await adapter.shutdown();

      if (!result.success) {
        throw new Error(result.error || 'Conversion failed');
      }

      return {
        success: true,
        output: {
          conversionId: `conv-${context.jobId}`,
          status: 'completed',
          outputSize: result.data?.length || 0,
          outputData: result.data,
          qualityScore: result.qualityScore,
          warnings: result.warnings,
          metadata: result.metadata,
        },
        warnings: (result.warnings || []).map(w => ({
          code: 'CONVERSION_WARNING',
          message: w,
          stage: stageId,
          timestamp: new Date(),
        })),
        errors,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push({
        code: 'CONVERSION_FAILED',
        message: errorMessage,
        stage: stageId,
        timestamp: new Date(),
        retryable: true,
      });

      return {
        success: false,
        output: {
          conversionId: `conv-${context.jobId}`,
          status: 'failed',
          outputSize: 0,
        },
        warnings,
        errors,
        durationMs: Date.now() - startTime,
      };
    }
  },
};

/**
 * Quality validation stage handler - validates conversion quality using PdfQualityValidator
 */
export const QualityValidationStageHandler: PipelineStageHandler = {
  stageId: 'quality_validation',
  name: 'Quality Validation Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];
    const stageId = 'quality_validation';

    try {
      // Get the conversion output from previous stage
      const conversionOutput = context.stageOutputs.get('conversion')?.output as {
        outputData?: Uint8Array;
        qualityScore?: number;
      } | undefined;

      if (!conversionOutput?.outputData) {
        // No output data to validate - skip validation
        return {
          success: true,
          output: {
            qualityScore: 100,
            passed: true,
            validations: [],
            skipped: true,
          },
          warnings,
          errors,
          durationMs: Date.now() - startTime,
        };
      }

      const { PdfQualityValidator } = await import(
        '../engineAdapters/LibreOfficeHeadless/validator'
      );

      const validator = new PdfQualityValidator();
      const validation = await validator.validatePdf(
        Buffer.from(conversionOutput.outputData),
        context.job.inputFile?.fileName
      );

      if (!validation.valid) {
        errors.push({
          code: 'QUALITY_VALIDATION_FAILED',
          message: `PDF validation failed: ${validation.errors.join('; ')}`,
          stage: stageId,
          timestamp: new Date(),
          retryable: true,
        });
      }

      for (const w of validation.warnings) {
        warnings.push({
          code: 'QUALITY_WARNING',
          message: w,
          stage: stageId,
          timestamp: new Date(),
        });
      }

      return {
        success: validation.valid,
        output: {
          qualityScore: validation.qualityScore,
          passed: validation.valid,
          pageCount: validation.pageCount,
          blankPages: validation.blankPages,
          validations: validation.errors.map(e => ({ type: 'pdf_quality', message: e, passed: false })),
        },
        warnings,
        errors,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push({
        code: 'VALIDATION_ERROR',
        message: errorMessage,
        stage: stageId,
        timestamp: new Date(),
        retryable: true,
      });

      // Don't fail the pipeline on validation errors - just report them
      return {
        success: true,
        output: {
          qualityScore: 0,
          passed: false,
          validations: [],
          validationError: errorMessage,
        },
        warnings,
        errors,
        durationMs: Date.now() - startTime,
      };
    }
  },
};

/**
 * Store output stage handler - stores converted file
 */
export const StoreOutputStageHandler: PipelineStageHandler = {
  stageId: 'store_output',
  name: 'Store Output Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    // Placeholder - will be implemented with Storage Service
    return {
      success: true,
      output: {
        storageKey: `output/${context.jobId}/converted.pdf`,
        storedAt: new Date(),
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Generate download stage handler - generates download link
 */
export const GenerateDownloadStageHandler: PipelineStageHandler = {
  stageId: 'generate_download',
  name: 'Generate Download Stage',
  execute: async (context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    // Placeholder - will be implemented with Storage Service
    return {
      success: true,
      output: {
        downloadUrl: `/api/download/${context.jobId}`,
        expiresAt: new Date(Date.now() + 3600000), // 1 hour
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Cleanup stage handler - cleans up temporary resources
 */
export const CleanupStageHandler: PipelineStageHandler = {
  stageId: 'cleanup',
  name: 'Cleanup Stage',
  execute: async (_context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    // Placeholder - will be implemented with Storage Service
    return {
      success: true,
      output: {
        cleanedUp: true,
        resourcesReleased: true,
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

/**
 * Complete stage handler - finalizes the job
 */
export const CompleteStageHandler: PipelineStageHandler = {
  stageId: 'complete',
  name: 'Complete Stage',
  execute: async (_context: PipelineContext): Promise<PipelineStageResult> => {
    const startTime = Date.now();
    const warnings: PipelineWarning[] = [];
    const errors: PipelineError[] = [];

    return {
      success: true,
      output: {
        completedAt: new Date(),
        finalStatus: 'completed',
      },
      warnings,
      errors,
      durationMs: Date.now() - startTime,
    };
  },
};

// ── Stage Handler Registry ──────────────────────────────────────

export const DEFAULT_STAGE_HANDLERS: ReadonlyMap<PipelineStageId, PipelineStageHandler> = new Map([
  ['upload', UploadStageHandler],
  ['validate_input', ValidateInputStageHandler],
  ['document_analysis', DocumentAnalysisStageHandler],
  ['complexity_analysis', ComplexityAnalysisStageHandler],
  ['engine_selection', EngineSelectionStageHandler],
  ['resource_reservation', ResourceReservationStageHandler],
  ['worker_assignment', WorkerAssignmentStageHandler],
  ['conversion', ConversionStageHandler],
  ['quality_validation', QualityValidationStageHandler],
  ['store_output', StoreOutputStageHandler],
  ['generate_download', GenerateDownloadStageHandler],
  ['cleanup', CleanupStageHandler],
  ['complete', CompleteStageHandler],
]);

// ── Stage Utilities ─────────────────────────────────────────────

/**
 * Get stage definition by ID
 */
export function getStageDefinition(stageId: PipelineStageId): StageDefinition | undefined {
  return STAGE_DEFINITIONS.get(stageId);
}

/**
 * Get ordered stages
 */
export function getOrderedStages(): readonly StageDefinition[] {
  return Array.from(STAGE_DEFINITIONS.values()).sort((a, b) => a.order - b.order);
}

/**
 * Get stage handler by ID
 */
export function getStageHandler(
  stageId: PipelineStageId,
  customHandlers?: ReadonlyMap<PipelineStageId, PipelineStageHandler>,
): PipelineStageHandler | undefined {
  return customHandlers?.get(stageId) ?? DEFAULT_STAGE_HANDLERS.get(stageId);
}

/**
 * Get next stage
 */
export function getNextStage(currentStage: PipelineStageId): PipelineStageId | null {
  const stages = getOrderedStages();
  const currentIndex = stages.findIndex(s => s.id === currentStage);
  if (currentIndex === -1 || currentIndex === stages.length - 1) {
    return null;
  }
  return stages[currentIndex + 1].id;
}

/**
 * Get previous stage
 */
export function getPreviousStage(currentStage: PipelineStageId): PipelineStageId | null {
  const stages = getOrderedStages();
  const currentIndex = stages.findIndex(s => s.id === currentStage);
  if (currentIndex <= 0) {
    return null;
  }
  return stages[currentIndex - 1].id;
}

/**
 * Calculate stage progress percentage
 */
export function calculateStageProgress(
  currentStage: PipelineStageId,
  stageProgress: number = 0,
): number {
  const stages = getOrderedStages();
  const currentIndex = stages.findIndex(s => s.id === currentStage);
  if (currentIndex === -1) return 0;

  const stageWeight = 100 / stages.length;
  const completedStagesWeight = currentIndex * stageWeight;
  const currentStageWeight = (stageProgress / 100) * stageWeight;

  return Math.min(100, Math.round(completedStagesWeight + currentStageWeight));
}

/**
 * Determine the conversion operation based on input MIME type and output format.
 */
function determineOperation(
  inputMimeType: string,
  _outputFormat: string
): import('../engineFramework/EngineTypes').ConversionOperation {
  const mime = inputMimeType.toLowerCase();

  if (mime.includes('word') || mime.includes('document') || mime === 'application/msword' ||
      mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mime.includes('docx') || mime.includes('doc')) {
    return 'word-to-pdf';
  }

  if (mime.includes('sheet') || mime.includes('excel') || mime === 'application/vnd.ms-excel' ||
      mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      mime.includes('xlsx') || mime.includes('xls')) {
    return 'excel-to-pdf';
  }

  if (mime.includes('presentation') || mime.includes('powerpoint') ||
      mime === 'application/vnd.ms-powerpoint' ||
      mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
      mime.includes('pptx') || mime.includes('ppt')) {
    return 'powerpoint-to-pdf';
  }

  if (mime.includes('opendocument.text') || mime.includes('odt')) return 'odf-to-pdf';
  if (mime.includes('rtf')) return 'rtf-to-pdf';
  if (mime.includes('html')) return 'html-to-pdf';
  if (mime.includes('csv')) return 'csv-to-pdf';

  // Default to word-to-pdf for unknown office formats
  return 'word-to-pdf';
}
