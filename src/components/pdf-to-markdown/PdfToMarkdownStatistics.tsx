// ============================================================
// PDF to Markdown - Statistics Panel
// ============================================================

import {
  Hash,
  FileText,
  List,
  Table2,
  Code,
  Image,
  Link,
  Quote,
  Minus,
} from "lucide-react";
import { usePdfToMarkdown } from "@/hooks/usePdfToMarkdown";

export function PdfToMarkdownStatistics() {
  const { markdownResult } = usePdfToMarkdown();

  if (!markdownResult) return null;

  const stats = markdownResult.statistics;

  const items = [
    { icon: FileText, label: "Pages", value: stats.totalPages },
    { icon: Hash, label: "Headings", value: stats.headings },
    { icon: FileText, label: "Paragraphs", value: stats.paragraphs },
    { icon: List, label: "Lists", value: stats.lists },
    { icon: Table2, label: "Tables", value: stats.tables },
    { icon: Code, label: "Code Blocks", value: stats.codeBlocks },
    { icon: Image, label: "Images", value: stats.images },
    { icon: Link, label: "Links", value: stats.links },
    { icon: Quote, label: "Blockquotes", value: stats.blockquotes },
    { icon: Minus, label: "Rules", value: stats.horizontalRules },
  ];

  return (
    <div className="p-3 border-t space-y-2">
      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Statistics
      </div>
      <div className="grid grid-cols-2 gap-1">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <item.icon className="w-3 h-3" />
            <span>{item.label}</span>
            <span className="ml-auto font-medium text-foreground">
              {item.value}
            </span>
          </div>
        ))}
      </div>
      <div className="text-xs text-muted-foreground pt-1 border-t">
        {stats.wordCount.toLocaleString()} words · ~{stats.estimatedTokens.toLocaleString()} tokens
      </div>
      {stats.ocrPages > 0 && (
        <div className="text-xs text-amber-600">
          OCR processed {stats.ocrPages} pages
        </div>
      )}
    </div>
  );
}
