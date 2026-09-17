// ============================================================
// Compare PDF - PDF Utilities
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import type { ComparePdfDocumentInfo } from "@/types/comparePdf"

export interface PdfPageText {
  readonly pageNumber: number
  readonly text: string
  readonly items: readonly TextItem[]
}

export interface TextItem {
  readonly str: string
  readonly dir: string
  readonly transform: readonly number[]
  readonly width: number
  readonly height: number
  readonly fontName: string
}

export async function extractAllPageText(
  file: File
): Promise<readonly PdfPageText[]> {
  const arrayBuffer = await file.arrayBuffer()
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const pages: PdfPageText[] = []

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const items = content.items.map((item: Record<string, unknown>) => ({
      str: (item.str as string) || "",
      dir: (item.dir as string) || "",
      transform: (item.transform as readonly number[]) || [],
      width: (item.width as number) || 0,
      height: (item.height as number) || 0,
      fontName: (item.fontName as string) || "",
    }))
    const text = items.map((item) => item.str).join(" ")
    pages.push({ pageNumber: i, text, items })
  }

  return pages
}

export async function extractPageText(
  file: File,
  pageNumber: number
): Promise<PdfPageText> {
  const arrayBuffer = await file.arrayBuffer()
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const page = await doc.getPage(pageNumber)
  const content = await page.getTextContent()
  const items = content.items.map((item: Record<string, unknown>) => ({
    str: (item.str as string) || "",
    dir: (item.dir as string) || "",
    transform: (item.transform as readonly number[]) || [],
    width: (item.width as number) || 0,
    height: (item.height as number) || 0,
    fontName: (item.fontName as string) || "",
  }))
  const text = items.map((item) => item.str).join(" ")
  return { pageNumber, text, items }
}

export async function extractDocumentInfo(
  file: File
): Promise<ComparePdfDocumentInfo> {
  const arrayBuffer = await file.arrayBuffer()
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const metadata = await doc.getMetadata()
  const info = (metadata.info as Record<string, unknown>) || {}

  const result: ComparePdfDocumentInfo = {
    name: file.name,
    size: file.size,
    pageCount: doc.numPages,
    title: (info.Title as string) || "",
    author: (info.Author as string) || "",
    subject: (info.Subject as string) || "",
    keywords: (info.Keywords as string) || "",
    creator: (info.Creator as string) || "",
    producer: (info.Producer as string) || "",
    creationDate: (info.CreationDate as string) || "",
    modificationDate: (info.ModDate as string) || "",
    pdfVersion: (info.PDFFormatVersion as string) || "",
  }

  return result
}

export async function renderPageToImage(
  file: File,
  pageNumber: number,
  scale = 1.5
): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const page = await doc.getPage(pageNumber)
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement("canvas")
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext("2d")
  if (!ctx) return ""

  await page.render({ canvasContext: ctx, viewport } as never).promise
  return canvas.toDataURL("image/png")
}

export async function getPageCount(file: File): Promise<number> {
  const arrayBuffer = await file.arrayBuffer()
  const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  return doc.numPages
}

export function getPageDimensions(
  viewport: { width: number; height: number }
): { width: number; height: number } {
  return { width: viewport.width, height: viewport.height }
}

export function getEffectivePageSize(
  _pageSize: string,
  _orientation: string,
  imgWidth: number,
  imgHeight: number
): { width: number; height: number } {
  return { width: imgWidth || 612, height: imgHeight || 792 }
}

export function estimatePdfSize(
  pageCountOrImageCount: number,
  pageWidth: number | string,
  pageHeight?: number,
  _compression?: string
): number {
  const width = typeof pageWidth === "number" ? pageWidth : 612
  const height = pageHeight || 792
  return pageCountOrImageCount * width * height * 0.1
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}
