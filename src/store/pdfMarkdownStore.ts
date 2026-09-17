// ============================================================
// PDF to Markdown - Zustand Store
// ============================================================

import { create } from "zustand";
import type {
  PdfMarkdownDocument,
  PdfMarkdownStatus,
  PdfMarkdownSettings,
  PdfMarkdownContent,
  MarkdownProfile,
  ConversionOptions,
  ConversionResult,
  ExtractedImage,
  PdfMarkdownProgress,
} from "@/types/pdfMarkdown";

export interface PdfMarkdownState {
  // Document
  document: PdfMarkdownDocument | null;
  status: PdfMarkdownStatus;
  progress: PdfMarkdownProgress | null;
  error: string | null;

  // Settings
  settings: PdfMarkdownSettings;

  // Content
  content: PdfMarkdownContent | null;
  markdownResult: ConversionResult | null;
  images: ExtractedImage[];
  markdownPreviewHtml: string;
  previewMode: "pdf" | "markdown" | "split";

  // Conversion state
  isConverting: boolean;
  conversionId: string;

  // Actions
  setStatus: (status: PdfMarkdownStatus) => void;
  setProgress: (progress: PdfMarkdownProgress | null) => void;
  setError: (error: string | null) => void;
  setDocument: (doc: PdfMarkdownDocument | null) => void;
  setMarkdownProfile: (profile: MarkdownProfile) => void;
  setConversionOptions: (options: Partial<ConversionOptions>) => void;
  setContent: (content: PdfMarkdownContent | null) => void;
  setMarkdownResult: (result: ConversionResult | null) => void;
  setImages: (images: ExtractedImage[]) => void;
  setMarkdownPreviewHtml: (html: string) => void;
  setPreviewMode: (mode: "pdf" | "markdown" | "split") => void;
  setIsConverting: (converting: boolean) => void;
  updateSettings: (settings: Partial<PdfMarkdownSettings>) => void;
  reset: () => void;
  cancelConversion: () => void;
}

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

export const usePdfMarkdownStore = create<PdfMarkdownState>((set) => ({
  // Initial state
  document: null,
  status: "idle",
  progress: null,
  error: null,
  settings: { ...defaultSettings },
  content: null,
  markdownResult: null,
  images: [],
  markdownPreviewHtml: "",
  previewMode: "split",
  isConverting: false,
  conversionId: "",

  setStatus: (status) => set({ status }),
  setProgress: (progress) => set({ progress }),
  setError: (error) => set({ error, status: error ? "error" : "idle" }),
  setDocument: (document) => set({ document }),

  setMarkdownProfile: (profile) =>
    set((state) => ({
      settings: { ...state.settings, markdownProfile: profile },
    })),

  setConversionOptions: (options) =>
    set((state) => ({
      settings: {
        ...state.settings,
        conversionOptions: { ...state.settings.conversionOptions, ...options },
      },
    })),

  setContent: (content) => set({ content }),
  setMarkdownResult: (markdownResult) => set({ markdownResult }),
  setImages: (images) => set({ images }),
  setMarkdownPreviewHtml: (markdownPreviewHtml) => set({ markdownPreviewHtml }),
  setPreviewMode: (previewMode) => set({ previewMode }),
  setIsConverting: (isConverting) => set({ isConverting }),

  updateSettings: (newSettings) =>
    set((state) => ({
      settings: {
        ...state.settings,
        ...newSettings,
        conversionOptions: {
          ...state.settings.conversionOptions,
          ...(newSettings.conversionOptions || {}),
        },
        ocrOptions: {
          ...state.settings.ocrOptions,
          ...(newSettings.ocrOptions || {}),
        },
        exportOptions: {
          ...state.settings.exportOptions,
          ...(newSettings.exportOptions || {}),
        },
      },
    })),

  reset: () =>
    set({
      document: null,
      status: "idle",
      progress: null,
      error: null,
      content: null,
      markdownResult: null,
      images: [],
      markdownPreviewHtml: "",
      previewMode: "split",
      isConverting: false,
      conversionId: "",
    }),

  cancelConversion: () =>
    set({
      status: "cancelled",
      isConverting: false,
      progress: null,
    }),
}));
