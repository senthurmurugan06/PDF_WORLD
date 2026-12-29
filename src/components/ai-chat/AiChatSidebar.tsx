// ============================================================
// AI Chat - Conversation Sidebar (Left)
// ============================================================

import {
  MessageSquare,
  FileText,
  Clock,
  Plus,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAiChat } from "@/hooks/useAiChat";

interface AiChatSidebarProps {
  onOpen: (file: File) => void;
}

export function AiChatSidebar({ onOpen: _onOpen }: AiChatSidebarProps) {
  const {
    document: doc,
    conversations,
    activeConversation,
    setActiveConversation,
    messages,
    resetAll,
  } = useAiChat();

  return (
    <div className="w-56 border-r bg-background hidden lg:flex flex-col">
      {/* New Chat Button */}
      <div className="p-2 border-b">
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={resetAll}
        >
          <Plus className="w-4 h-4 mr-1" />
          New Chat
        </Button>
      </div>

      {/* Document Info */}
      {doc && (
        <div className="p-2 border-b">
          <div className="flex items-center gap-2 text-sm font-medium truncate">
            <FileText className="w-4 h-4 shrink-0 text-primary" />
            <span className="truncate">{doc.name}</span>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {doc.pageCount} pages · {doc.chunks.length} chunks
          </div>
        </div>
      )}

      {/* Chat History */}
      <div className="flex-1 overflow-auto">
        <div className="p-2">
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            History
          </div>

          {messages.length === 0 ? (
            <div className="text-xs text-muted-foreground/60 text-center py-4">
              No conversations yet
            </div>
          ) : (
            <div className="space-y-1">
              {/* Current conversation */}
              <button
                className="w-full text-left text-xs p-2 rounded bg-muted flex items-center gap-2"
              >
                <MessageSquare className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {activeConversation?.title || "Current Chat"}
                </span>
                <span className="ml-auto text-muted-foreground text-[10px]">
                  {messages.length} msgs
                </span>
              </button>

              {/* Past conversations would go here */}
              {conversations
                .filter((c) => c.id !== activeConversation?.id)
                .slice(0, 10)
                .map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => setActiveConversation(conv)}
                    className="w-full text-left text-xs p-2 rounded hover:bg-muted flex items-center gap-2"
                  >
                    <MessageSquare className="w-3 h-3 shrink-0" />
                    <span className="truncate">{conv.title}</span>
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Suggested Questions */}
      {doc && messages.length === 0 && (
        <div className="p-2 border-t">
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
            Try asking
          </div>
          <div className="space-y-1">
            {["Summarize this PDF", "Key points", "Important dates"].map((q) => (
              <button
                key={q}
                className="w-full text-left text-xs p-1.5 rounded hover:bg-muted flex items-center gap-1.5"
              >
                <ChevronRight className="w-3 h-3 text-muted-foreground" />
                {q}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
