/**
 * Excel Analyzer
 *
 * Analyzes XLS/XLSX/CSV documents for features, metadata, and statistics.
 * Uses xlsx library for parsing.
 */

import * as XLSX from 'xlsx';
import type {
  DocumentAnalyzer,
  DocumentAnalysis,
  SupportedFileType,
  DocumentFeatures,
  DocumentMetadata,
  AnalysisWarning,
} from '../types';
import { extractBasicMetadata } from '../shared/metadataExtractor';
import { calculateTextStatistics } from '../shared/statisticsCalculator';
import { detectLanguage } from '../shared/languageDetector';
import { calculateComplexity } from '../shared/complexityCalculator';
import { analyzeEngineCompatibility } from '../compatibility/engineCompatibilityAnalyzer';

export class ExcelAnalyzer implements DocumentAnalyzer {
  readonly supportedTypes: readonly SupportedFileType[] = ['xls', 'xlsx', 'csv'];

  canAnalyze(file: File): boolean {
    const ext = file.name.toLowerCase().split('.').pop();
    return ext === 'xls' || ext === 'xlsx' || ext === 'csv' ||
      file.type === 'application/vnd.ms-excel' ||
      file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.type === 'text/csv';
  }

  async analyze(file: File, signal?: AbortSignal): Promise<DocumentAnalysis> {
    const start = Date.now();
    const warnings: AnalysisWarning[] = [];
    const ext = file.name.toLowerCase().split('.').pop() || 'xlsx';

    try {
      const arrayBuffer = await file.arrayBuffer();

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Parse workbook
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });

      // Analyze all sheets
      let allText = '';
      let totalCells = 0;
      let nonEmptyCells = 0;
      let totalNumbers = 0;
      let sheetCount = workbook.SheetNames.length;
      let maxSheetRows = 0;

      for (const sheetName of workbook.SheetNames) {
        const worksheet = workbook.Sheets[sheetName];
        if (!worksheet) continue;

        const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
        const rows = range.e.r - range.s.r + 1;
        const cols = range.e.c - range.s.c + 1;
        maxSheetRows = Math.max(maxSheetRows, rows);
        totalCells += rows * cols;

        // Extract text and count data types
        const jsonData = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(worksheet, { header: 1 });
        for (const row of jsonData) {
          if (!Array.isArray(row)) continue;
          for (const cell of row) {
            if (cell !== null && cell !== undefined && cell !== '') {
              nonEmptyCells++;
              allText += String(cell) + ' ';
              if (typeof cell === 'number') totalNumbers++;
            }
          }
        }
      }

      if (signal?.aborted) throw new Error('Analysis aborted');

      // Detect features
      const features = this.detectFeatures(workbook, totalCells, nonEmptyCells, totalNumbers);

      // Statistics
      const statistics = calculateTextStatistics(allText.trim(), {
        pageCount: sheetCount,
        imageCount: 0,
        tableCount: sheetCount,
        hyperlinkCount: 0,
      });

      // Override some stats for spreadsheets
      const adjustedStats = {
        ...statistics,
        wordCount: nonEmptyCells, // treat cells as "words"
        paragraphCount: sheetCount,
      };

      // Language
      const language = detectLanguage(allText);

      // Complexity
      const complexity = calculateComplexity({
        pageCount: sheetCount,
        wordCount: nonEmptyCells,
        imageCount: 0,
        tableCount: sheetCount,
        chartCount: features.hasCharts ? 1 : 0,
        formFieldCount: 0,
        hyperlinkCount: 0,
        features,
        languageConfidence: language.confidence,
      });

      // Engine compatibility
      const engineCompatibility = analyzeEngineCompatibility({
        fileType: ext as SupportedFileType,
        fileCategory: 'excel',
        fileSize: file.size,
        pageCount: sheetCount,
        features,
        statistics: adjustedStats,
      });

      // Metadata
      const metadata: DocumentMetadata = {
        pageCount: sheetCount,
        fileSize: file.size,
        mimeType: extractBasicMetadata(file).mimeType,
        fileExtension: ext,
        orientation: 'landscape',
      };

