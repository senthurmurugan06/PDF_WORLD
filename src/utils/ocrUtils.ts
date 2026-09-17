// ============================================================
// Scan to PDF - OCR Utilities
// ============================================================

import type { ScanOcrLanguage } from "@/types/scanToPdf"

export interface OcrLanguageInfo {
  readonly code: ScanOcrLanguage
  readonly name: string
  readonly nativeName: string
  readonly tesseractCode: string
}

export const OCR_LANGUAGE_MAP: readonly OcrLanguageInfo[] = [
  { code: "eng", name: "English", nativeName: "English", tesseractCode: "eng" },
  { code: "tam", name: "Tamil", nativeName: "தமிழ்", tesseractCode: "tam" },
  { code: "hin", name: "Hindi", nativeName: "हिन्दी", tesseractCode: "hin" },
  { code: "fra", name: "French", nativeName: "Français", tesseractCode: "fra" },
  { code: "deu", name: "German", nativeName: "Deutsch", tesseractCode: "deu" },
  { code: "spa", name: "Spanish", nativeName: "Español", tesseractCode: "spa" },
  { code: "jpn", name: "Japanese", nativeName: "日本語", tesseractCode: "jpn" },
  { code: "zho", name: "Chinese", nativeName: "中文", tesseractCode: "chi_sim" },
]

export function getLanguageInfo(code: ScanOcrLanguage): OcrLanguageInfo {
  return (
    OCR_LANGUAGE_MAP.find((l) => l.code === code) ?? OCR_LANGUAGE_MAP[0]
  )
}

export function getTesseractLangCode(code: ScanOcrLanguage): string {
  return getLanguageInfo(code).tesseractCode
}

export function formatOcrConfidence(confidence: number): string {
  if (confidence >= 90) return "Excellent"
  if (confidence >= 75) return "Good"
  if (confidence >= 60) return "Fair"
  if (confidence >= 40) return "Poor"
  return "Very Poor"
}

export function getOcrConfidenceColor(confidence: number): string {
  if (confidence >= 90) return "text-green-600"
  if (confidence >= 75) return "text-blue-600"
  if (confidence >= 60) return "text-yellow-600"
  if (confidence >= 40) return "text-orange-600"
  return "text-red-600"
}

export function calculateOcrProgress(
  currentPage: number,
  totalPages: number
): number {
  if (totalPages === 0) return 0
  return Math.round((currentPage / totalPages) * 100)
}

export function estimateOcrTime(pageCount: number, quality: "fast" | "accurate"): number {
  // Rough estimates in seconds
  const perPage = quality === "fast" ? 2 : 5
  return pageCount * perPage
}
