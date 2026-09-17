// ============================================================
// PDF to Markdown - Domain Types
// ============================================================

export interface PdfMarkdownDocument {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  status: PdfMarkdownStatus;
  progress: number;
  error?: string;
  metadata?: PdfMetadata;
  content?: PdfMarkdownContent;
  images?: ExtractedImage[];
  markdown?: string;
  createdAt: Date;
  completedAt?: Date;
  settings: PdfMarkdownSettings;
  conversionId?: string;
  file?: File;
}

export type PdfMarkdownStatus =
  | "idle"
  | "loading"
  | "loaded"
  | "ocr-detecting"
  | "ocr-running"
  | "extracting"
  | "analyzing"
  | "generating"
  | "completed"
  | "error"
  | "cancelled";

export interface PdfMetadata {
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
  keywords?: string[];
  pageCount: number;
  fileSize: number;
}

export interface PdfMarkdownSettings {
  markdownProfile: MarkdownProfile;
  conversionOptions: ConversionOptions;
  ocrOptions: OcrOptions;
  exportOptions: PdfMarkdownExportOptions;
}

export type MarkdownProfile =
  | "standard"
  | "github"
  | "obsidian"
  | "notion"
  | "docusaurus"
  | "mkdocs"
  | "hugo"
  | "jekyll";

export interface ConversionOptions {
  preserveHeadings: boolean;
  preserveLists: boolean;
  preserveTables: boolean;
  extractImages: boolean;
  preserveLinks: boolean;
  preserveFootnotes: boolean;
  preserveMetadata: boolean;
  preservePageBreaks: boolean;
  generateYamlFrontMatter: boolean;
  preserveBlockquotes: boolean;
  preserveCodeBlocks: boolean;
  preserveHorizontalRules: boolean;
}

export interface OcrOptions {
  enabled: boolean;
  autoDetect: boolean;
  language: OcrLanguage;
  confidence: number;
}

export type OcrLanguage =
  | "eng"
  | "fra"
  | "deu"
  | "spa"
  | "ita"
  | "por"
  | "rus"
  | "jpn"
  | "kor"
  | "chi_sim"
  | "chi_tra"
  | "ara"
  | "hin"
  | "tam"
  | "nld"
  | "swe"
  | "nor"
  | "dan"
  | "fin"
  | "tur"
  | "pol"
  | "ces"
  | "ron"
  | "hun"
  | "ell"
  | "heb"
  | "tha"
  | "vie"
  | "ind"
  | "msa"
  | "ukr"
  | "bul"
  | "hrv"
  | "srp"
  | "slk"
  | "slv"
  | "lit"
  | "lav"
  | "est"
  | "cat"
  | "glg"
  | "eus"
  | "afr"
  | "swa"
  | "tgl"
  | "ben"
  | "guj"
  | "pan"
  | "tel"
  | "kan"
  | "mal"
  | "mya"
  | "khm"
  | "lao"
  | "mon"
  | "kat"
  | "amh"
  | "tir"
  | "orm"
  | "som"
  | "hau"
  | "ibo"
  | "yor"
  | "zul"
  | "xho"
  | "sot"
  | "tsn"
  | "tsw"
  | "ssw"
  | "nde"
  | "sna"
  | "mlg"
  | "jav"
  | "sun"
  | "ban"
  | "min"
  | "ace"
  | "bug"
  | "mad"
  | "sunda"
  | "tlh";

export type PdfMarkdownExportFormat =
  | "markdown"
  | "zip"
  | "html"
  | "txt";

export interface PdfMarkdownExportOptions {
  format: PdfMarkdownExportFormat;
  includeImages: boolean;
  includeMetadata: boolean;
  zipPackageName: string;
}

// ============================================================
// Content Extraction Types
// ============================================================

