// ============================================================
// PDF Diagnostics - Phase 33.1
// ============================================================
// Lightweight PDF metadata/diagnostics collector.
// Uses Poppler tools (pdfinfo, pdffonts) when available.
// Falls back to pdf-lib for basic structure parsing.

import { execFileSync } from "child_process";
import * as fs from "fs";

// ── Types ────────────────────────────────────────────────────────────────────

export interface PdfPageGeometry {
  pageNumber: number;
  mediaBox: { x0: number; y0: number; x1: number; y1: number } | null;
  cropBox: { x0: number; y0: number; x1: number; y1: number } | null;
  rotation: number;
  width: number;
  height: number;
}

export interface PdfFontEntry {
  name: string;
  type: string;
  encoding: string;
  embedded: boolean;
  subsetted: boolean;
  unicode: boolean;
  objectId: number;
  generation: number;
}

export interface PdfDiagnosticsResult {
  // Basic
  pageCount: number;
  pdfVersion: string;
  fileSize: number;
  producer: string;
  creator: string;
  author: string;
  title: string;

  // Geometry
  pages: PdfPageGeometry[];
  geometryValid: boolean;
  geometryIssues: string[];

  // Fonts
  fonts: PdfFontEntry[];
  embeddedFontCount: number;
  subsettedFontCount: number;
  notEmbeddedFonts: string[];
  problematicFonts: string[];

  // Content
  hasImages: boolean;
  hasAnnotations: boolean;

