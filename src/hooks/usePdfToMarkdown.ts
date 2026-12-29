// ============================================================
// PDF to Markdown - Main Hook
// ============================================================

import { useCallback, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { usePdfMarkdownStore } from "@/store/pdfMarkdownStore";
import { createPdfMarkdownEngine } from "@/lib/pdfMarkdownEngine";
import type {
  PdfMarkdownDocument,
  PdfMarkdownProgress,
  PdfMetadata,
  MarkdownProfile,
  PdfMarkdownExportFormat,
  PdfMarkdownExportOptions,
} from "@/types/pdfMarkdown";

const engine = createPdfMarkdownEngine();

export function usePdfToMarkdown() {
  const store = usePdfMarkdownStore(
    useShallow((s) => ({
      document: s.document,
      status: s.status,
      progress: s.progress,
      error: s.error,
      settings: s.settings,
      content: s.content,
      markdownResult: s.markdownResult,
      images: s.images,
      markdownPreviewHtml: s.markdownPreviewHtml,
      previewMode: s.previewMode,
      isConverting: s.isConverting,
      conversionId: s.conversionId,
      setStatus: s.setStatus,
      setProgress: s.setProgress,
      setError: s.setError,
      setDocument: s.setDocument,
      setContent: s.setContent,
      setMarkdownResult: s.setMarkdownResult,
      setImages: s.setImages,
      setMarkdownPreviewHtml: s.setMarkdownPreviewHtml,
      setPreviewMode: s.setPreviewMode,
      setIsConverting: s.setIsConverting,
      setMarkdownProfile: s.setMarkdownProfile,
      setConversionOptions: s.setConversionOptions,
      updateSettings: s.updateSettings,
      reset: s.reset,
      cancelConversion: s.cancelConversion,
    }))
  );

  const abortRef = useRef<AbortController | null>(null);

  const loadPdf = useCallback(
    async (file: File) => {
      try {
        store.setStatus("loading");
        store.setError(null);

        const metadata: PdfMetadata = await engine.loadPdf(file);

        const doc: PdfMarkdownDocument = {
          id: crypto.randomUUID(),
          name: file.name,
          size: file.size,
          pageCount: metadata.pageCount,
          status: "loaded",
          progress: 0,
          metadata,
          createdAt: new Date(),
          settings: store.settings,
          file,
        };

        store.setDocument(doc);
        // Clear the previous document's output so stale markdown
        // is never shown beside the newly selected PDF.
        store.setMarkdownResult(null);
        store.setContent(null);
        store.setImages([]);
        store.setMarkdownPreviewHtml("");
        store.setStatus("loaded");
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to load PDF";
        store.setError(message);
        store.setStatus("error");
      }
    },
    [store.settings, store.setStatus, store.setError, store.setDocument]
  );

  const detectOcr = useCallback(
    async (file: File) => {
      try {
        store.setStatus("ocr-detecting");
        const needed = await engine.detectOcrNeeded(file);
        return needed;
      } catch {
        return false;
      }
    },
    [store.setStatus]
  );

  const convertPdf = useCallback(
    async (file: File) => {
      if (usePdfMarkdownStore.getState().isConverting) return;
      try {
        abortRef.current = new AbortController();
        store.setIsConverting(true);
        store.setError(null);
        store.setStatus("extracting");

        // Step 1: Extract content
        const content = await engine.extractContent(
          file,
          (p: PdfMarkdownProgress) => {
            store.setProgress(p);
          }
        );
        store.setContent(content);

        // Step 2: Generate markdown
        store.setStatus("generating");
        const result = await engine.generateMarkdown(
          content,
          store.settings.markdownProfile,
          store.settings.conversionOptions
        );
        store.setMarkdownResult(result);

        // Step 3: Generate preview
        const html = engine.preview(
          result.markdown,
          store.settings.markdownProfile
        );
        store.setMarkdownPreviewHtml(html);

        // Step 4: Extract images if enabled
        if (store.settings.conversionOptions.extractImages) {
          store.setImages(result.images);
        }

        store.setStatus("completed");
        store.setIsConverting(false);
        store.setProgress(null);

        // Update document
        if (store.document) {
          store.setDocument({
            ...store.document,
            status: "completed",
            progress: 100,
            markdown: result.markdown,
            images: result.images,
            completedAt: new Date(),
          });
        }
      } catch (err) {
        if (err instanceof Error && err.message === "Conversion cancelled") {
          store.cancelConversion();
        } else {
          const message =
            err instanceof Error ? err.message : "Conversion failed";
          store.setError(message);
          store.setStatus("error");
        }
        store.setIsConverting(false);
        store.setProgress(null);
      }
    },
    [
      store.settings,
      store.document,
      store.setError,
      store.setStatus,
      store.setIsConverting,
      store.setProgress,
      store.setContent,
      store.setMarkdownResult,
      store.setMarkdownPreviewHtml,
      store.setImages,
      store.setDocument,
      store.cancelConversion,
    ]
  );

  const regenerateMarkdown = useCallback(
    async (profile?: MarkdownProfile) => {
      if (!store.content) return;

      try {
        store.setStatus("generating");
        store.setIsConverting(true);

        const p = profile || store.settings.markdownProfile;
        const result = await engine.generateMarkdown(
          store.content,
          p,
          store.settings.conversionOptions
        );
        store.setMarkdownResult(result);

        const html = engine.preview(result.markdown, p);
        store.setMarkdownPreviewHtml(html);

        store.setStatus("completed");
        store.setIsConverting(false);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Regeneration failed";
        store.setError(message);
        store.setStatus("error");
        store.setIsConverting(false);
      }
    },
    [
      store.content,
      store.settings.markdownProfile,
      store.settings.conversionOptions,
      store.setStatus,
      store.setIsConverting,
      store.setMarkdownResult,
      store.setMarkdownPreviewHtml,
      store.setError,
    ]
  );

  const exportMarkdown = useCallback(
    async (
      format: PdfMarkdownExportFormat,
      options: PdfMarkdownExportOptions
    ) => {
      if (!store.markdownResult) return;

      try {
        const docName = store.document?.name || "document";
        const result = await engine.exportMarkdown(
          store.markdownResult.markdown,
          format,
          store.images,
          options,
          docName
        );

        if (Array.isArray(result)) {
          for (const { blob, filename } of result) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;
            a.click();
            URL.revokeObjectURL(url);
          }
        } else {
          const url = URL.createObjectURL(result);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${docName.replace(/\.pdf$/i, "")}.md`;
          a.click();
          URL.revokeObjectURL(url);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Export failed";
        store.setError(message);
      }
    },
    [store.markdownResult, store.document, store.images, store.setError]
  );

  const cancelConversion = useCallback(() => {
    abortRef.current?.abort();
    engine.cancel();
    store.cancelConversion();
  }, [store.cancelConversion]);

  const resetAll = useCallback(() => {
    engine.dispose();
    store.reset();
  }, [store.reset]);

  return {
    ...store,
    loadPdf,
    detectOcr,
    convertPdf,
    regenerateMarkdown,
    exportMarkdown,
    cancelConversion,
    resetAll,
  };
}
