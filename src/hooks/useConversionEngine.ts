/**
 * useConversionEngine - Hook for using the conversion engine
 *
 * This hook provides a simple interface for using the conversion engine
 * in React components. It handles engine initialization, selection,
 * document analysis, and provides conversion methods with progress tracking.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getEngineFactory,
  type DocumentConversionEngine,
  type EngineType,
  type EngineSelectionCriteria,
  type ConversionProgressCallback,
} from '../lib/engines';
import type { ConversionResult } from '../lib/converters';
import type { DocumentAnalysis } from '../lib/analyzers/types';
import { getAnalyzerFactory } from '../lib/analyzers/analyzerFactory';

/**
 * Engine status
 */
export type EngineStatus = 'idle' | 'initializing' | 'ready' | 'converting' | 'error';

/**
 * Conversion progress
 */
export interface ConversionProgress {
  readonly progress: number;
  readonly stage: string;
}

/**
 * Engine hook options
 */
export interface UseConversionEngineOptions {
  /**
   * Preferred engine type
   */
  readonly preferredType?: EngineType;

  /**
   * Required capabilities
   */
  readonly requiredCapabilities?: Partial<{
    wordToPdf: boolean;
    excelToPdf: boolean;
    powerPointToPdf: boolean;
    pdfToWord: boolean;
    pdfToPowerPoint: boolean;
    pdfToExcel: boolean;
    fontEmbedding: boolean;
    layoutPreservation: boolean;
    highFidelity: boolean;
    offlineSupport: boolean;
  }>;

  /**
   * Auto-select best engine
   */
  readonly autoSelect?: boolean;
}

/**
 * Engine hook result
 */
export interface UseConversionEngineResult {
  /**
   * Current engine status
   */
  readonly status: EngineStatus;

  /**
   * Current engine instance
   */
  readonly engine: DocumentConversionEngine | null;

  /**
   * Available engine types
   */
  readonly availableEngines: readonly EngineType[];

  /**
   * Current conversion progress
   */
  readonly progress: ConversionProgress | null;

  /**
   * Error message if status is 'error'
   */
  readonly error: string | null;

  /**
   * Last document analysis result
   */
  readonly lastAnalysis: DocumentAnalysis | null;

  /**
   * Select a specific engine
   */
  selectEngine: (type: EngineType) => void;

  /**
   * Analyze a document without converting
   */
  analyzeDocument: (file: File) => Promise<DocumentAnalysis>;

  /**
   * Convert Word to PDF
   */
  convertWordToPdf: (file: File, options?: Record<string, unknown>) => Promise<ConversionResult>;

  /**
   * Convert Excel to PDF
   */
  convertExcelToPdf: (file: File, options?: Record<string, unknown>) => Promise<ConversionResult>;

  /**
   * Convert PowerPoint to PDF
   */
  convertPowerPointToPdf: (file: File, options?: Record<string, unknown>) => Promise<ConversionResult>;

  /**
   * Convert PDF to Word
   */
  convertPdfToWord: (file: File, options?: Record<string, unknown>) => Promise<ConversionResult>;

  /**
   * Convert PDF to PowerPoint
   */
  convertPdfToPowerPoint: (file: File, options?: Record<string, unknown>) => Promise<ConversionResult>;

  /**
   * Convert PDF to Excel
   */
  convertPdfToExcel: (file: File, options?: Record<string, unknown>) => Promise<ConversionResult>;

  /**
   * Cancel current conversion
   */
  cancel: () => void;

  /**
   * Dispose of engine resources
   */
  dispose: () => void;
}

/**
 * Hook for using the conversion engine
 *
 * @example
 * ```tsx
 * const {
 *   engine,
 *   status,
 *   convertWordToPdf,
 *   progress,
 * } = useConversionEngine();
 *
 * const handleConvert = async (file: File) => {
 *   const result = await convertWordToPdf(file);
 *   // Download the result
 *   const url = URL.createObjectURL(result.blob);
 *   const a = document.createElement('a');
 *   a.href = url;
 *   a.download = result.filename;
 *   a.click();
 * };
 * ```
 */
