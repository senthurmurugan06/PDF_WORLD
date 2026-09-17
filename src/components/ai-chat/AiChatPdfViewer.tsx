// ============================================================
// AI Chat - PDF Viewer
// ============================================================

import { useEffect, useRef, useState, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AiChatPdfViewerProps {
  file: File | null;
  highlightPage?: number;
}

export function AiChatPdfViewer({ file, highlightPage }: AiChatPdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<{ cancel(): void } | null>(null);
  const pdfRef = useRef<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.2);

  const renderPage = useCallback(
    async (pageNum: number) => {
      if (!file || !canvasRef.current) return;

      // Cancel ongoing render
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      try {
        setLoading(true);
        setError(null);

        if (!pdfRef.current) {
          const arrayBuffer = await file.arrayBuffer();
          pdfRef.current = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        }

        const pdf = pdfRef.current as { numPages: number; getPage(n: number): Promise<unknown> };
        setTotalPages(pdf.numPages);

        const page = await pdf.getPage(pageNum) as {
          getViewport(o: { scale: number }): { width: number; height: number };
          render(o: unknown): { promise: Promise<void>; cancel(): void };
        };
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
        if (err instanceof Error && err.message.includes("cancelled")) return;
        setError(err instanceof Error ? err.message : "Failed to render PDF");
        setLoading(false);
      }
    },
    [file, scale]
  );

  useEffect(() => {
    if (file) renderPage(currentPage);
  }, [file, currentPage, renderPage]);

  // Navigate to highlighted page
  useEffect(() => {
    if (highlightPage && highlightPage !== currentPage) {
      setCurrentPage(highlightPage);
    }
  }, [highlightPage]);

  useEffect(() => {
    return () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-muted/30">
      <div className="flex items-center justify-between px-3 py-1 border-b text-sm">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-muted-foreground text-xs">
            {currentPage} / {totalPages || "—"}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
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
