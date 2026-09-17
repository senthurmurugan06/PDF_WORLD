// ============================================================
// PDF to Image - PDF Utilities
// ============================================================

import { pdfjsLib } from "./pdfjs"

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export async function getPdfPageCount(file: File): Promise<number> {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const count = pdf.numPages
  if (typeof (pdf as any).destroy === 'function') (pdf as any).destroy()
  return count
}

export async function getPdfPageDimensions(
  file: File,
  pageIndex: number
): Promise<{ width: number; height: number }> {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const page = await pdf.getPage(pageIndex + 1)
  const viewport = page.getViewport({ scale: 1 })
  const dims = { width: viewport.width, height: viewport.height }
  if (typeof (pdf as any).destroy === 'function') (pdf as any).destroy()
  return dims
}

export async function getPdfMetadata(
  file: File
): Promise<{ title: string; author: string; subject: string }> {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const metadata = await pdf.getMetadata()
  const info = metadata.info as Record<string, string> | null
  const result = {
    title: info?.Title || file.name.replace(/\.pdf$/i, ""),
    author: info?.Author || "",
    subject: info?.Subject || "",
  }
  if (typeof (pdf as any).destroy === 'function') (pdf as any).destroy()
  return result
}

export function parsePageRange(range: string, maxPages: number): readonly number[] {
  if (!range.trim()) return []

  const pages = new Set<number>()
  const parts = range.split(",")

  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.includes("-")) {
      const [start, end] = trimmed.split("-").map((s) => parseInt(s.trim(), 10))
      if (!isNaN(start) && !isNaN(end)) {
        const s = Math.max(1, Math.min(start, maxPages))
        const e = Math.max(1, Math.min(end, maxPages))
        for (let i = s; i <= e; i++) pages.add(i)
      }
    } else {
      const num = parseInt(trimmed, 10)
      if (!isNaN(num) && num >= 1 && num <= maxPages) {
        pages.add(num)
      }
    }
  }

  return Array.from(pages).sort((a, b) => a - b)
}

export function getSelectedPages(
  mode: string,
  customRange: string,
  totalPages: number,
  currentIndex: number = 0
): readonly number[] {
  switch (mode) {
    case "all":
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    case "current":
      return [currentIndex + 1]
    case "first":
      return [1]
    case "last":
      return [totalPages]
    case "odd":
      return Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n % 2 === 1)
    case "even":
      return Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n % 2 === 0)
    case "custom":
      return parsePageRange(customRange, totalPages)
    default:
      return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
}