export function useConversionEngine(
  options: UseConversionEngineOptions = {},
): UseConversionEngineResult {
  const {
    preferredType,
    requiredCapabilities,
    autoSelect = true,
  } = options;

  const [status, setStatus] = useState<EngineStatus>('idle');
  const [engine, setEngine] = useState<DocumentConversionEngine | null>(null);
  const [availableEngines, setAvailableEngines] = useState<readonly EngineType[]>([]);
  const [progress, setProgress] = useState<ConversionProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastAnalysis, setLastAnalysis] = useState<DocumentAnalysis | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const factoryRef = useRef(getEngineFactory());
  const analyzerFactoryRef = useRef(getAnalyzerFactory());

  // Initialize engine
  useEffect(() => {
    const initializeEngine = async () => {
      setStatus('initializing');
      setError(null);

      try {
        const factory = factoryRef.current;

        // Check available engines
        const availability = await factory.checkAvailability();
        const available = Object.entries(availability)
          .filter(([, isAvailable]) => isAvailable)
          .map(([type]) => type as EngineType);
        setAvailableEngines(available);

        // Select best engine
        let selectedEngine: DocumentConversionEngine | null = null;

        if (preferredType) {
          selectedEngine = factory.getEngine(preferredType);
        }

        if (!selectedEngine && autoSelect) {
          const criteria: EngineSelectionCriteria = {
            requiredCapabilities,
            fallbackToAny: true,
          };
          selectedEngine = factory.getBestEngine(criteria);
        }

        if (selectedEngine) {
          setEngine(selectedEngine);
          setStatus('ready');
        } else {
          setStatus('error');
          setError('No conversion engine available');
        }
      } catch (err) {
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Failed to initialize engine');
      }
    };

    void initializeEngine();

    return () => {
      // Cleanup on unmount
      abortControllerRef.current?.abort();
    };
  }, [preferredType, autoSelect, requiredCapabilities]);

  // Select engine
  const selectEngine = useCallback((type: EngineType) => {
    const factory = factoryRef.current;
    const selectedEngine = factory.getEngine(type);

    if (selectedEngine) {
      setEngine(selectedEngine);
      setError(null);
    } else {
      setError(`Engine ${type} not available`);
    }
  }, []);

  // Analyze document
  const analyzeDocument = useCallback(async (file: File): Promise<DocumentAnalysis> => {
    try {
      const analysis = await analyzerFactoryRef.current.analyze(file);
      setLastAnalysis(analysis);
      return analysis;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
      throw err;
    }
  }, []);

  // Progress callback
  const onProgress: ConversionProgressCallback = useCallback((progressValue, stage) => {
    setProgress({ progress: progressValue, stage });
  }, []);

  // Convert Word to PDF
  const convertWordToPdf = useCallback(
    async (file: File, options?: Record<string, unknown>): Promise<ConversionResult> => {
      if (!engine) {
        throw new Error('No engine available');
      }

      setStatus('converting');
      setProgress(null);
      setError(null);

      try {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const result = await engine.convertWordToPdf(file, {
          ...options,
          onProgress,
          signal: abortController.signal,
        });

        setProgress(null);
        setStatus('ready');
        return result;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setStatus('ready');
          throw new Error('Conversion cancelled');
        }
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Conversion failed');
        throw err;
      } finally {
        abortControllerRef.current = null;
      }
    },
    [engine, onProgress],
  );

  // Convert Excel to PDF
  const convertExcelToPdf = useCallback(
    async (file: File, options?: Record<string, unknown>): Promise<ConversionResult> => {
      if (!engine) {
        throw new Error('No engine available');
      }

      setStatus('converting');
      setProgress(null);
      setError(null);

      try {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const result = await engine.convertExcelToPdf(file, {
          ...options,
          onProgress,
          signal: abortController.signal,
        });

        setProgress(null);
        setStatus('ready');
        return result;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setStatus('ready');
          throw new Error('Conversion cancelled');
        }
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Conversion failed');
        throw err;
      } finally {
        abortControllerRef.current = null;
      }
    },
    [engine, onProgress],
  );

  // Convert PowerPoint to PDF
  const convertPowerPointToPdf = useCallback(
    async (file: File, options?: Record<string, unknown>): Promise<ConversionResult> => {
      if (!engine) {
        throw new Error('No engine available');
      }

      setStatus('converting');
      setProgress(null);
      setError(null);

      try {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const result = await engine.convertPowerPointToPdf(file, {
          ...options,
          onProgress,
          signal: abortController.signal,
        });

        setProgress(null);
        setStatus('ready');
        return result;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setStatus('ready');
          throw new Error('Conversion cancelled');
        }
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Conversion failed');
        throw err;
      } finally {
        abortControllerRef.current = null;
      }
    },
    [engine, onProgress],
  );

  // Convert PDF to Word
  const convertPdfToWord = useCallback(
    async (file: File, options?: Record<string, unknown>): Promise<ConversionResult> => {
      if (!engine) {
        throw new Error('No engine available');
      }

      setStatus('converting');
      setProgress(null);
      setError(null);

      try {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const result = await engine.convertPdfToWord(file, {
          ...options,
          onProgress,
          signal: abortController.signal,
        });

        setProgress(null);
        setStatus('ready');
        return result;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setStatus('ready');
          throw new Error('Conversion cancelled');
        }
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Conversion failed');
        throw err;
      } finally {
        abortControllerRef.current = null;
      }
    },
    [engine, onProgress],
  );

  // Convert PDF to PowerPoint
  const convertPdfToPowerPoint = useCallback(
    async (file: File, options?: Record<string, unknown>): Promise<ConversionResult> => {
      if (!engine) {
        throw new Error('No engine available');
      }

      setStatus('converting');
      setProgress(null);
      setError(null);

      try {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const result = await engine.convertPdfToPowerPoint(file, {
          ...options,
          onProgress,
          signal: abortController.signal,
        });

        setProgress(null);
        setStatus('ready');
        return result;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setStatus('ready');
          throw new Error('Conversion cancelled');
        }
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Conversion failed');
        throw err;
      } finally {
        abortControllerRef.current = null;
      }
    },
    [engine, onProgress],
  );

  // Convert PDF to Excel
  const convertPdfToExcel = useCallback(
    async (file: File, options?: Record<string, unknown>): Promise<ConversionResult> => {
      if (!engine) {
        throw new Error('No engine available');
      }

      setStatus('converting');
      setProgress(null);
      setError(null);

      try {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const result = await engine.convertPdfToExcel(file, {
          ...options,
          onProgress,
          signal: abortController.signal,
        });

        setProgress(null);
        setStatus('ready');
        return result;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setStatus('ready');
          throw new Error('Conversion cancelled');
        }
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Conversion failed');
        throw err;
      } finally {
        abortControllerRef.current = null;
      }
    },
    [engine, onProgress],
  );

  // Cancel conversion
  const cancel = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStatus('ready');
    setProgress(null);
  }, []);

  // Dispose of engine
  const dispose = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    engine?.dispose();
    setEngine(null);
    setStatus('idle');
  }, [engine]);

  return {
    status,
    engine,
    availableEngines,
    progress,
    error,
    lastAnalysis,
    selectEngine,
    analyzeDocument,
    convertWordToPdf,
    convertExcelToPdf,
    convertPowerPointToPdf,
    convertPdfToWord,
    convertPdfToPowerPoint,
    convertPdfToExcel,
    cancel,
    dispose,
  };
}
