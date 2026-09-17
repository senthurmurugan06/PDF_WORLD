// ============================================================
// Document Parser - PDF Content Extraction
// ============================================================

import * as pdfjsLib from "pdfjs-dist";
import type {
  PdfMetadata,
  ExtractedPage,
  TextItem,
  PdfMarkdownProgress,
} from "@/types/pdfMarkdown";

export interface PdfMarkdownDocumentParser {
  extractPages(
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void,
    signal?: AbortSignal
  ): Promise<ExtractedPage[]>;
  extractMetadata(file: File): Promise<PdfMetadata>;
  detectOcrNeeded(file: File): Promise<boolean>;
  getPageCount(file: File): Promise<number>;
  dispose(): void;
}

// Set worker source
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export function createDocumentParser(): PdfMarkdownDocumentParser {
  let abortController: AbortController | null = null;

  const extractPages = async (
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void,
    signal?: AbortSignal
  ): Promise<ExtractedPage[]> => {
    abortController = new AbortController();
    const combinedSignal = signal
      ? AbortSignal.any([signal, abortController.signal])
      : abortController.signal;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pages: ExtractedPage[] = [];
      const totalPages = pdf.numPages;

      for (let i = 1; i <= totalPages; i++) {
        if (combinedSignal.aborted) {
          throw new Error("Conversion cancelled");
        }

        onProgress?.({
          phase: "extracting",
          current: i,
          total: totalPages,
          message: `Extracting page ${i} of ${totalPages}`,
        });

        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const viewport = page.getViewport({ scale: 1.0 });

        const textItems: TextItem[] = [];
        let hasText = false;

        for (const item of textContent.items) {
          if ("str" in item) {
            const strItem = item as {
              str: string;
              transform: number[];
              width: number;
              height: number;
              fontName: string;
            };
            if (strItem.str.trim().length > 0) {
              hasText = true;
              const fontSize = Math.abs(strItem.transform[3]) || 12;
              const isBold = strItem.fontName?.includes("Bold") || false;
              const isItalic =
                strItem.fontName?.includes("Italic") ||
                strItem.fontName?.includes("Oblique") ||
                false;

              textItems.push({
                text: strItem.str,
                x: strItem.transform[4],
                y: strItem.transform[5],
                width: strItem.width,
                height: strItem.height,
                fontSize,
                fontFamily: strItem.fontName || "unknown",
                fontWeight: isBold ? "bold" : "normal",
                fontStyle: isItalic ? "italic" : "normal",
                pageIndex: i - 1,
              });
            }
          }
        }

        // Check for images via operator list
        let hasImages = false;
        try {
          const opList = await page.getOperatorList();
          for (const op of opList.fnArray) {
            if (op === pdfjsLib.OPS.paintImageXObject) {
              hasImages = true;
              break;
            }
          }
        } catch {
          // Operator list may not be available
        }

        pages.push({
          pageIndex: i - 1,
          width: viewport.width,
          height: viewport.height,
          textItems,
          hasImages,
          hasText,
          ocrProcessed: false,
        });
      }

      return pages;
    } finally {
      abortController = null;
    }
  };

  const extractMetadata = async (file: File): Promise<PdfMetadata> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const meta = await pdf.getMetadata();
    const info = (meta.info || {}) as Record<string, unknown>;

    return {
      title: (info.Title as string) || undefined,
      author: (info.Author as string) || undefined,
      subject: (info.Subject as string) || undefined,
      creator: (info.Creator as string) || undefined,
      producer: (info.Producer as string) || undefined,
      creationDate: info.CreationDate
        ? new Date(String(info.CreationDate))
        : undefined,
      modificationDate: info.ModDate
        ? new Date(String(info.ModDate))
        : undefined,
      keywords: info.Keywords
        ? String(info.Keywords)
            .split(/[,;]+/)
            .map((k) => k.trim())
            .filter(Boolean)
        : [],
      pageCount: pdf.numPages,
      fileSize: file.size,
    };
  };

  const detectOcrNeeded = async (file: File): Promise<boolean> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const sampleSize = Math.min(3, pdf.numPages);
    let totalChars = 0;
    let pagesWithText = 0;

    for (let i = 1; i <= sampleSize; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .filter((item) => "str" in item)
        .map((item) => (item as { str: string }).str)
        .join("");
      totalChars += text.length;
      if (text.trim().length > 50) pagesWithText++;
    }

    return totalChars / sampleSize < 50 && pagesWithText === 0;
  };

  const getPageCount = async (file: File): Promise<number> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    return pdf.numPages;
  };

  const dispose = () => {
    abortController?.abort();
    abortController = null;
  };

  return {
    extractPages,
    extractMetadata,
    detectOcrNeeded,
    getPageCount,
    dispose,
  };
}
