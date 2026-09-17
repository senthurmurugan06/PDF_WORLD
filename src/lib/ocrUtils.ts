// ============================================================
// OCR Utilities
// ============================================================

import type { OcrLanguage, OcrLanguageInfo } from "@/types/pdfToWord"

/**
 * Get language info by code
 */
export function getLanguageInfo(code: OcrLanguage, languages: readonly OcrLanguageInfo[]): OcrLanguageInfo | undefined {
  return languages.find((l) => l.code === code)
}

/**
 * Get language display name
 */
export function getLanguageName(code: OcrLanguage, languages: readonly OcrLanguageInfo[]): string {
  return getLanguageInfo(code, languages)?.name ?? code
}

/**
 * Get language native name
 */
export function getLanguageNativeName(code: OcrLanguage, languages: readonly OcrLanguageInfo[]): string {
  return getLanguageInfo(code, languages)?.nativeName ?? code
}

/**
 * Format confidence as percentage string
 */
export function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`
}

/**
 * Detect if OCR is likely needed based on text content and page dimensions
 */
export function shouldUseOcr(textContent: string, pageWidth: number, pageHeight: number): boolean {
  const textLength = textContent.trim().length
  const pageArea = pageWidth * pageHeight

  // Very little text on a full page suggests scanned content
  if (textLength < 50 && pageArea > 100000) return true

  // Check for suspicious patterns (spaces between every character, common in bad OCR)
  const words = textContent.split(/\s+/).filter((w) => w.length > 0)
  const avgWordLength = words.length > 0 ? textLength / words.length : 0

  // Very short average word length suggests garbled text
  if (avgWordLength < 2 && textLength > 100) return true

  return false
}

/**
 * Estimate OCR processing time in seconds
 */
export function estimateOcrTime(pageCount: number, quality: "fast" | "accurate"): number {
  const perPage = quality === "fast" ? 2 : 5
  return pageCount * perPage
}

/**
 * Calculate OCR progress percentage
 */
export function calculateOcrProgress(currentPage: number, totalPages: number): number {
  if (totalPages === 0) return 0
  return Math.round((currentPage / totalPages) * 100)
}