      return {
        fileName: file.name,
        fileType: ext as SupportedFileType,
        fileCategory: 'excel',
        fileSize: file.size,
        mimeType: metadata.mimeType,
        metadata,
        features,
        statistics: adjustedStats,
        language,
        complexity,
        engineCompatibility,
        warnings,
        analysisDurationMs: Date.now() - start,
        analysisTimestamp: new Date(),
      };
    } catch (error) {
      if (error instanceof Error && error.message === 'Analysis aborted') throw error;

      warnings.push({
        severity: 'warning',
        code: 'EXCEL_PARSE_ERROR',
        message: 'Could not fully parse Excel document',
        details: error instanceof Error ? error.message : 'Unknown error',
      });

      return this.createFallbackResult(file, warnings, Date.now() - start);
    }
  }

  private detectFeatures(
    workbook: XLSX.WorkBook,
    _totalCells: number,
    _nonEmptyCells: number,
    _totalNumbers: number,
  ): DocumentFeatures {
    return {
      scanned: false,
      encrypted: false,
      passwordProtected: false,
      hasDigitalSignature: false,
      hasForms: false,
      hasOcrRequired: false,
      hasEmbeddedFonts: false,
      hasImages: false,
      hasTables: workbook.SheetNames.length > 0,
      hasCharts: workbook.SheetNames.some((name) => {
        const ws = workbook.Sheets[name];
        return ws && !!(ws as Record<string, unknown>)['!charts'];
      }),
      hasShapes: false,
      hasHyperlinks: workbook.SheetNames.some((name) => {
        const ws = workbook.Sheets[name];
        if (!ws) return false;
        return Object.values(ws).some(
          (cell: unknown) => (cell as Record<string, unknown>)?.l,
        );
      }),
      hasHeaders: false,
      hasFooters: false,
      hasWatermarks: false,
      hasQrCodes: false,
      hasBarcodes: false,
      hasComments: workbook.SheetNames.some((name) => {
        const ws = workbook.Sheets[name];
        return ws && !!(ws as Record<string, unknown>)['!comments'];
      }),
      hasBookmarks: false,
      hasAttachments: false,
      hasLogos: false,
    };
  }

  private createFallbackResult(
    file: File,
    warnings: AnalysisWarning[],
    durationMs: number,
  ): DocumentAnalysis {
    const basicMeta = extractBasicMetadata(file);
    return {
      fileName: file.name,
      fileType: 'xlsx',
      fileCategory: 'excel',
      fileSize: file.size,
      mimeType: basicMeta.mimeType,
      metadata: { ...basicMeta, pageCount: 1, orientation: 'landscape' },
      features: {
        scanned: false, encrypted: false, passwordProtected: false,
        hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
        hasEmbeddedFonts: false, hasImages: false, hasTables: true,
        hasCharts: false, hasShapes: false, hasHyperlinks: false,
        hasHeaders: false, hasFooters: false, hasWatermarks: false,
        hasQrCodes: false, hasBarcodes: false, hasComments: false,
        hasBookmarks: false, hasAttachments: false, hasLogos: false,
      },
      statistics: {
        characterCount: 0, wordCount: 0, sentenceCount: 0,
        paragraphCount: 0, lineCount: 0, imageCount: 0, tableCount: 1,
        chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
        estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 1000,
      },
      language: { primaryLanguage: 'unknown', languages: [], confidence: 0 },
      complexity: { score: 25, level: 'simple', factors: [] },
      engineCompatibility: analyzeEngineCompatibility({
        fileType: 'xlsx', fileCategory: 'excel', fileSize: file.size,
        pageCount: 1, features: {
          scanned: false, encrypted: false, passwordProtected: false,
          hasDigitalSignature: false, hasForms: false, hasOcrRequired: false,
          hasEmbeddedFonts: false, hasImages: false, hasTables: true,
          hasCharts: false, hasShapes: false, hasHyperlinks: false,
          hasHeaders: false, hasFooters: false, hasWatermarks: false,
          hasQrCodes: false, hasBarcodes: false, hasComments: false,
          hasBookmarks: false, hasAttachments: false, hasLogos: false,
        },
        statistics: {
          characterCount: 0, wordCount: 0, sentenceCount: 0,
          paragraphCount: 0, lineCount: 0, imageCount: 0, tableCount: 1,
          chartCount: 0, formFieldCount: 0, hyperlinkCount: 0,
          estimatedReadingTimeSeconds: 0, estimatedProcessingTimeMs: 1000,
        },
      }),
      warnings,
      analysisDurationMs: durationMs,
      analysisTimestamp: new Date(),
    };
  }
}

export function createExcelAnalyzer(): ExcelAnalyzer {
  return new ExcelAnalyzer();
}
