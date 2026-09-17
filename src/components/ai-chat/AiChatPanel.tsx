// ============================================================
// AI Chat - Chat Panel
// ============================================================

import { useEffect, useRef } from "react";
import { Bot, MessageSquare } from "lucide-react";
import { useAiChat } from "@/hooks/useAiChat";
import { AiChatMessage } from "./AiChatMessage";
import { AiChatPromptInput } from "./AiChatPromptInput";
import { AiChatSuggestedQuestions } from "./AiChatSuggestedQuestions";
import type { Citation } from "@/types/aiChat";

interface AiChatPanelProps {
  onCitationClick?: (citation: Citation) => void;
}

export function AiChatPanel({ onCitationClick }: AiChatPanelProps) {
  const { messages, status, suggestedQuestions, askSuggested } = useAiChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const showSuggestions = messages.length === 0 && status === "ready";

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div ref={containerRef} className="flex-1 overflow-y-auto px-4">
        {messages.length === 0 && !showSuggestions && (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            {status === "idle" || status === "loading" || status === "extracting" ? (
              <>
                <Bot className="w-12 h-12 mb-4 opacity-20" />
                <p className="text-sm">Upload a PDF to start chatting</p>
              </>
            ) : (
              <>
                <MessageSquare className="w-12 h-12 mb-4 opacity-20" />
                <p className="text-sm">Ask a question about your document</p>
              </>
            )}
          </div>
        )}

        {showSuggestions && (
          <div className="py-8">
            <div className="text-center mb-6">
              <Bot className="w-12 h-12 mx-auto mb-3 text-primary/30" />
              <h3 className="text-lg font-semibold">AI Chat with PDF</h3>
              <p className="text-sm text-muted-foreground">
                Ask questions, extract information, or get summaries
              </p>
            </div>
            <AiChatSuggestedQuestions
              questions={suggestedQuestions}
              onSelect={askSuggested}
            />
          </div>
        )}

        {messages.map((message) => (
          <AiChatMessage
            key={message.id}
            message={message}
            onCitationClick={onCitationClick}
          />
        ))}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <AiChatPromptInput />
    </div>
  );
}
