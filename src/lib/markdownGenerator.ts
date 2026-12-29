// ============================================================
// Markdown Generator - Generate Markdown from Content
// ============================================================

import type {
  PdfMarkdownContent,
  MarkdownProfile,
  ConversionOptions,
  ConversionResult,
  ConversionStatistics,
  PdfMetadata,
} from "@/types/pdfMarkdown";

interface IMarkdownGenerator {
  generate(
    content: PdfMarkdownContent,
    profile: MarkdownProfile,
    options: ConversionOptions,
    metadata?: PdfMetadata
  ): Promise<ConversionResult>;
  generatePreview(markdown: string, profile: MarkdownProfile): string;
}

export function createMarkdownGenerator(): IMarkdownGenerator {
  const generate = async (
    content: PdfMarkdownContent,
    profile: MarkdownProfile,
    options: ConversionOptions,
    metadata?: PdfMetadata
  ): Promise<ConversionResult> => {
    const warnings: string[] = [];
    const errors: string[] = [];

    let frontMatter = "";
    if (options.generateYamlFrontMatter) {
      frontMatter = generateFrontMatter(content, profile, metadata);
    }

    const sections: string[] = [];

    // Add front matter
    if (frontMatter) {
      sections.push(frontMatter);
    }

    // Title
    if (content.title) {
      sections.push(`# ${content.title}`);
      sections.push("");
    }

    // Group content by page for ordered output
    const maxPage = Math.max(
      ...content.pages.map((p) => p.pageIndex),
      0
    );

    for (let pageIdx = 0; pageIdx <= maxPage; pageIdx++) {
      const pageHeadings = content.headings.filter(
        (h) => h.pageIndex === pageIdx
      );
      const pageParagraphs = content.paragraphs.filter(
        (p) => p.pageIndex === pageIdx
      );
      const pageLists = content.lists.filter(
        (l) => l.pageIndex === pageIdx
      );
      const pageTables = content.tables.filter(
        (t) => t.pageIndex === pageIdx
      );
      const pageCodeBlocks = content.codeBlocks.filter(
        (c) => c.pageIndex === pageIdx
      );
      const pageBlockquotes = content.blockquotes.filter(
        (b) => b.pageIndex === pageIdx
      );
      const pageImages = content.images.filter(
        (i) => i.pageIndex === pageIdx
      );
      const pageLinks = content.links.filter(
        (l) => l.pageIndex === pageIdx
      );
      const pageFootnotes = content.footnotes.filter(
        (f) => f.pageIndex === pageIdx
      );
      const pageHr = content.horizontalRules.filter(
        (h) => h.pageIndex === pageIdx
      );

      // Page break
      if (options.preservePageBreaks && pageIdx > 0) {
        sections.push("---");
        sections.push("");
      }

      // Emit blocks in reading order: PDF y grows upwards, so
      // larger y = higher on the page = earlier. (Grouping by type
      // put every heading before every paragraph/table.)
      const blocks: { y: number; lines: string[] }[] = [];

      if (options.preserveHeadings) {
        for (const heading of pageHeadings) {
          // The document title is already emitted as the H1.
          if (
            pageIdx === 0 &&
            content.title &&
            heading.text.trim() === content.title.trim()
          ) {
            continue;
          }
          const prefix = "#".repeat(Math.min(heading.level + 1, 6));
          blocks.push({ y: heading.position.y, lines: [`${prefix} ${heading.text}`] });
        }
      }

      for (const para of pageParagraphs) {
        let text = para.text;
        if (options.preserveLinks) {
          text = processLinks(text, pageLinks);
        }
        blocks.push({ y: para.position.y, lines: [text] });
      }

      if (options.preserveLists) {
        for (const list of pageLists) {
          blocks.push({
            y: list.position.y,
            lines: list.items.map((item, idx) =>
              list.type === "numbered" ? `${idx + 1}. ${item}` : `- ${item}`,
            ),
          });
        }
      }

      if (options.preserveTables) {
        for (const table of pageTables) {
          blocks.push({
            y: table.position.y,
            lines: [generateTable(table.headers, table.rows, table.alignment)],
          });
        }
      }

      if (options.preserveCodeBlocks) {
        for (const block of pageCodeBlocks) {
          blocks.push({
            y: block.position.y,
            lines: [`\`\`\`${block.language || ""}`, block.code, "```"],
          });
        }
      }

      if (options.preserveBlockquotes) {
        for (const bq of pageBlockquotes) {
          blocks.push({
            y: bq.position.y,
            lines: bq.text.split("\n").map((line) => `> ${line}`),
          });
        }
      }

      if (options.preserveHorizontalRules) {
        for (const hr of pageHr) {
          blocks.push({ y: hr.y, lines: ["---"] });
        }
      }

      // Stable sort: blocks without a known position (y=0) go last.
      blocks
        .map((block, i) => ({ block, i }))
        .sort((a, b) => b.block.y - a.block.y || a.i - b.i)
        .forEach(({ block }) => {
          sections.push(...block.lines);
          sections.push("");
        });

      // Images
      if (options.extractImages) {
        for (const img of pageImages) {
          const ref = profile === "obsidian"
            ? `![[${img.filename}]]`
            : `![${img.filename}](./images/${img.filename})`;
          sections.push(ref);
          sections.push("");
        }
      }

      // Footnotes
      if (options.preserveFootnotes && pageFootnotes.length > 0) {
        for (const fn of pageFootnotes) {
          sections.push(`[^${fn.marker}]: ${fn.text}`);
        }
        sections.push("");
      }
    }

    // Statistics
    const statistics = computeStatistics(content, sections.join("\n"));

    return {
      markdown: sections.join("\n"),
      frontMatter,
      images: content.images,
      statistics,
      warnings,
      errors,
    };
  };

  const generatePreview = (
    markdown: string,
    _profile: MarkdownProfile
  ): string => {
    // Simple HTML preview for markdown
    let html = markdown;

    // YAML front matter
    html = html.replace(/^---\n[\s\S]*?\n---\n/, "");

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
      '<img src="$2" alt="$1" style="max-width:100%;border-radius:4px;margin:8px 0"/>'
    );

    // Horizontal rules
    html = html.replace(/^---$/gm, "<hr/>");

    // Tables
    html = html.replace(
      /^(\|.+\|)\n(\|[-| :]+\|)\n((\|.+\|\n?)*)/gm,
      (_match, headerRow, _sep, bodyRows) => {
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
      '<blockquote style="border-left:3px solid #ccc;padding-left:12px;color:#666;margin:8px 0">$1</blockquote>'
    );

    // Paragraphs (double newlines)
    html = html.replace(/\n\n/g, '<p style="margin:8px 0"></p>');

    // Single newlines
    html = html.replace(/\n/g, "<br/>");

    return html;
  };

  const generateTable = (
    headers: string[],
    rows: string[][],
    alignment: ("left" | "center" | "right")[]
  ): string => {
    const headerRow = `| ${headers.join(" | ")} |`;
    const separator = `| ${headers
      .map((_, i) => {
        const align = alignment[i] || "left";
        if (align === "center") return ":---:";
        if (align === "right") return "---:";
        return "---";
      })
      .join(" | ")} |`;
    const dataRows = rows
      .map((row) => `| ${row.join(" | ")} |`)
      .join("\n");

    return `${headerRow}\n${separator}\n${dataRows}`;
  };

  const processLinks = (text: string, links: import("@/types/pdfMarkdown").ExtractedLink[]): string => {
    let result = text;
    for (const link of links) {
      if (result.includes(link.text) && !result.includes("[") && !result.includes("](")) {
        result = result.replace(link.text, `[${link.text}](${link.url})`);
      }
    }
    return result;
  };

  const generateFrontMatter = (
    content: PdfMarkdownContent,
    profile: MarkdownProfile,
    metadata?: PdfMetadata
  ): string => {
    const lines = ["---"];
    if (metadata?.title) lines.push(`title: "${metadata.title}"`);
    if (metadata?.author) lines.push(`author: "${metadata.author}"`);
    if (metadata?.subject) lines.push(`description: "${metadata.subject}"`);
    if (metadata?.creationDate)
      lines.push(`date: "${metadata.creationDate.toISOString()}"`);
    if (metadata?.keywords?.length)
      lines.push(`keywords: [${metadata.keywords.map((k) => `"${k}"`).join(", ")}]`);
    lines.push(`source: "PDF"`);
    lines.push(`profile: "${profile}"`);
    lines.push(`pages: ${content.pages.length}`);
    lines.push("---");
    return lines.join("\n");
  };

  const computeStatistics = (
    content: PdfMarkdownContent,
    markdown: string
  ): ConversionStatistics => {
    const wordCount = markdown
      .split(/\s+/)
      .filter((w) => w.length > 0).length;

    return {
      totalPages: content.pages.length,
      processedPages: content.pages.length,
      headings: content.headings.length,
      paragraphs: content.paragraphs.length,
      lists: content.lists.length,
      tables: content.tables.length,
      codeBlocks: content.codeBlocks.length,
      images: content.images.length,
      footnotes: content.footnotes.length,
      links: content.links.length,
      blockquotes: content.blockquotes.length,
      horizontalRules: content.horizontalRules.length,
      ocrPages: content.pages.filter((p) => p.ocrProcessed).length,
      estimatedTokens: Math.ceil(wordCount / 0.75),
      wordCount,
    };
  };

  return {
    generate,
    generatePreview,
  };
}
