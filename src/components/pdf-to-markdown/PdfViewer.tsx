// ============================================================
// PDF to Markdown - PDF Viewer
// ============================================================

import { useEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { Loader2 } from "lucide-react";

interface PdfViewerProps {
  file: File | null;
  currentPage?: number;
}

export function PdfViewer({ file, currentPage = 1 }: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderTaskRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfRef = useRef<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [scale, setScale] = useState(1.2);

  const renderPage = useCallback(
    async (pageNum: number) => {
      if (!file || !canvasRef.current) return;

      // Cancel any ongoing render
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      try {
        setLoading(true);
        setError(null);

        // Reuse PDF if already loaded, otherwise load new one
        if (!pdfRef.current) {
          const arrayBuffer = await file.arrayBuffer();
          pdfRef.current = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        }

        const pdf = pdfRef.current;
        setTotalPages(pdf.numPages);

        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const renderTask = page.render({
          canvasContext: ctx as unknown as CanvasRenderingContext2D,
          viewport,
          canvas,
        });
        renderTaskRef.current = renderTask;

        await renderTask.promise;
        renderTaskRef.current = null;

        setLoading(false);
      } catch (err) {
        // Ignore cancellation errors
        if (err instanceof Error && err.message.includes("cancelled")) {
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to render PDF");
        setLoading(false);
      }
    },
    [file, scale]
  );

  useEffect(() => {
    if (file) {
      renderPage(currentPage);
    }
  }, [file, currentPage, renderPage]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-muted/30">
      <div className="flex items-center justify-between px-3 py-1 border-b text-sm">
        <span className="text-muted-foreground">
          Page {currentPage} of {totalPages || "—"}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setScale((s) => Math.max(0.5, s - 0.2))}
            className="px-1 text-xs rounded hover:bg-muted"
          >
            −
          </button>
          <span className="text-xs text-muted-foreground w-12 text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => setScale((s) => Math.min(3, s + 0.2))}
            className="px-1 text-xs rounded hover:bg-muted"
          >
            +
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto flex items-start justify-center p-4">
        {loading && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading...
          </div>
        )}
        {error && <div className="text-destructive text-sm">{error}</div>}
        <canvas ref={canvasRef} className="shadow-lg rounded" />
      </div>
    </div>
  );
}
