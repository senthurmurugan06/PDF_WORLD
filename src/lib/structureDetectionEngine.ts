// ============================================================
// Structure Detection Engine - Analyze Document Structure
// ============================================================

import type {
  PdfMarkdownContent,
  ExtractedPage,
  TextItem,
  ExtractedHeading,
  ExtractedParagraph,
  ExtractedList,
  ExtractedTable,
  ExtractedCodeBlock,
  ExtractedFootnote,
  ExtractedLink,
  ExtractedBlockquote,
  ExtractedHorizontalRule,
} from "@/types/pdfMarkdown";

interface IStructureDetectionEngine {
  analyzeStructure(pages: ExtractedPage[]): PdfMarkdownContent;
}

const HEADING_PATTERNS = [
  /^chapter\s+\d+/i,
  /^chapter\s+[ivxlcdm]+/i,
  /^section\s+\d+/i,
  /^part\s+\d+/i,
  /^appendix\s+[a-z]/i,
  /^abstract$/i,
  /^introduction$/i,
  /^conclusion$/i,
  /^references$/i,
  /^bibliography$/i,
  /^acknowledgment/i,
  /^table of contents$/i,
  /^list of figures$/i,
  /^list of tables$/i,
];

const LIST_BULLET = /^[-•●○◆▪▸►→]\s+/;
const NUMBERED_LIST = /^(\d+[.)]\s+|\([a-z]\)\s+|\([0-9]\)\s+|[a-z][.)]\s+)/;
const BLOCKQUOTE = /^>|^"/;
const CODE_INDENT = /^(\s{4,}|\t)/;
const CODE_FENCE = /^```|^~~~|^<\/?[a-z]+>/;
const HORIZONTAL_RULE = /^[-*_]{3,}$/;
const FOOTNOTE_MARKER = /\[(\d+|[a-z])\]/;
const URL_REGEX = /https?:\/\/[^\s]+/;

export function createStructureDetectionEngine(): IStructureDetectionEngine {
  const analyzeStructure = (pages: ExtractedPage[]): PdfMarkdownContent => {
    // Tables first: their cells must not also become paragraphs /
    // headings (that duplicated every table row in the output).
    const { tables: detectedTables, tableItems } =
      detectTablesFromItems(pages);
    const headings: ExtractedHeading[] = [];
    const paragraphs: ExtractedParagraph[] = [];
    const lists: ExtractedList[] = [];
    const codeBlocks: ExtractedCodeBlock[] = [];
    const footnotes: ExtractedFootnote[] = [];
    const links: ExtractedLink[] = [];
    const blockquotes: ExtractedBlockquote[] = [];
    const horizontalRules: ExtractedHorizontalRule[] = [];

    // Calculate font statistics across all pages
    const fontSizes: number[] = [];
    for (const page of pages) {
      for (const item of page.textItems) {
        fontSizes.push(item.fontSize);
      }
    }

    // Body size = most common size. Only sizes clearly larger than
    // body text are headings; taking the top 6 distinct sizes made
    // every body/table cell a heading.
    const sizeCounts = new Map<number, number>();
    for (const size of fontSizes) {
      sizeCounts.set(size, (sizeCounts.get(size) ?? 0) + 1);
    }
    const bodySize =
      [...sizeCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12;
    const sortedSizes = [...new Set(fontSizes)].sort((a, b) => b - a);
    const headingSizes = sortedSizes
      .filter((size) => size > bodySize * 1.2)
      .slice(0, 6);
    const sizeToLevel = new Map<number, 1 | 2 | 3 | 4 | 5 | 6>();
    headingSizes.forEach((size, i) => {
      sizeToLevel.set(size, Math.min(i + 1, 6) as 1 | 2 | 3 | 4 | 5 | 6);
    });

    // Process each page
    for (const page of pages) {
      // PDF y grows upwards, so reading order is descending y.
      const sortedItems = [...page.textItems].sort(
        (a, b) => b.y - a.y || a.x - b.x
      );

      let currentParagraph = "";
      let paragraphStart: TextItem | null = null;
      let currentList: { type: "bullet" | "numbered"; items: string[] } | null =
        null;
      let currentBlockquote = "";
      let blockquoteStartY = 0;
      let listStartY = 0;
      let currentCodeBlock = "";
      let codeBlockStart: TextItem | null = null;

      const flushParagraph = () => {
        if (currentParagraph.trim() && paragraphStart) {
          paragraphs.push({
            text: currentParagraph.trim(),
            pageIndex: page.pageIndex,
            position: {
              x: paragraphStart.x,
              y: paragraphStart.y,
              width: 0,
              height: 0,
            },
          });
        }
        currentParagraph = "";
        paragraphStart = null;
      };

      const flushList = () => {
        if (currentList && currentList.items.length > 0) {
          lists.push({
            type: currentList.type,
            items: currentList.items,
            pageIndex: page.pageIndex,
            position: { x: 0, y: listStartY },
          });
        }
        currentList = null;
      };

      const flushBlockquote = () => {
        if (currentBlockquote.trim()) {
          blockquotes.push({
            text: currentBlockquote.trim(),
            pageIndex: page.pageIndex,
            position: { x: 0, y: blockquoteStartY },
          });
        }
        currentBlockquote = "";
      };

      const flushCodeBlock = () => {
        if (currentCodeBlock.trim() && codeBlockStart) {
          codeBlocks.push({
            code: currentCodeBlock.trim(),
            pageIndex: page.pageIndex,
            position: { x: codeBlockStart.x, y: codeBlockStart.y },
          });
        }
        currentCodeBlock = "";
        codeBlockStart = null;
      };

      const lineGap = 8;

      for (let i = 0; i < sortedItems.length; i++) {
        const item = sortedItems[i];
        if (tableItems.has(item)) {
          flushParagraph();
          flushList();
          flushBlockquote();
          flushCodeBlock();
          continue;
        }
        const prevItem = i > 0 ? sortedItems[i - 1] : null;

        // Check for large vertical gaps (paragraph break)
        if (prevItem && Math.abs(item.y - prevItem.y) > lineGap * 2.5) {
          flushParagraph();
          flushList();
          flushBlockquote();
        }

        // Detect headings by font size
        const isHeading = sizeToLevel.has(item.fontSize);
        if (isHeading) {
          flushParagraph();
          flushList();
          flushBlockquote();
          flushCodeBlock();

          const level = sizeToLevel.get(item.fontSize)!;
          headings.push({
            level,
            text: item.text.trim(),
            pageIndex: page.pageIndex,
            position: { x: item.x, y: item.y },
          });
          continue;
        }

        // Detect bullet list
        if (LIST_BULLET.test(item.text)) {
          flushParagraph();
          flushBlockquote();
          flushCodeBlock();

          const itemText = item.text.replace(LIST_BULLET, "").trim();
          if (!currentList || currentList.type !== "bullet") {
            flushList();
            currentList = { type: "bullet", items: [] };
            listStartY = item.y;
          }
          currentList.items.push(itemText);
          continue;
        }

        // Detect numbered list
        if (NUMBERED_LIST.test(item.text)) {
          flushParagraph();
          flushBlockquote();
          flushCodeBlock();

          const itemText = item.text
            .replace(NUMBERED_LIST, "")
            .trim();
          if (!currentList || currentList.type !== "numbered") {
            flushList();
            currentList = { type: "numbered", items: [] };
            listStartY = item.y;
          }
          currentList.items.push(itemText);
          continue;
        }

        // Detect blockquote
        if (BLOCKQUOTE.test(item.text)) {
          flushParagraph();
          flushList();
          flushCodeBlock();

          if (!currentBlockquote) blockquoteStartY = item.y;
          currentBlockquote += item.text.replace(/^>\s*/, "") + " ";
          continue;
        }

        // Detect horizontal rule
        if (HORIZONTAL_RULE.test(item.text.trim()) && item.text.trim().length >= 3) {
          flushParagraph();
          flushList();
          flushBlockquote();
          flushCodeBlock();

          horizontalRules.push({
            pageIndex: page.pageIndex,
            y: item.y,
            width: item.width,
          });
          continue;
        }

        // Detect code blocks by indentation or patterns
        if (
          CODE_INDENT.test(item.text) ||
          CODE_FENCE.test(item.text.trim())
        ) {
          flushParagraph();
          flushList();
          flushBlockquote();

          if (!codeBlockStart) {
            codeBlockStart = item;
          }
          currentCodeBlock += item.text + "\n";
          continue;
        }

        // Flush code block if non-code text follows
        if (currentCodeBlock) {
          flushCodeBlock();
        }

        // Regular text - build paragraph
        if (!paragraphStart) {
          paragraphStart = item;
        }
        currentParagraph += item.text + " ";

        // Extract links
        const urlMatch = item.text.match(URL_REGEX);
        if (urlMatch) {
          links.push({
            text: item.text,
            url: urlMatch[0],
            pageIndex: page.pageIndex,
          });
        }

        // Extract footnotes
        const footnoteMatch = item.text.match(FOOTNOTE_MARKER);
        if (footnoteMatch) {
          footnotes.push({
            marker: footnoteMatch[1],
            text: item.text,
            pageIndex: page.pageIndex,
            position: { x: item.x, y: item.y },
          });
        }
      }

      // Flush remaining content
      flushParagraph();
      flushList();
      flushBlockquote();
      flushCodeBlock();
    }

    // Detect heading patterns in text
    const patternHeadings = detectHeadingPatterns(pages);

    return {
      pages,
      title: findDocumentTitle(headings),
      headings: dedupeHeadings([...headings, ...patternHeadings]).sort(
        (a, b) => a.pageIndex - b.pageIndex || b.position.y - a.position.y
      ),
      paragraphs,
      lists,
      tables: detectedTables,
      codeBlocks,
      images: [],
      footnotes,
      links,
      blockquotes,
      horizontalRules,
      pageBreaks: [],
    };
  };

  const detectTablesFromItems = (
    pages: ExtractedPage[]
  ): { tables: ExtractedTable[]; tableItems: Set<TextItem> } => {
    const tables: ExtractedTable[] = [];
    const tableItems = new Set<TextItem>();

    for (const page of pages) {
      if (page.textItems.length < 6) continue;

      // Group items into rows by Y position (PDF y grows upwards,
      // so the first row is the one with the largest y).
      const rowMap = new Map<number, TextItem[]>();
      for (const item of page.textItems) {
        const roundedY = Math.round(item.y / 5) * 5;
        if (!rowMap.has(roundedY)) {
          rowMap.set(roundedY, []);
        }
        rowMap.get(roundedY)!.push(item);
      }

      const rows = Array.from(rowMap.entries())
        .sort(([y1], [y2]) => y2 - y1)
        .map(([, items]) => [...items].sort((a, b) => a.x - b.x));

      // A table is a contiguous run of rows that each have at
      // least 2 columns with a consistent column count. Prose /
      // title rows (1 column) are not table rows.
      let run: TextItem[][] = [];
      const flushRun = () => {
        if (run.length >= 2) {
          for (const row of run) for (const item of row) tableItems.add(item);
          const headers = run[0].map((item) => item.text.trim());
          const dataRows = run
            .slice(1)
            .map((row) => row.map((item) => item.text.trim()));
          tables.push({
            headers,
            rows: dataRows,
            pageIndex: page.pageIndex,
            position: {
              x: Math.min(...run.flat().map((i) => i.x)),
              y: Math.max(...run.flat().map((i) => i.y)),
              width: 0,
              height: 0,
            },
            alignment: headers.map(() => "left" as const),
          });
        }
        run = [];
      };
      for (const row of rows) {
        if (row.length >= 2 && (run.length === 0 || row.length === run[0].length)) {
          run.push(row);
        } else {
          flushRun();
          if (row.length >= 2) run.push(row);
        }
      }
      flushRun();
    }

    return { tables, tableItems };
  };

  const detectHeadingPatterns = (
    pages: ExtractedPage[]
  ): ExtractedHeading[] => {
    const headings: ExtractedHeading[] = [];

    for (const page of pages) {
      for (const item of page.textItems) {
        const text = item.text.trim();
        if (!text) continue;

        for (const pattern of HEADING_PATTERNS) {
          if (pattern.test(text)) {
            headings.push({
              level: 2,
              text,
              pageIndex: page.pageIndex,
              position: { x: item.x, y: item.y },
            });
            break;
          }
        }
      }
    }

    return headings;
  };

  const dedupeHeadings = (all: ExtractedHeading[]): ExtractedHeading[] => {
    const seen = new Set<string>();
    return all.filter((h) => {
      const key = `${h.pageIndex}:${h.text.trim().toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const findDocumentTitle = (headings: ExtractedHeading[]): string => {
    const h1 = headings.find((h) => h.level === 1);
    return h1?.text || "";
  };

  return {
    analyzeStructure,
  };
}
