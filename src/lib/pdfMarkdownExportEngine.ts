// ============================================================
// PDF Markdown Export Engine
// ============================================================

import JSZip from "jszip";
import type {
  PdfMarkdownExportFormat,
  PdfMarkdownExportOptions,
  ExtractedImage,
} from "@/types/pdfMarkdown";

interface IPdfMarkdownExportEngine {
  exportMarkdown(
    markdown: string,
    format: PdfMarkdownExportFormat,
    images: ExtractedImage[],
    options: PdfMarkdownExportOptions,
    documentName: string
  ): Promise<Blob | { blob: Blob; filename: string }[]>;
}

export function createPdfMarkdownExportEngine(): IPdfMarkdownExportEngine {
  const exportMarkdown = async (
    markdown: string,
    format: PdfMarkdownExportFormat,
    images: ExtractedImage[],
    options: PdfMarkdownExportOptions,
    documentName: string
  ): Promise<Blob | { blob: Blob; filename: string }[]> => {
    const baseName = documentName.replace(/\.pdf$/i, "");

    switch (format) {
      case "markdown":
        return exportAsMarkdown(markdown, baseName);

      case "html":
        return exportAsHtml(markdown, baseName);

      case "txt":
        return exportAsTxt(markdown, baseName);

      case "zip":
        return exportAsZip(markdown, images, baseName, options);

      default:
        return exportAsMarkdown(markdown, baseName);
    }
  };

  const exportAsMarkdown = async (
    markdown: string,
    baseName: string
  ): Promise<{ blob: Blob; filename: string }[]> => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    return [{ blob, filename: `${baseName}.md` }];
  };

  const exportAsHtml = async (
    markdown: string,
    baseName: string
  ): Promise<{ blob: Blob; filename: string }[]> => {
    const html = markdownToHtml(markdown);
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${baseName}</title>
  <style>
    body { max-width: 800px; margin: 0 auto; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.6; color: #333; }
    h1, h2, h3, h4, h5, h6 { margin-top: 1.5em; margin-bottom: 0.5em; }
    h1 { font-size: 2em; border-bottom: 2px solid #eee; padding-bottom: 0.3em; }
    h2 { font-size: 1.5em; border-bottom: 1px solid #eee; padding-bottom: 0.3em; }
    pre { background: #f6f8fa; padding: 16px; border-radius: 6px; overflow-x: auto; }
    code { background: #f0f0f0; padding: 2px 6px; border-radius: 3px; font-size: 0.9em; }
    pre code { background: none; padding: 0; }
    blockquote { border-left: 4px solid #ddd; margin: 0; padding-left: 16px; color: #666; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; }
    th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
    th { background: #f6f8fa; font-weight: 600; }
    img { max-width: 100%; height: auto; border-radius: 4px; }
    hr { border: none; border-top: 1px solid #eee; margin: 24px 0; }
    a { color: #0366d6; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
${html}
</body>
</html>`;
    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
    return [{ blob, filename: `${baseName}.html` }];
  };

  const exportAsTxt = async (
    markdown: string,
    baseName: string
  ): Promise<{ blob: Blob; filename: string }[]> => {
    // Strip markdown formatting
    const plainText = markdown
      .replace(/^---\n[\s\S]*?\n---\n/g, "")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/\*(.+?)\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/```[\s\S]*?```/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, "[$1]")
      .replace(/^[-•●○◆▪▸►→]\s+/gm, "- ")
      .replace(/^>\s+/gm, "")
      .replace(/\|/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" });
    return [{ blob, filename: `${baseName}.txt` }];
  };

  const exportAsZip = async (
    markdown: string,
    images: ExtractedImage[],
    baseName: string,
    options: PdfMarkdownExportOptions
  ): Promise<Blob> => {
    const zip = new JSZip();

    // Add markdown file
    zip.file(`${baseName}.md`, markdown);

    // Add images folder
    if (options.includeImages && images.length > 0) {
      const imagesFolder = zip.folder("images");
      for (const img of images) {
        if (img.base64) {
          imagesFolder?.file(img.filename, img.base64, { base64: true });
        } else if (img.dataUrl) {
          const base64Data = img.dataUrl.split(",")[1];
          if (base64Data) {
            imagesFolder?.file(img.filename, base64Data, { base64: true });
          }
        }
      }
    }

    // Add metadata
    if (options.includeMetadata) {
      zip.file(
        "metadata.json",
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            profile: "standard",
            imageCount: images.length,
          },
          null,
          2
        )
      );
    }

    return zip.generateAsync({ type: "blob" });
  };

  const markdownToHtml = (markdown: string): string => {
    let html = markdown;

    // Headers
    html = html.replace(/^###### (.+)$/gm, "<h6>$1</h6>");
    html = html.replace(/^##### (.+)$/gm, "<h5>$1</h5>");
    html = html.replace(/^#### (.+)$/gm, "<h4>$1</h4>");
    html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>");
    html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>");
    html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>");

    // Bold and italic
    html = html.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>");
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

    // Code blocks
    html = html.replace(
      /```(\w*)\n([\s\S]*?)```/g,
      '<pre><code class="language-$1">$2</code></pre>'
    );

    // Inline code
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

    // Links
    html = html.replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a href="$2" target="_blank">$1</a>'
    );

    // Images
    html = html.replace(
      /!\[([^\]]*)\]\(([^)]+)\)/g,
      '<img src="$2" alt="$1" />'
    );

    // Horizontal rules
    html = html.replace(/^---$/gm, "<hr/>");

    // Tables
    html = html.replace(
      /^(\|.+\|)\n(\|[-| :]+\|)\n((\|.+\|\n?)*)/gm,
      (_match, headerRow: string, _sep: string, bodyRows: string) => {
        const headers = headerRow
          .split("|")
          .filter((h: string) => h.trim())
          .map((h: string) => `<th>${h.trim()}</th>`)
          .join("");
        const rows = bodyRows
          .trim()
          .split("\n")
          .map((row: string) => {
            const cells = row
              .split("|")
              .filter((c: string) => c.trim())
              .map((c: string) => `<td>${c.trim()}</td>`)
              .join("");
            return `<tr>${cells}</tr>`;
          })
          .join("");
        return `<table><thead><tr>${headers}</tr></thead><tbody>${rows}</tbody></table>`;
      }
    );

    // Lists
    html = html.replace(
      /^[-•●○◆▪▸►→] (.+)$/gm,
      '<li style="list-style:disc;margin-left:24px">$1</li>'
    );
    html = html.replace(
      /^\d+[.)] (.+)$/gm,
      '<li style="list-style:decimal;margin-left:24px">$1</li>'
    );

    // Blockquotes
    html = html.replace(
      /^> (.+)$/gm,
      "<blockquote>$1</blockquote>"
    );

    // Paragraphs
    html = html.replace(/\n\n/g, "<p></p>");
    html = html.replace(/\n/g, "<br/>");

    return html;
  };

  return {
    exportMarkdown,
  };
}
