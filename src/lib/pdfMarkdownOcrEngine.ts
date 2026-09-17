// ============================================================
// PDF Markdown OCR Processing Engine
// ============================================================

import * as pdfjsLib from "pdfjs-dist";
import Tesseract from "tesseract.js";
import type {
  OcrLanguage,
  PdfMarkdownProgress,
  TextItem,
} from "@/types/pdfMarkdown";

interface IPdfMarkdownOcrEngine {
  detectScannedPages(file: File): Promise<number[]>;
  runOcrOnPages(
    file: File,
    pages: number[],
    language: OcrLanguage,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<Map<number, TextItem[]>>;
  cancel(): void;
  dispose(): void;
}

export function createPdfMarkdownOcrEngine(): IPdfMarkdownOcrEngine {
  let abortController: AbortController | null = null;
  let worker: Tesseract.Worker | null = null;

  const initWorker = async (language: OcrLanguage): Promise<Tesseract.Worker> => {
    if (worker) {
      await worker.terminate();
      worker = null;
    }

    const langCode = language === "chi_sim" || language === "chi_tra" 
      ? "chi_sim+eng"
      : language === "jpn"
        ? "jpn+eng"
        : language === "kor"
          ? "kor+eng"
          : language;

    worker = await Tesseract.createWorker(langCode, 1, {
      logger: () => {},
    });

    return worker;
  };

  const detectScannedPages = async (file: File): Promise<number[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const scannedPages: number[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .filter((item) => "str" in item)
        .map((item) => (item as { str: string }).str)
        .join("")
        .trim();

      if (text.length < 50) {
        scannedPages.push(i - 1);
      }
    }

    return scannedPages;
  };

  const runOcrOnPages = async (
    file: File,
    pages: number[],
    language: OcrLanguage,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<Map<number, TextItem[]>> => {
    abortController = new AbortController();
    const signal = abortController.signal;

    try {
      const w = await initWorker(language);
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const results = new Map<number, TextItem[]>();

      for (let i = 0; i < pages.length; i++) {
        if (signal.aborted) throw new Error("OCR cancelled");

        const pageIndex = pages[i];
        onProgress?.({
          phase: "ocr-running",
          current: i + 1,
          total: pages.length,
          message: `OCR processing page ${pageIndex + 1} (${i + 1}/${pages.length})`,
        });

        const page = await pdf.getPage(pageIndex + 1);
        const viewport = page.getViewport({ scale: 2.0 });

        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        await page.render({
          canvasContext: ctx as unknown as CanvasRenderingContext2D,
          viewport,
          canvas,
        }).promise;

        const imageData = canvas.toDataURL("image/png");
        const result = await w.recognize(imageData);
        const data = result.data;

        const textItems: TextItem[] = [];
        for (const block of data.blocks || []) {
          for (const para of block.paragraphs) {
            for (const line of para.lines) {
              for (const word of line.words) {
                textItems.push({
                  text: word.text,
                  x: word.bbox.x0 / 2.0, // Scale back
                  y: word.bbox.y0 / 2.0,
                  width: (word.bbox.x1 - word.bbox.x0) / 2.0,
                  height: (word.bbox.y1 - word.bbox.y0) / 2.0,
                  fontSize: 12,
                  fontFamily: "unknown",
                  fontWeight: "normal",
                  fontStyle: "normal",
                  pageIndex,
                });
              }
            }
          }
        }

        results.set(pageIndex, textItems);
      }

      return results;
    } finally {
      abortController = null;
    }
  };

  const cancel = () => {
    abortController?.abort();
    abortController = null;
  };

  const dispose = async () => {
    cancel();
    if (worker) {
      await worker.terminate();
      worker = null;
    }
  };

  return {
    detectScannedPages,
    runOcrOnPages,
    cancel,
    dispose,
  };
}
