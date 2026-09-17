// ============================================================
// AI Chat - Message Component
// ============================================================

import { useState } from "react";
import { User, Bot, Copy, Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatMessage, Citation } from "@/types/aiChat";

interface AiChatMessageProps {
  message: ChatMessage;
  onCitationClick?: (citation: Citation) => void;
}

export function AiChatMessage({ message, onCitationClick }: AiChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex gap-3 py-4 ${isUser ? "justify-end" : ""}`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Bot className="w-4 h-4 text-primary" />
        </div>
      )}

      <div
        className={`max-w-[80%] rounded-xl px-4 py-3 ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-muted"
        }`}
      >
        <div className="text-sm whitespace-pre-wrap break-words">
          {message.content || (message.isStreaming ? (
            <span className="inline-flex items-center gap-1">
              <span className="animate-pulse">Thinking...</span>
            </span>
          ) : "")}
        </div>

        {/* Citations */}
        {message.citations.length > 0 && (
          <div className="mt-3 pt-2 border-t border-border/30">
            <div className="text-xs font-medium mb-1 opacity-70">Sources:</div>
            <div className="flex flex-wrap gap-1">
              {message.citations.map((cite) => (
                <button
                  key={cite.id}
                  onClick={() => onCitationClick?.(cite)}
                  className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-background/20 hover:bg-background/30 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Page {cite.pageNumber}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Confidence */}
        {!isUser && message.confidence > 0 && (
          <div className="mt-2 text-xs opacity-50">
            Confidence: {Math.round(message.confidence * 100)}%
          </div>
        )}

        {/* Suggested follow-ups */}
        {message.suggestedQuestions && message.suggestedQuestions.length > 0 && !isUser && !message.isStreaming && (
          <div className="mt-3 pt-2 border-t border-border/30">
            <div className="text-xs font-medium mb-1 opacity-70">Follow up:</div>
            <div className="flex flex-wrap gap-1">
              {message.suggestedQuestions.map((q, i) => (
                <button
                  key={i}
                  className="text-xs px-2 py-1 rounded-full bg-background/20 hover:bg-background/30 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        {!isUser && !message.isStreaming && (
          <div className="mt-2 flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={handleCopy}
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            </Button>
          </div>
        )}
      </div>

      {isUser && (
        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
          <User className="w-4 h-4" />
        </div>
      )}
    </div>
  );
}
