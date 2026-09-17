// ============================================================
// PDF Markdown Engine - Orchestrator
// ============================================================

import { createDocumentParser } from "./documentParser";
import { createStructureDetectionEngine } from "./structureDetectionEngine";
import { createMarkdownGenerator } from "./markdownGenerator";
import { createImageExtractionEngine } from "./imageExtractionEngine";
import { createPdfMarkdownOcrEngine } from "./pdfMarkdownOcrEngine";
import { createPdfMarkdownExportEngine } from "./pdfMarkdownExportEngine";
import type {
  IPdfMarkdownEngine,
  PdfMetadata,
  PdfMarkdownContent,
  PdfMarkdownSettings,
  MarkdownProfile,
  ConversionOptions,
  ConversionResult,
  ExtractedImage,
  PdfMarkdownExportFormat,
  PdfMarkdownExportOptions,
  PdfMarkdownProgress,
} from "@/types/pdfMarkdown";

const defaultSettings: PdfMarkdownSettings = {
  markdownProfile: "standard",
  conversionOptions: {
    preserveHeadings: true,
    preserveLists: true,
    preserveTables: true,
    extractImages: true,
    preserveLinks: true,
    preserveFootnotes: true,
    preserveMetadata: true,
    preservePageBreaks: false,
    generateYamlFrontMatter: false,
    preserveBlockquotes: true,
    preserveCodeBlocks: true,
    preserveHorizontalRules: true,
  },
  ocrOptions: {
    enabled: true,
    autoDetect: true,
    language: "eng",
    confidence: 0.6,
  },
  exportOptions: {
    format: "markdown",
    includeImages: true,
    includeMetadata: true,
    zipPackageName: "converted-document",
  },
};

export function createPdfMarkdownEngine(): IPdfMarkdownEngine {
  const parser = createDocumentParser();
  const structureEngine = createStructureDetectionEngine();
  const markdownGen = createMarkdownGenerator();
  const imageEngine = createImageExtractionEngine();
  const ocrEngine = createPdfMarkdownOcrEngine();
  const exportEngine = createPdfMarkdownExportEngine();

  let currentSettings = { ...defaultSettings };
  let currentImages: ExtractedImage[] = [];

  const loadPdf = async (
    file: File,
    _password?: string
  ): Promise<PdfMetadata> => {
    return parser.extractMetadata(file);
  };

  const unlockPdf = async (
    file: File,
    password: string
  ): Promise<Blob> => {
    const arrayBuffer = await file.arrayBuffer();
    try {
      await pdfjsLib.getDocument({
        data: arrayBuffer,
        password,
      }).promise;
      return new Blob([arrayBuffer], { type: "application/pdf" });
    } catch (e) {
      if (
        e instanceof Error &&
        e.message.includes("password")
      ) {
        throw new Error("Invalid password");
      }
      throw e;
    }
  };

  const detectOcrNeeded = async (file: File): Promise<boolean> => {
    return parser.detectOcrNeeded(file);
  };

  const runOcr = async (
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<void> => {
    const scannedPages = await ocrEngine.detectScannedPages(file);
    if (scannedPages.length > 0) {
      await ocrEngine.runOcrOnPages(
        file,
        scannedPages,
        currentSettings.ocrOptions.language,
        onProgress
      );
    }
  };

  const extractContent = async (
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<PdfMarkdownContent> => {
    onProgress?.({
      phase: "extracting",
      current: 0,
      total: 100,
      message: "Extracting text content...",
    });

    const pages = await parser.extractPages(file, onProgress);

    // Merge OCR text if available
    if (currentSettings.ocrOptions.enabled) {
      const scannedPages = await ocrEngine.detectScannedPages(file);
      if (scannedPages.length > 0) {
        onProgress?.({
          phase: "ocr-running",
          current: 0,
          total: scannedPages.length,
          message: `Running OCR on ${scannedPages.length} pages...`,
        });

        const ocrResults = await ocrEngine.runOcrOnPages(
          file,
          scannedPages,
          currentSettings.ocrOptions.language,
          onProgress
        );

        for (const [pageIndex, ocrItems] of ocrResults) {
          if (pageIndex < pages.length && ocrItems.length > 0) {
            pages[pageIndex].textItems = ocrItems;
            pages[pageIndex].hasText = true;
            pages[pageIndex].ocrProcessed = true;
          }
        }
      }
    }

    // Analyze structure
    onProgress?.({
      phase: "analyzing",
      current: 50,
      total: 100,
      message: "Analyzing document structure...",
    });

    const content = structureEngine.analyzeStructure(pages);

    // Extract images
    if (currentSettings.conversionOptions.extractImages) {
      onProgress?.({
        phase: "images",
        current: 75,
        total: 100,
        message: "Extracting images...",
      });

      currentImages = await imageEngine.extractImages(file, onProgress);
      content.images = currentImages;
    }

    onProgress?.({
      phase: "completed",
      current: 100,
      total: 100,
      message: "Content extraction complete",
    });

    return content;
  };

  const detectStructure = (content: PdfMarkdownContent): PdfMarkdownContent => {
    return structureEngine.analyzeStructure(content.pages);
  };

  const generateMarkdown = async (
    content: PdfMarkdownContent,
    profile: MarkdownProfile,
    options: ConversionOptions
  ): Promise<ConversionResult> => {
    const result = await markdownGen.generate(
      content,
      profile,
      options
    );

    return result;
  };

  const extractImages = async (
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<ExtractedImage[]> => {
    return imageEngine.extractImages(file, onProgress);
  };

  const preview = (markdown: string, profile: MarkdownProfile): string => {
    return markdownGen.generatePreview(markdown, profile);
  };

  const exportMarkdown = async (
    markdown: string,
    format: PdfMarkdownExportFormat,
    images: ExtractedImage[],
    options: PdfMarkdownExportOptions,
    documentName: string = "document"
  ): Promise<Blob | { blob: Blob; filename: string }[]> => {
    return exportEngine.exportMarkdown(
      markdown,
      format,
      images,
      options,
      documentName
    );
  };

  const cancel = () => {
    ocrEngine.cancel();
  };

  const dispose = () => {
    cancel();
    ocrEngine.dispose();
    currentImages = [];
  };

  return {
    loadPdf,
    unlockPdf,
    detectOcrNeeded,
    runOcr,
    extractContent,
    detectStructure,
    generateMarkdown,
    extractImages,
    preview,
    exportMarkdown,
    cancel,
    dispose,
  };
}

// Import pdfjs-dist at module level for unlockPdf
import * as pdfjsLib from "pdfjs-dist";
