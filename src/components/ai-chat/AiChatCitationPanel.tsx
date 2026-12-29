// ============================================================
// AI Chat - Citation Panel (Right Sidebar)
// ============================================================

import { X, FileText, Hash, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAiChat } from "@/hooks/useAiChat";
import type { Citation } from "@/types/aiChat";

interface AiChatCitationPanelProps {
  citation: Citation | null;
  onClose: () => void;
}

export function AiChatCitationPanel({ citation, onClose }: AiChatCitationPanelProps) {
  const { searchResults, document: doc } = useAiChat();

  if (!citation) return null;

  return (
    <div className="w-72 border-l bg-background hidden lg:flex flex-col">
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2 text-sm font-medium">
          <FileText className="w-4 h-4" />
          Reference
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-4">
        {/* Citation Info */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Hash className="w-4 h-4 text-muted-foreground" />
            <span>Page {citation.pageNumber}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <BarChart3 className="w-4 h-4 text-muted-foreground" />
            <span>Relevance: {Math.round(citation.relevanceScore * 100)}%</span>
          </div>
        </div>

        {/* Snippet */}
        <div className="space-y-1">
          <div className="text-xs font-medium text-muted-foreground">Referenced Text:</div>
          <div className="text-sm p-2 bg-muted rounded-lg">
            {citation.textSnippet}
          </div>
        </div>

        {/* Document Info */}
        {doc && (
          <div className="space-y-1">
            <div className="text-xs font-medium text-muted-foreground">Document:</div>
            <div className="text-sm truncate">{doc.name}</div>
            <div className="text-xs text-muted-foreground">
              {doc.pageCount} pages · {doc.chunks.length} chunks
            </div>
          </div>
        )}

        {/* Other Search Results */}
        {searchResults.length > 1 && (
          <div className="space-y-1">
            <div className="text-xs font-medium text-muted-foreground">Other Relevant Pages:</div>
            <div className="space-y-1">
              {searchResults.slice(1, 5).map((result, i) => (
                <div
                  key={i}
                  className="text-xs p-2 bg-muted/50 rounded flex items-center justify-between"
                >
                  <span>Page {result.chunk.pageNumber}</span>
                  <span className="text-muted-foreground">
                    {Math.round(result.score * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
