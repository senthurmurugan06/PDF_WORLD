// ============================================================
// AI Chat - Toolbar
// ============================================================

import { useCallback } from "react";
import {
  Upload,
  MessageSquarePlus,
  FileText,
  Languages,
  Download,
  Settings,
  Moon,
  Sun,
  Square,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useAiChat } from "@/hooks/useAiChat";

interface AiChatToolbarProps {
  onSettingsOpen: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export function AiChatToolbar({
  onSettingsOpen,
  isDarkMode,
  onToggleDarkMode,
}: AiChatToolbarProps) {
  const {
    status,
    isStreaming,
    stopGeneration,
    resetAll,
    exportChat,
  } = useAiChat();

  const handleNewChat = useCallback(() => {
    resetAll();
  }, [resetAll]);

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b bg-background">
      <Button variant="outline" size="sm" disabled title="Upload PDF from workspace">
        <Upload className="w-4 h-4 mr-1" />
        Upload PDF
      </Button>

      <Button variant="ghost" size="sm" onClick={handleNewChat}>
        <MessageSquarePlus className="w-4 h-4 mr-1" />
        New Chat
      </Button>

      <Separator orientation="vertical" className="h-6 mx-1" />

      <Button variant="ghost" size="sm" disabled>
        <FileText className="w-4 h-4 mr-1" />
        Summarize
      </Button>

      <Button variant="ghost" size="sm" disabled>
        <Languages className="w-4 h-4 mr-1" />
        Translate
      </Button>

      <Separator orientation="vertical" className="h-6 mx-1" />

      <Button
        variant="ghost"
        size="sm"
        onClick={() => exportChat("markdown")}
        disabled={status !== "ready"}
      >
        <Download className="w-4 h-4 mr-1" />
        Export
      </Button>

      {isStreaming && (
        <Button variant="destructive" size="sm" onClick={stopGeneration}>
          <Square className="w-4 h-4 mr-1" />
          Stop
        </Button>
      )}

      <div className="flex-1" />

      <Button variant="ghost" size="sm" onClick={onSettingsOpen}>
        <Settings className="w-4 h-4" />
      </Button>

      <Button variant="ghost" size="sm" onClick={onToggleDarkMode}>
        {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </Button>

      <Button variant="ghost" size="sm" onClick={resetAll} disabled={status === "idle"}>
        <RotateCcw className="w-4 h-4" />
      </Button>
    </div>
  );
}
