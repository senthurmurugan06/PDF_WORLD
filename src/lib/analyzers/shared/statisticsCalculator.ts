/**
 * Statistics Calculator
 *
 * Calculates document statistics from text content.
 */

import type { DocumentStatistics } from '../types';

const AVERAGE_READING_SPEED_WPM = 200;
const AVERAGE_WORDS_PER_SENTENCE = 15;
const AVERAGE_SENTENCES_PER_PARAGRAPH = 5;
const AVG_PROCESSING_MS_PER_PAGE = 500;

/**
 * Calculate statistics from text content
 */
export function calculateTextStatistics(
  text: string,
  metadata: {
    pageCount: number;
    imageCount?: number;
    tableCount?: number;
    formFieldCount?: number;
    hyperlinkCount?: number;
  },
): DocumentStatistics {
  const cleanText = text.replace(/\s+/g, ' ').trim();

  const characterCount = cleanText.length;
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  const sentenceCount = cleanText.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
  const paragraphCount = Math.max(1, Math.ceil(wordCount / (AVERAGE_WORDS_PER_SENTENCE * AVERAGE_SENTENCES_PER_PARAGRAPH)));
  const lineCount = text.split(/\n/).length;

  const estimatedReadingTimeSeconds = Math.ceil((wordCount / AVERAGE_READING_SPEED_WPM) * 60);
  const estimatedProcessingTimeMs = metadata.pageCount * AVG_PROCESSING_MS_PER_PAGE;

  return {
    characterCount,
    wordCount,
    sentenceCount,
    paragraphCount,
    lineCount,
    imageCount: metadata.imageCount ?? 0,
    tableCount: metadata.tableCount ?? 0,
    chartCount: 0,
    formFieldCount: metadata.formFieldCount ?? 0,
    hyperlinkCount: metadata.hyperlinkCount ?? 0,
    estimatedReadingTimeSeconds,
    estimatedProcessingTimeMs,
  };
}

/**
 * Calculate statistics from raw page count (for non-text documents)
 */
export function calculatePageStatistics(
  pageCount: number,
  features?: { hasImages?: boolean; hasTables?: boolean },
): DocumentStatistics {
  const estimatedProcessingTimeMs = pageCount * AVG_PROCESSING_MS_PER_PAGE;
  return {
    characterCount: 0,
    wordCount: 0,
    sentenceCount: 0,
    paragraphCount: 0,
    lineCount: 0,
    imageCount: features?.hasImages ? pageCount : 0,
    tableCount: features?.hasTables ? Math.min(pageCount, 3) : 0,
    chartCount: 0,
    formFieldCount: 0,
    hyperlinkCount: 0,
    estimatedReadingTimeSeconds: 0,
    estimatedProcessingTimeMs,
  };
}

/**
 * Merge statistics from multiple sources
 */
export function mergeStatistics(...stats: Partial<DocumentStatistics>[]): DocumentStatistics {
  const base: DocumentStatistics = {
    characterCount: 0,
    wordCount: 0,
    sentenceCount: 0,
    paragraphCount: 0,
    lineCount: 0,
    imageCount: 0,
    tableCount: 0,
    chartCount: 0,
    formFieldCount: 0,
    hyperlinkCount: 0,
    estimatedReadingTimeSeconds: 0,
    estimatedProcessingTimeMs: 0,
  };

  for (const s of stats) {
    for (const [key, val] of Object.entries(s)) {
      if (typeof val === 'number' && key in base) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (base as any)[key] += val;
      }
    }
  }

  return base;
}
