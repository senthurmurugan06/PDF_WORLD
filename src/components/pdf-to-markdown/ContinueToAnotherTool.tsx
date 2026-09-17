// ============================================================
// PDF to Markdown - Continue to Another Tool
// ============================================================

import { useNavigate } from "react-router-dom";
import { ArrowRight, FileText, MessageSquare, Languages, GitCompare, Shield, PenTool } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const TOOLS = [
  { id: "ai-summarizer", label: "AI Summarizer", icon: FileText },
  { id: "ai-chat", label: "AI Chat", icon: MessageSquare },
  { id: "translate-pdf", label: "Translate PDF", icon: Languages },
  { id: "compare-pdf", label: "Compare PDF", icon: GitCompare },
  { id: "protect-pdf", label: "Protect PDF", icon: Shield },
  { id: "sign-pdf", label: "Sign PDF", icon: PenTool },
];

export function ContinueToAnotherTool() {
  const navigate = useNavigate();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          Continue to...
          <ArrowRight className="w-3.5 h-3.5 ml-1" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {TOOLS.map((tool) => (
          <DropdownMenuItem
            key={tool.id}
            onClick={() => navigate(`/tools/${tool.id}`)}
          >
            <tool.icon className="w-4 h-4 mr-2" />
            {tool.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