export interface PdfMarkdownContent {
  pages: ExtractedPage[];
  title?: string;
  headings: ExtractedHeading[];
  paragraphs: ExtractedParagraph[];
  lists: ExtractedList[];
  tables: ExtractedTable[];
  codeBlocks: ExtractedCodeBlock[];
  images: ExtractedImage[];
  footnotes: ExtractedFootnote[];
  links: ExtractedLink[];
  blockquotes: ExtractedBlockquote[];
  horizontalRules: ExtractedHorizontalRule[];
  pageBreaks: PageBreak[];
}

export interface ExtractedPage {
  pageIndex: number;
  width: number;
  height: number;
  textItems: TextItem[];
  hasImages: boolean;
  hasText: boolean;
  ocrProcessed: boolean;
}

export interface TextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  color?: string;
  pageIndex: number;
}

export interface ExtractedHeading {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  pageIndex: number;
  position: { x: number; y: number };
}

export interface ExtractedParagraph {
  text: string;
  pageIndex: number;
  position: { x: number; y: number; width: number; height: number };
}

export interface ExtractedList {
  type: "bullet" | "numbered";
  items: string[];
  pageIndex: number;
  position: { x: number; y: number };
}

export interface ExtractedTable {
  headers: string[];
  rows: string[][];
  pageIndex: number;
  position: { x: number; y: number; width: number; height: number };
  alignment: ("left" | "center" | "right")[];
}

export interface ExtractedCodeBlock {
  language?: string;
  code: string;
  pageIndex: number;
  position: { x: number; y: number };
}

export interface ExtractedImage {
  id: string;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl?: string;
  base64?: string;
  format: string;
  size: number;
  filename: string;
}

export interface ExtractedFootnote {
  marker: string;
  text: string;
  pageIndex: number;
  position: { x: number; y: number };
}

export interface ExtractedLink {
  text: string;
  url: string;
  pageIndex: number;
}

export interface ExtractedBlockquote {
  text: string;
  pageIndex: number;
  position: { x: number; y: number };
}

export interface ExtractedHorizontalRule {
  pageIndex: number;
  y: number;
  width: number;
}

export interface PageBreak {
  afterPage: number;
}

// ============================================================
// Conversion Result Types
// ============================================================

export interface ConversionResult {
  markdown: string;
  frontMatter?: string;
  images: ExtractedImage[];
  statistics: ConversionStatistics;
  warnings: string[];
  errors: string[];
}

export interface ConversionStatistics {
  totalPages: number;
  processedPages: number;
  headings: number;
  paragraphs: number;
  lists: number;
  tables: number;
  codeBlocks: number;
  images: number;
  footnotes: number;
  links: number;
  blockquotes: number;
  horizontalRules: number;
  ocrPages: number;
  estimatedTokens: number;
  wordCount: number;
}

export interface PdfMarkdownProgress {
  phase: string;
  current: number;
  total: number;
  message: string;
}

// ============================================================
// Engine Interface Types
// ============================================================

export interface IPdfMarkdownEngine {
  loadPdf(file: File, password?: string): Promise<PdfMetadata>;
  unlockPdf(file: File, password: string): Promise<Blob>;
  detectOcrNeeded(file: File): Promise<boolean>;
  runOcr(file: File, onProgress?: (p: PdfMarkdownProgress) => void): Promise<void>;
  extractContent(file: File, onProgress?: (p: PdfMarkdownProgress) => void): Promise<PdfMarkdownContent>;
  detectStructure(content: PdfMarkdownContent): PdfMarkdownContent;
  generateMarkdown(
    content: PdfMarkdownContent,
    profile: MarkdownProfile,
    options: ConversionOptions
  ): Promise<ConversionResult>;
  extractImages(
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<ExtractedImage[]>;
  preview(markdown: string, profile: MarkdownProfile): string;
  exportMarkdown(
    markdown: string,
    format: PdfMarkdownExportFormat,
    images: ExtractedImage[],
    options: PdfMarkdownExportOptions,
    documentName?: string
  ): Promise<Blob | { blob: Blob; filename: string }[]>;
  cancel(): void;
  dispose(): void;
}
