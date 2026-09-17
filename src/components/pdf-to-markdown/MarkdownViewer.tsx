// ============================================================
// PDF to Markdown - Markdown Viewer
// ============================================================

import { useState, useMemo } from "react";
import { Search, Copy, Check, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePdfToMarkdown } from "@/hooks/usePdfToMarkdown";

export function MarkdownViewer() {
  const { markdownResult, markdownPreviewHtml } = usePdfToMarkdown();
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(100);

  const htmlContent = useMemo(() => {
    return markdownPreviewHtml || "";
  }, [markdownPreviewHtml]);

  const handleCopy = async () => {
    if (!markdownResult) return;
    await navigator.clipboard.writeText(markdownResult.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSearch = () => {
    if (!searchQuery) return;
    const iframe = document.querySelector(
      ".markdown-preview iframe"
    ) as HTMLIFrameElement;
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage({ type: "search", query: searchQuery }, "*");
    }
  };

  if (!markdownResult) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        Convert a PDF to see the Markdown preview
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-1 border-b">
        <div className="flex items-center gap-1 flex-1">
          <Search className="w-3.5 h-3.5 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Search..."
            className="h-7 text-xs"
          />
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          onClick={() => setZoom((z) => Math.min(200, z + 10))}
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </Button>
        <span className="text-xs text-muted-foreground w-8 text-center">
          {zoom}%
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          onClick={() => setZoom((z) => Math.max(50, z - 10))}
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-green-500" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </Button>
      </div>
      <div
        className="markdown-preview flex-1 overflow-auto p-4"
        style={{ fontSize: `${zoom}%` }}
      >
        <div
          className="prose prose-sm dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: htmlContent }}
        />
      </div>
    </div>
  );
}
