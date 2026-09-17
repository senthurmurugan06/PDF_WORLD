// ============================================================
// AI Chat - Export Engine
// ============================================================

import type { AiChatConversation } from "@/types/aiChat";

export type AiChatExportFormat = "txt" | "markdown" | "pdf";

interface IAiChatExportEngine {
  exportConversation(
    conversation: AiChatConversation,
    format: AiChatExportFormat
  ): Promise<Blob | { blob: Blob; filename: string }[]>;
}

export function createAiChatExportEngine(): IAiChatExportEngine {
  const exportConversation = async (
    conversation: AiChatConversation,
    format: AiChatExportFormat
  ): Promise<Blob | { blob: Blob; filename: string }[]> => {
    switch (format) {
      case "txt":
        return exportAsTxt(conversation);
      case "markdown":
        return exportAsMarkdown(conversation);
      case "pdf":
        return exportAsPdf(conversation);
      default:
        return exportAsTxt(conversation);
    }
  };

  const exportAsTxt = async (
    conversation: AiChatConversation
  ): Promise<{ blob: Blob; filename: string }[]> => {
    const lines: string[] = [];
    lines.push(`Conversation: ${conversation.title}`);
    lines.push(`Date: ${conversation.createdAt.toLocaleDateString()}`);
    lines.push("=".repeat(50));
    lines.push("");

    for (const msg of conversation.messages) {
      const role = msg.role === "user" ? "You" : "AI";
      const time = msg.timestamp.toLocaleTimeString();
      lines.push(`[${role}] (${time}):`);
      lines.push(msg.content);
      if (msg.citations.length > 0) {
        lines.push(`  Sources: ${msg.citations.map((c) => `Page ${c.pageNumber}`).join(", ")}`);
      }
      lines.push("");
    }

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    return [{ blob, filename: `${conversation.title.replace(/[^a-z0-9]/gi, "_")}.txt` }];
  };

  const exportAsMarkdown = async (
    conversation: AiChatConversation
  ): Promise<{ blob: Blob; filename: string }[]> => {
    const lines: string[] = [];
    lines.push(`# ${conversation.title}`);
    lines.push("");
    lines.push(`*Date: ${conversation.createdAt.toLocaleDateString()}*`);
    lines.push("");
    lines.push("---");
    lines.push("");

    for (const msg of conversation.messages) {
      if (msg.role === "user") {
        lines.push(`## You`);
      } else {
        lines.push(`## AI Assistant`);
      }
      lines.push("");
      lines.push(msg.content);
      lines.push("");

      if (msg.citations.length > 0) {
        lines.push("**Sources:**");
        for (const cite of msg.citations) {
          lines.push(`- Page ${cite.pageNumber}: "${cite.textSnippet.substring(0, 80)}..."`);
        }
        lines.push("");
      }
      lines.push("---");
      lines.push("");
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    return [{ blob, filename: `${conversation.title.replace(/[^a-z0-9]/gi, "_")}.md` }];
  };

  const exportAsPdf = async (
    conversation: AiChatConversation
  ): Promise<{ blob: Blob; filename: string }[]> => {
    // Generate HTML and convert to PDF-like blob
    const html = generateHtml(conversation);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    return [{ blob, filename: `${conversation.title.replace(/[^a-z0-9]/gi, "_")}.html` }];
  };

  const generateHtml = (conversation: AiChatConversation): string => {
    const messagesHtml = conversation.messages
      .map((msg) => {
        const role = msg.role === "user" ? "You" : "AI";
        const bgColor = msg.role === "user" ? "#e3f2fd" : "#f5f5f5";
        const citationsHtml =
          msg.citations.length > 0
            ? `<div style="margin-top:8px;padding:8px;background:#fff3e0;border-radius:4px;font-size:12px">
                <strong>Sources:</strong> ${msg.citations.map((c) => `Page ${c.pageNumber}`).join(", ")}
              </div>`
            : "";
        return `
          <div style="margin:12px 0;padding:12px;background:${bgColor};border-radius:8px">
            <div style="font-weight:bold;margin-bottom:4px">${role}</div>
            <div style="white-space:pre-wrap">${msg.content}</div>
            ${citationsHtml}
          </div>`;
      })
      .join("");

    return `<!DOCTYPE html>
<html><head><title>${conversation.title}</title>
<style>body{font-family:sans-serif;max-width:800px;margin:0 auto;padding:20px}</style>
</head><body>
<h1>${conversation.title}</h1>
<p>Date: ${conversation.createdAt.toLocaleDateString()}</p>
<hr/>
${messagesHtml}
</body></html>`;
  };

  return {
    exportConversation,
  };
}
