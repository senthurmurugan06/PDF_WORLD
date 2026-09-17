// ============================================================
// Compare PDF - Image Comparison Engine
// ============================================================
//
// Interface: ImageComparisonEngine
// Implementation: ClientImageComparisonEngine
//
// Detects image differences between two PDFs.
//
// Future replacement: Computer vision server-side.
// ============================================================

import { pdfjsLib } from "@/lib/pdfjs"
import type { ImageDifference, ImageChangeType } from "@/types/comparePdf"
import { generateId } from "@/utils/comparisonUtils"

export interface ImageComparisonOptions {
  readonly sensitivity: number
}

export interface ImageComparisonEngine {
  compare(
    originalFile: File,
    revisedFile: File,
    options: ImageComparisonOptions
  ): Promise<readonly ImageDifference[]>
  dispose(): void
}

export class ClientImageComparisonEngine implements ImageComparisonEngine {
  async compare(
    originalFile: File,
    revisedFile: File,
    options: ImageComparisonOptions
  ): Promise<readonly ImageDifference[]> {
    const differences: ImageDifference[] = []

    const originalImages = await this.extractImages(originalFile)
    const revisedImages = await this.extractImages(revisedFile)

    const maxPages = Math.max(originalImages.size, revisedImages.size)

    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const origPageImgs = originalImages.get(pageNum) ?? []
      const revPageImgs = revisedImages.get(pageNum) ?? []

      const matched = new Set<number>()

      for (let oi = 0; oi < origPageImgs.length; oi++) {
        let bestMatch = -1
        let bestSimilarity = 0

        for (let ri = 0; ri < revPageImgs.length; ri++) {
          if (matched.has(ri)) continue
          const similarity = this.compareImageData(origPageImgs[oi], revPageImgs[ri])
          if (similarity > bestSimilarity) {
            bestSimilarity = similarity
            bestMatch = ri
          }
        }

        if (bestMatch >= 0 && bestSimilarity >= options.sensitivity) {
          matched.add(bestMatch)
          if (bestSimilarity < 0.98) {
            differences.push({
              id: generateId(),
              type: this.classifyImageChange(origPageImgs[oi], revPageImgs[bestMatch], bestSimilarity),
              pageNumber: pageNum,
              originalIndex: oi,
              revisedIndex: bestMatch,
              similarity: bestSimilarity,
            })
          }
        } else {
          differences.push({
            id: generateId(),
            type: "deleted",
            pageNumber: pageNum,
            originalIndex: oi,
            revisedIndex: -1,
            similarity: 0,
          })
        }
      }

      for (let ri = 0; ri < revPageImgs.length; ri++) {
        if (!matched.has(ri)) {
          differences.push({
            id: generateId(),
            type: "inserted",
            pageNumber: pageNum,
            originalIndex: -1,
            revisedIndex: ri,
            similarity: 0,
          })
        }
      }
    }

    return differences
  }

  private async extractImages(
    file: File
  ): Promise<Map<number, readonly ImageData[]>> {
    const result = new Map<number, ImageData[]>()
    const arrayBuffer = await file.arrayBuffer()
    const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const viewport = page.getViewport({ scale: 0.5 })

      const canvas = document.createElement("canvas")
      canvas.width = viewport.width
      canvas.height = viewport.height
      const ctx = canvas.getContext("2d")

      if (ctx) {
        await page.render({ canvasContext: ctx, viewport } as never).promise
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const pixels = this.downsample(imageData, 32)
        result.set(i, [pixels])
      }
    }

    return result
  }

  private downsample(imageData: ImageData, targetSize: number): ImageData {
    const canvas = document.createElement("canvas")
    canvas.width = targetSize
    canvas.height = targetSize
    const ctx = canvas.getContext("2d")
    if (!ctx) return imageData

    const srcCanvas = document.createElement("canvas")
    srcCanvas.width = imageData.width
    srcCanvas.height = imageData.height
    const srcCtx = srcCanvas.getContext("2d")
    if (!srcCtx) return imageData

    srcCtx.putImageData(imageData, 0, 0)
    ctx.drawImage(srcCanvas, 0, 0, targetSize, targetSize)
    return ctx.getImageData(0, 0, targetSize, targetSize)
  }

  private compareImageData(a: ImageData, b: ImageData): number {
    if (a.width !== b.width || a.height !== b.height) {
      return 0
    }

    let totalDiff = 0
    const pixels = a.width * a.height

    for (let i = 0; i < a.data.length; i += 4) {
      const rDiff = Math.abs(a.data[i] - b.data[i])
      const gDiff = Math.abs(a.data[i + 1] - b.data[i + 1])
      const bDiff = Math.abs(a.data[i + 2] - b.data[i + 2])
      totalDiff += (rDiff + gDiff + bDiff) / (3 * 255)
    }

    return 1 - totalDiff / pixels
  }

  private classifyImageChange(
    _original: ImageData,
    _revised: ImageData,
    similarity: number
  ): ImageChangeType {
    if (similarity < 0.3) return "replaced"
    return "resized"
  }

  dispose(): void {}
}

export function createImageComparisonEngine(): ImageComparisonEngine {
  return new ClientImageComparisonEngine()
}
