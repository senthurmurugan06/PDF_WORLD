// ============================================================
// AI Chat - Suggested Questions
// ============================================================

import {
  FileText,
  List,
  Calendar,
  CheckSquare,
  Table,
  BookOpen,
  Target,
  AlertTriangle,
} from "lucide-react";
import type { ChatSuggestion } from "@/types/aiChat";

interface AiChatSuggestedQuestionsProps {
  questions: ChatSuggestion[];
  onSelect: (prompt: string) => void;
}

const ICON_MAP: Record<string, React.ElementType> = {
  FileText,
  List,
  Calendar,
  CheckSquare,
  Table,
  BookOpen,
  Target,
  AlertTriangle,
};

export function AiChatSuggestedQuestions({
  questions,
  onSelect,
}: AiChatSuggestedQuestionsProps) {
  return (
    <div className="grid grid-cols-2 gap-2 max-w-lg mx-auto">
      {questions.map((q) => {
        const Icon = ICON_MAP[q.icon] || FileText;
        return (
          <button
            key={q.id}
            onClick={() => onSelect(q.prompt)}
            className="flex items-start gap-2 p-3 rounded-xl border bg-card hover:bg-accent hover:border-primary/50 transition-all text-left group"
          >
            <Icon className="w-4 h-4 mt-0.5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
            <span className="text-sm">{q.label}</span>
          </button>
        );
      })}
    </div>
  );
}