  // Overall
  valid: boolean;
  errors: string[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function execTool(
  command: string,
  args: string[],
  timeoutMs = 30000
): { stdout: string; stderr: string; exitCode: number } {
  try {
    const stdout = execFileSync(command, args, {
      encoding: "utf-8",
      timeout: timeoutMs,
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { stdout, stderr: "", exitCode: 0 };
  } catch (err: any) {
    return {
      stdout: err.stdout || "",
      stderr: err.stderr || err.message || "",
      exitCode: err.status || 1,
    };
  }
}

function hasTool(tool: string): boolean {
  try {
    execFileSync("which", [tool], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

// ── pdfinfo Parsing ──────────────────────────────────────────────────────────

function parsePdfInfo(pdfPath: string): Partial<PdfDiagnosticsResult> {
  const result = execTool("pdfinfo", [pdfPath]);
  if (result.exitCode !== 0) {
    return {
      pageCount: 0,
      pdfVersion: "",
      fileSize: 0,
      producer: "",
      creator: "",
      author: "",
      title: "",
    };
  }

  const lines = result.stdout.split("\n");
  const info: Record<string, string> = {};
  for (const line of lines) {
    const colonIdx = line.indexOf(":");
    if (colonIdx > 0) {
      const key = line.substring(0, colonIdx).trim();
      const value = line.substring(colonIdx + 1).trim();
      info[key] = value;
    }
  }

  return {
    pageCount: parseInt(info["Pages"] || "0", 10),
    pdfVersion: info["PDF version"] || "",
    fileSize: parseInt(info["File size"]?.replace(/[^0-9]/g, "") || "0", 10),
    producer: info["Producer"] || "",
    creator: info["Creator"] || "",
    author: info["Author"] || "",
    title: info["Title"] || "",
  };
}

// ── pdffonts Parsing ─────────────────────────────────────────────────────────

function parsePdfFonts(pdfPath: string): PdfFontEntry[] {
  const result = execTool("pdffonts", [pdfPath]);
  if (result.exitCode !== 0) return [];

  const lines = result.stdout.split("\n");
  const fonts: PdfFontEntry[] = [];

  for (let i = 3; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = line.split(/\s+/);
    if (parts.length < 7) continue;

    fonts.push({
      name: parts[0],
      type: parts[1],
      encoding: parts[2],
      embedded: parts[3] === "yes",
      subsetted: parts[4] === "yes",
      unicode: parts[5] === "yes",
      objectId: parseInt(parts[6], 10),
      generation: parts.length > 7 ? parseInt(parts[7], 10) : 0,
    });
  }

  return fonts;
}

// ── Geometry Extraction ──────────────────────────────────────────────────────

function extractPageGeometry(pdfPath: string): PdfPageGeometry[] {
  const result = execTool("pdfinfo", ["-f", "1", "-l", "999", pdfPath]);
  if (result.exitCode !== 0) return [];

  const lines = result.stdout.split("\n");
  const pages: PdfPageGeometry[] = [];
  let currentPage = 0;

  for (const line of lines) {
    const pageMatch = line.match(
      /Page\s+(\d+)\s+size:\s+([\d.]+)\s+x\s+([\d.]+)\s+pts/
    );
    if (pageMatch) {
      currentPage = parseInt(pageMatch[1], 10);
      const width = parseFloat(pageMatch[2]);
      const height = parseFloat(pageMatch[3]);

      pages.push({
        pageNumber: currentPage,
        mediaBox: { x0: 0, y0: 0, x1: width, y1: height },
        cropBox: { x0: 0, y0: 0, x1: width, y1: height },
        rotation: 0,
        width,
        height,
      });
    }

    const rotMatch = line.match(/Page\s+(\d+)\s+rotation:\s+(\d+)/);
    if (rotMatch) {
      const pageNum = parseInt(rotMatch[1], 10);
      const rotation = parseInt(rotMatch[2], 10);
      const page = pages.find((p) => p.pageNumber === pageNum);
      if (page) page.rotation = rotation;
    }
  }

  return pages;
}

// ── Geometry Validation ──────────────────────────────────────────────────────

function validateGeometry(pages: PdfPageGeometry[]): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];

  for (const page of pages) {
    if (!page.mediaBox) {
      issues.push(`Page ${page.pageNumber}: Missing MediaBox`);
    } else {
      const { x0, y0, x1, y1 } = page.mediaBox;
      if (x1 <= x0 || y1 <= y0) {
        issues.push(
          `Page ${page.pageNumber}: Invalid MediaBox [${x0}, ${y0}, ${x1}, ${y1}]`
        );
      }
      if (x1 - x0 < 1 || y1 - y0 < 1) {
        issues.push(
          `Page ${page.pageNumber}: Suspiciously small MediaBox [${x0}, ${y0}, ${x1}, ${y1}]`
        );
      }
    }

    if (page.width < 1 || page.height < 1) {
      issues.push(
        `Page ${page.pageNumber}: Invalid dimensions ${page.width}x${page.height}`
      );
    }

    if (![0, 90, 180, 270].includes(page.rotation)) {
      issues.push(
        `Page ${page.pageNumber}: Unusual rotation ${page.rotation}°`
      );
    }

    if (page.cropBox && page.mediaBox) {
      const cb = page.cropBox;
      const mb = page.mediaBox;
      if (cb.x0 < mb.x0 || cb.y0 < mb.y0 || cb.x1 > mb.x1 || cb.y1 > mb.y1) {
        issues.push(
          `Page ${page.pageNumber}: CropBox extends beyond MediaBox`
        );
      }
    }
  }

  return { valid: issues.length === 0, issues };
}

// ── Font Analysis ────────────────────────────────────────────────────────────

function analyzeFonts(fonts: PdfFontEntry[]): {
  embeddedCount: number;
  subsettedCount: number;
  notEmbedded: string[];
  problematic: string[];
} {
  const notEmbedded: string[] = [];
  const problematic: string[] = [];

  for (const font of fonts) {
    if (!font.embedded) {
      notEmbedded.push(font.name);
      problematic.push(
        `${font.name} (NOT EMBEDDED - viewer substitution likely)`
      );
    } else if (!font.subsetted && !font.unicode) {
      problematic.push(
        `${font.name} (embedded but no Unicode mapping - text selection issues)`
      );
    }
  }

  return {
    embeddedCount: fonts.filter((f) => f.embedded).length,
    subsettedCount: fonts.filter((f) => f.subsetted).length,
    notEmbedded,
    problematic,
  };
}

// ── Content Analysis ─────────────────────────────────────────────────────────

function analyzeContent(pdfPath: string): {
  hasImages: boolean;
  hasAnnotations: boolean;
} {
  const imageResult = execTool("pdfimages", ["-list", pdfPath]);
  const hasImages =
    imageResult.exitCode === 0 &&
    imageResult.stdout.split("\n").filter((l) => l.trim()).length > 3;

  const infoResult = execTool("pdfinfo", [pdfPath]);
  const hasAnnotations =
    infoResult.stdout.includes("Form:") &&
    !infoResult.stdout.includes("Form: none");

  return { hasImages, hasAnnotations };
}

// ── Main ─────────────────────────────────────────────────────────────────────

export function collectPdfDiagnostics(pdfPath: string): PdfDiagnosticsResult {
  if (!fs.existsSync(pdfPath)) {
    return {
      pageCount: 0,
      pdfVersion: "",
      fileSize: 0,
      producer: "",
      creator: "",
      author: "",
      title: "",
      pages: [],
      geometryValid: false,
      geometryIssues: [`File not found: ${pdfPath}`],
      fonts: [],
      embeddedFontCount: 0,
      subsettedFontCount: 0,
      notEmbeddedFonts: [],
      problematicFonts: [],
      hasImages: false,
      hasAnnotations: false,
      valid: false,
      errors: [`File not found: ${pdfPath}`],
    };
  }

  const basicInfo = parsePdfInfo(pdfPath);
  const fonts = parsePdfFonts(pdfPath);
  const fontAnalysis = analyzeFonts(fonts);
  const pages = extractPageGeometry(pdfPath);
  const geometry = validateGeometry(pages);
  const content = analyzeContent(pdfPath);

  const errors: string[] = [];
  if (basicInfo.pageCount === 0) {
    errors.push("PDF has 0 pages or could not be parsed");
  }
  if (fontAnalysis.notEmbedded.length > 0) {
    errors.push(`Fonts not embedded: ${fontAnalysis.notEmbedded.join(", ")}`);
  }
  if (geometry.issues.length > 0) {
    errors.push(...geometry.issues);
  }

  return {
    pageCount: basicInfo.pageCount || 0,
    pdfVersion: basicInfo.pdfVersion || "",
    fileSize: basicInfo.fileSize || 0,
    producer: basicInfo.producer || "",
    creator: basicInfo.creator || "",
    author: basicInfo.author || "",
    title: basicInfo.title || "",
    pages,
    geometryValid: geometry.valid,
    geometryIssues: geometry.issues,
    fonts,
    embeddedFontCount: fontAnalysis.embeddedCount,
    subsettedFontCount: fontAnalysis.subsettedCount,
    notEmbeddedFonts: fontAnalysis.notEmbedded,
    problematicFonts: fontAnalysis.problematic,
    hasImages: content.hasImages,
    hasAnnotations: content.hasAnnotations,
    valid: errors.length === 0,
    errors,
  };
}
