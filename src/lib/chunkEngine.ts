// ============================================================
// AI Summarizer - Document Chunking Engine
// Splits documents into manageable chunks for AI processing
// ============================================================

import type { DocumentChunk, ExtractedPage } from "@/types/aiSummarizer"
import { CHUNK_SIZES } from "@/types/aiSummarizer"

export interface ChunkEngine {
  chunkPages(
    pages: readonly ExtractedPage[],
    chunkSize?: number,
    overlap?: number
  ): readonly DocumentChunk[]
  getTokenEstimate(text: string): number
  dispose(): void
}

class ClientChunkEngine implements ChunkEngine {
  chunkPages(
    pages: readonly ExtractedPage[],
    chunkSize: number = CHUNK_SIZES.medium,
    overlap: number = CHUNK_SIZES.overlap
  ): readonly DocumentChunk[] {
    const chunks: DocumentChunk[] = []
    let currentText = ""
    let currentChunkStart = 1
    let currentHeadings: string[] = []
    let chunkIndex = 0

    for (const page of pages ?? []) {
      const pageText = page?.text ?? ""

      if ((page?.headings?.length ?? 0) > 0) {
        for (const heading of page.headings) {
          if (heading.level <= 2) {
            currentHeadings = [heading.text]
          }
        }
      }

      if (currentText.length + pageText.length > chunkSize && currentText.length > 0) {
        chunks.push(this.createChunk(
          chunkIndex,
          currentText,
          currentChunkStart,
          page.pageNumber - 1,
          currentHeadings
        ))
        chunkIndex++

        const overlapText = currentText.slice(-overlap)
        currentText = overlapText + " " + pageText
        currentChunkStart = page.pageNumber
      } else {
        if (currentText.length === 0) {
          currentChunkStart = page.pageNumber
        }
        currentText += (currentText ? " " : "") + pageText
      }
    }

    if (currentText.trim()) {
      chunks.push(this.createChunk(
        chunkIndex,
        currentText,
        currentChunkStart,
        pages?.length ?? 0,
        currentHeadings
      ))
    }

    return chunks
  }

  getTokenEstimate(text: string): number {
    const words = text.split(/\s+/).length
    return Math.ceil(words * 1.33)
  }

  dispose(): void {}

  private createChunk(
    index: number,
    text: string,
    pageStart: number,
    pageEnd: number,
    headings: readonly string[]
  ): DocumentChunk {
    return {
      id: `chunk_${index}_${Date.now()}`,
      index,
      pageStart,
      pageEnd,
      text: text.trim(),
      tokenEstimate: this.getTokenEstimate(text),
      headings,
    }
  }
}

export function createChunkEngine(): ChunkEngine {
  return new ClientChunkEngine()
}
