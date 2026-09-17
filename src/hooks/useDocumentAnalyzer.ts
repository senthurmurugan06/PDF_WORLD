/**
 * Document Analyzer - React Hook
 *
 * Provides a component-friendly interface for analyzing documents.
 * Handles analysis state, progress, and error handling.
 */

import { useState, useCallback, useRef } from 'react';
import type { DocumentAnalysis, AnalysisProgress } from '../lib/analyzers/types';
import { getAnalyzerFactory } from '../lib/analyzers/analyzerFactory';

/**
 * Analysis state
 */
export type AnalysisState = 'idle' | 'analyzing' | 'complete' | 'error';

/**
 * Hook result
 */
export interface UseDocumentAnalyzerResult {
  /** Current analysis state */
  readonly state: AnalysisState;

  /** Analysis result (null if not complete) */
  readonly result: DocumentAnalysis | null;

  /** Current progress (null if not analyzing) */
  readonly progress: AnalysisProgress | null;

  /** Error message (null if no error) */
  readonly error: string | null;

  /** Analyze a file */
  analyze: (file: File) => Promise<DocumentAnalysis>;

  /** Analyze multiple files */
  analyzeAll: (files: File[]) => Promise<DocumentAnalysis[]>;

  /** Cancel current analysis */
  cancel: () => void;

  /** Reset state */
  reset: () => void;
}

/**
 * Hook for analyzing documents
 *
 * @example
 * ```tsx
 * const { state, result, analyze } = useDocumentAnalyzer();
 *
 * const handleFile = async (file: File) => {
 *   const analysis = await analyze(file);
 *   console.log('Complexity:', analysis.complexity.score);
 *   console.log('Recommended engine:', analysis.engineCompatibility.recommended);
 * };
 * ```
 */
export function useDocumentAnalyzer(): UseDocumentAnalyzerResult {
  const [state, setState] = useState<AnalysisState>('idle');
  const [result, setResult] = useState<DocumentAnalysis | null>(null);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const factoryRef = useRef(getAnalyzerFactory());

  const analyze = useCallback(async (file: File): Promise<DocumentAnalysis> => {
    // Cancel any existing analysis
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setState('analyzing');
    setProgress({ stage: 'reading', progress: 0, message: 'Starting analysis...' });
    setError(null);
    setResult(null);

    try {
      const analysis = await factoryRef.current.analyze(file, controller.signal);

      setResult(analysis);
      setState('complete');
      setProgress({ stage: 'complete', progress: 100, message: 'Analysis complete' });

      return analysis;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setState('idle');
        setProgress(null);
        throw err;
      }

      const errorMessage = err instanceof Error ? err.message : 'Analysis failed';
      setError(errorMessage);
      setState('error');
      setProgress(null);
      throw err;
    }
  }, []);

  const analyzeAll = useCallback(async (files: File[]): Promise<DocumentAnalysis[]> => {
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setState('analyzing');
    setProgress({ stage: 'reading', progress: 0, message: `Analyzing ${files.length} files...` });
    setError(null);
    setResult(null);

    try {
      const results = await factoryRef.current.analyzeAll(files, controller.signal);

      // Set result to the first file's analysis
      if (results.length > 0) {
        setResult(results[0]);
      }

      setState('complete');
      setProgress({ stage: 'complete', progress: 100, message: `Analyzed ${results.length} files` });

      return results;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setState('idle');
        setProgress(null);
        throw err;
      }

      const errorMessage = err instanceof Error ? err.message : 'Analysis failed';
      setError(errorMessage);
      setState('error');
      setProgress(null);
      throw err;
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState('idle');
    setProgress(null);
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState('idle');
    setResult(null);
    setProgress(null);
    setError(null);
  }, []);

  return {
    state,
    result,
    progress,
    error,
    analyze,
    analyzeAll,
    cancel,
    reset,
  };
}
