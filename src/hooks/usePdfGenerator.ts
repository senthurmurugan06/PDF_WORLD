// ============================================================
// JPG to PDF - PDF Generation Hook
// ============================================================

import { useCallback, useRef } from "react"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { generatePdf, downloadPdf, openPdfInNewTab } from "@/lib/pdfGenerator"
import type { PdfGenerationProgress } from "@/lib/pdfGenerator"

export function usePdfGenerator() {
  const { images, settings, actions } = useJPGToPdfStore()
  const abortRef = useRef<AbortController | null>(null)

  const generate = useCallback(async () => {
    if (useJPGToPdfStore.getState().isGenerating) return null
    if (images.length === 0) {
      actions.setError("No images to convert")
      return null
    }

    abortRef.current = new AbortController()
    actions.setGenerating(true)
    actions.setError(null)

    try {
      const blob = await generatePdf(
        images,
        settings,
        (_progress: PdfGenerationProgress) => {
          // Could update progress state here if needed
        },
        abortRef.current.signal
      )

      actions.setGeneratedPdf(blob)
      actions.setGenerating(false)
      return blob
    } catch (err) {
      if (err instanceof Error && err.message === "Generation cancelled") {
        actions.setGenerating(false)
        return null
      }
      actions.setError(err instanceof Error ? err.message : "Failed to generate PDF")
      actions.setGenerating(false)
      return null
    }
  }, [images, settings, actions])

  const download = useCallback(
    async (filename?: string) => {
      const currentBlob = useJPGToPdfStore.getState().generatedPdfBlob
      let blob = currentBlob ? null : await generate()
      if (!blob) return

      const name = filename || settings.metadata.title || "converted-images"
      downloadPdf(blob, name.endsWith(".pdf") ? name : `${name}.pdf`)
    },
    [generate, settings.metadata.title]
  )

  const openInNewTab = useCallback(async () => {
    const currentBlob = useJPGToPdfStore.getState().generatedPdfBlob
    let blob = currentBlob ? null : await generate()
    if (!blob) return
    openPdfInNewTab(blob)
  }, [generate])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    actions.setGenerating(false)
  }, [actions])

  const preview = useCallback(async () => {
    if (images.length === 0) return null
    actions.setPreviewOpen(true)

    // Generate on-the-fly for preview
    return generate()
  }, [images, generate, actions])

  return {
    generate,
    download,
    openInNewTab,
    cancel,
    preview,
    isGenerating: useJPGToPdfStore((s) => s.isGenerating),
    generatedPdfUrl: useJPGToPdfStore((s) => s.generatedPdfUrl),
  }
}
