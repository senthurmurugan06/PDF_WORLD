// ============================================================
// PDF Render Validator - Phase 33.1
// ============================================================
// Validates PDF rendering quality and viewer compatibility
// using Poppler tools (pdfinfo, pdffonts, pdftoppm).

import { execFileSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

// ── Types ────────────────────────────────────────────────────────────────────

export interface PdfPageInfo {
  pageNumber: number;
  mediaBox: { x0: number; y0: number; x1: number; y1: number } | null;
  cropBox: { x0: number; y0: number; x1: number; y1: number } | null;
  rotation: number;
  width: number;
  height: number;
}

export interface PdfFontInfo {
  name: string;
  type: string;
  encoding: string;
  embedded: boolean;
  subsetted: boolean;
  unicode: boolean;
  objectId: number;
  generation: number;
}

export interface PdfRenderResult {
  pageNumber: number;
  success: boolean;
  outputPath?: string;
  width?: number;
  height?: number;
  renderDurationMs: number;
  error?: string;
}

export interface PdfDiagnostics {
  // Basic info
  pageCount: number;
  pdfVersion: string;
  fileSize: number;
  producer: string;
  creator: string;
  author: string;
  title: string;

  // Geometry
  pages: PdfPageInfo[];
  geometryValid: boolean;
  geometryIssues: string[];

  // Fonts
  fonts: PdfFontInfo[];
  embeddedFontCount: number;
  subsettedFontCount: number;
  notEmbeddedFonts: string[];
  problematicFonts: string[];

  // Content
  hasImages: boolean;
  hasAnnotations: boolean;
  hasTransparency: boolean;

  // Rendering
  renderResults: PdfRenderResult[];
  renderedPageCount: number;
  renderSuccessCount: number;
  renderFailCount: number;
  totalRenderDurationMs: number;
  failedRenderPages: number[];

  // Viewer compatibility
  viewerCompatibility: "STANDARD_RENDERER_PASS" | "STANDARD_RENDERER_FAIL" | "VIEWER_SPECIFIC_ISSUE" | "UNKNOWN";
  compatibilityNotes: string[];
}

// ── Tool Execution ───────────────────────────────────────────────────────────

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

function parsePdfInfo(pdfPath: string): Partial<PdfDiagnostics> {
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

function parsePdfFonts(pdfPath: string): PdfFontInfo[] {
  const result = execTool("pdffonts", [pdfPath]);
  if (result.exitCode !== 0) return [];

  const lines = result.stdout.split("\n");
  const fonts: PdfFontInfo[] = [];

  // Skip header lines (first 3 lines: header + separator + separator)
  for (let i = 3; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Parse: name  type  encoding  emb  sub  uni  object ID  generation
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

// ── Geometry Validation ──────────────────────────────────────────────────────

function validateGeometry(pages: PdfPageInfo[]): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];

  for (const page of pages) {
    // Check MediaBox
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

    // Check dimensions
    if (page.width < 1 || page.height < 1) {
      issues.push(
        `Page ${page.pageNumber}: Invalid dimensions ${page.width}x${page.height}`
      );
    }

    // Check unusual rotation
    if (![0, 90, 180, 270].includes(page.rotation)) {
      issues.push(
        `Page ${page.pageNumber}: Unusual rotation ${page.rotation}°`
      );
    }

    // Check CropBox consistency with MediaBox
    if (page.cropBox && page.mediaBox) {
      const cb = page.cropBox;
      const mb = page.mediaBox;
      if (
        cb.x0 < mb.x0 ||
        cb.y0 < mb.y0 ||
        cb.x1 > mb.x1 ||
        cb.y1 > mb.y1
      ) {
        issues.push(
          `Page ${page.pageNumber}: CropBox extends beyond MediaBox`
        );
      }
    }
  }

  return { valid: issues.length === 0, issues };
}

// ── Font Analysis ────────────────────────────────────────────────────────────

function analyzeFonts(fonts: PdfFontInfo[]): {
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
      // Non-embedded fonts rely on viewer having the font installed
      // This is a common source of rendering differences
      problematic.push(
        `${font.name} (NOT EMBEDDED - viewer substitution likely)`
      );
    } else if (!font.subsetted && !font.unicode) {
      problematic.push(
        `${font.name} (embedded but no Unicode mapping - may cause text selection issues)`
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

// ── PDF Content Analysis ─────────────────────────────────────────────────────

function analyzePdfContent(pdfPath: string): {
  hasImages: boolean;
  hasAnnotations: boolean;
  hasTransparency: boolean;
} {
  const result = execTool("pdfimages", ["-list", pdfPath]);
  const hasImages =
    result.exitCode === 0 &&
    result.stdout.split("\n").filter((l) => l.trim()).length > 3; // header lines

  // Use pdfinfo for basic checks
  const infoResult = execTool("pdfinfo", [pdfPath]);
  const infoStr = infoResult.stdout;

  // Check for form fields (annotations)
  const hasAnnotations =
    infoStr.includes("Form:") && !infoStr.includes("Form: none");

  // Transparency is hard to detect without parsing content streams
  // We'll do a basic check via pdftoppm success
  const hasTransparency = false; // Would need content stream parsing

  return { hasImages, hasAnnotations, hasTransparency };
}

// ── Rendering ────────────────────────────────────────────────────────────────

function renderPdfPages(
  pdfPath: string,
  outputDir: string,
  dpi = 150
): PdfRenderResult[] {
  if (!hasTool("pdftoppm")) {
    return [];
  }

  // Ensure output directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const prefix = path.join(
    outputDir,
    path.basename(pdfPath, path.extname(pdfPath))
  );

  const startTime = Date.now();
  const result = execTool(
    "pdftoppm",
    ["-r", String(dpi), "-png", pdfPath, prefix],
    120000
  );
  const totalDuration = Date.now() - startTime;

  // Find rendered files
  const renderedFiles = fs
    .readdirSync(outputDir)
    .filter((f) => f.startsWith(path.basename(pdfPath, path.extname(pdfPath))) && f.endsWith(".png"))
    .sort();

  const results: PdfRenderResult[] = [];
  const totalPages = renderedFiles.length;

  for (let i = 0; i < totalPages; i++) {
    const filePath = path.join(outputDir, renderedFiles[i]);
    const exists = fs.existsSync(filePath);
    const stat = exists ? fs.statSync(filePath) : null;

    results.push({
      pageNumber: i + 1,
      success: exists && (stat?.size || 0) > 0,
      outputPath: exists ? filePath : undefined,
      renderDurationMs: Math.round(totalDuration / totalPages),
      error: !exists ? "PNG file not created" : undefined,
    });
  }

  return results;
}

// ── Page Geometry Extraction ─────────────────────────────────────────────────

function extractPageGeometry(pdfPath: string): PdfPageInfo[] {
  const result = execTool("pdfinfo", ["-f", "1", "-l", "999", pdfPath]);
  if (result.exitCode !== 0) return [];

  // Parse page info from pdfinfo output
  const lines = result.stdout.split("\n");
  const pages: PdfPageInfo[] = [];
  let currentPage = 0;

  for (const line of lines) {
    // Page info lines: "Page 1 size: 612 x 792 pts (letter)"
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

    // Rotation info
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

// ── Main Diagnostics Function ────────────────────────────────────────────────

export function runPdfDiagnostics(
  pdfPath: string,
  renderOutputDir?: string
): PdfDiagnostics {
  if (!fs.existsSync(pdfPath)) {
    throw new Error(`PDF not found: ${pdfPath}`);
  }

  // Create temp render dir if not provided
  const tmpRenderDir =
    renderOutputDir || fs.mkdtempSync(path.join(os.tmpdir(), "pdf-render-"));
  const shouldCleanup = !renderOutputDir;

  try {
    // Basic info
    const basicInfo = parsePdfInfo(pdfPath);

    // Fonts
    const fonts = parsePdfFonts(pdfPath);
    const fontAnalysis = analyzeFonts(fonts);

    // Geometry
    const pages = extractPageGeometry(pdfPath);
    const geometry = validateGeometry(pages);

    // Content
    const content = analyzePdfContent(pdfPath);

    // Render pages
    const renderResults = renderPdfPages(pdfPath, tmpRenderDir);
    const renderSuccessCount = renderResults.filter((r) => r.success).length;
    const renderFailCount = renderResults.filter((r) => !r.success).length;
    const failedRenderPages = renderResults
      .filter((r) => !r.success)
      .map((r) => r.pageNumber);

    // Determine viewer compatibility
    let viewerCompatibility: PdfDiagnostics["viewerCompatibility"] = "UNKNOWN";
    const compatibilityNotes: string[] = [];

    if (renderFailCount > 0) {
      viewerCompatibility = "STANDARD_RENDERER_FAIL";
      compatibilityNotes.push(
        `pdftoppm failed to render ${renderFailCount} page(s): ${failedRenderPages.join(", ")}`
      );
    } else if (fontAnalysis.notEmbedded.length > 0) {
      viewerCompatibility = "VIEWER_SPECIFIC_ISSUE";
      compatibilityNotes.push(
        `Fonts not embedded: ${fontAnalysis.notEmbedded.join(", ")}. These fonts rely on viewer-installed fonts.`
      );
    } else if (geometry.issues.length > 0) {
      viewerCompatibility = "STANDARD_RENDERER_FAIL";
      compatibilityNotes.push(
        `Geometry issues: ${geometry.issues.join("; ")}`
      );
    } else if (renderSuccessCount === basicInfo.pageCount && basicInfo.pageCount > 0) {
      viewerCompatibility = "STANDARD_RENDERER_PASS";
      compatibilityNotes.push(
        `All ${renderSuccessCount} pages rendered successfully with standard renderer (pdftoppm/poppler).`
      );
    } else if (basicInfo.pageCount === 0) {
      viewerCompatibility = "STANDARD_RENDERER_FAIL";
      compatibilityNotes.push("PDF has 0 pages or could not be parsed.");
    }

    if (fontAnalysis.problematic.length > 0) {
      compatibilityNotes.push(
        `Font issues: ${fontAnalysis.problematic.join("; ")}`
      );
    }

    return {
      // Basic
      pageCount: basicInfo.pageCount || 0,
      pdfVersion: basicInfo.pdfVersion || "",
      fileSize: basicInfo.fileSize || 0,
      producer: basicInfo.producer || "",
      creator: basicInfo.creator || "",
      author: basicInfo.author || "",
      title: basicInfo.title || "",

      // Geometry
      pages,
      geometryValid: geometry.valid,
      geometryIssues: geometry.issues,

      // Fonts
      fonts,
      embeddedFontCount: fontAnalysis.embeddedCount,
      subsettedFontCount: fontAnalysis.subsettedCount,
      notEmbeddedFonts: fontAnalysis.notEmbedded,
      problematicFonts: fontAnalysis.problematic,

      // Content
      hasImages: content.hasImages,
      hasAnnotations: content.hasAnnotations,
      hasTransparency: content.hasTransparency,

      // Rendering
      renderResults,
      renderedPageCount: renderResults.length,
      renderSuccessCount,
      renderFailCount,
      totalRenderDurationMs: renderResults.reduce(
        (sum, r) => sum + r.renderDurationMs,
        0
      ),
      failedRenderPages,

      // Compatibility
      viewerCompatibility,
      compatibilityNotes,
    };
  } finally {
    if (shouldCleanup) {
      fs.rmSync(tmpRenderDir, { recursive: true, force: true });
    }
  }
}

// ── Comparison Function ──────────────────────────────────────────────────────

export interface PdfComparisonResult {
  pdf1Path: string;
  pdf2Path: string;
  pdf1Diagnostics: PdfDiagnostics;
  pdf2Diagnostics: PdfDiagnostics;

  // Structural comparison
  pageCountMatch: boolean;
  producerMatch: boolean;
  geometryMatch: boolean;
  fontCountMatch: boolean;
  embeddedFontsMatch: boolean;

  // Rendered comparison
  renderedPageCountMatch: boolean;
  renderedSizeSimilarity: number; // 0-1, how similar the rendered PNG sizes are

  // Verdict
  areEquivalent: boolean;
  equivalenceNotes: string[];
}

export function comparePdfs(
  pdf1Path: string,
  pdf2Path: string,
  renderDir?: string
): PdfComparisonResult {
  const dir1 = renderDir
    ? path.join(renderDir, "pdf1")
    : fs.mkdtempSync(path.join(os.tmpdir(), "pdf-comp-1-"));
  const dir2 = renderDir
    ? path.join(renderDir, "pdf2")
    : fs.mkdtempSync(path.join(os.tmpdir(), "pdf-comp-2-"));

  const shouldCleanup = !renderDir;

  try {
    const diag1 = runPdfDiagnostics(pdf1Path, dir1);
    const diag2 = runPdfDiagnostics(pdf2Path, dir2);

    const pageCountMatch = diag1.pageCount === diag2.pageCount;
    const producerMatch = diag1.producer === diag2.producer;
    const geometryMatch =
      diag1.pages.length === diag2.pages.length &&
      diag1.pages.every(
        (p, i) =>
          p.width === diag2.pages[i]?.width &&
          p.height === diag2.pages[i]?.height
      );
    const fontCountMatch = diag1.fonts.length === diag2.fonts.length;
    const embeddedFontsMatch =
      diag1.embeddedFontCount === diag2.embeddedFontCount;

    const renderedPageCountMatch =
      diag1.renderedPageCount === diag2.renderedPageCount;

    // Compare rendered PNG file sizes as a proxy for visual similarity
    let renderedSizeSimilarity = 1;
    if (diag1.renderResults.length === diag2.renderResults.length) {
      let totalSimilarity = 0;
      for (let i = 0; i < diag1.renderResults.length; i++) {
        const r1 = diag1.renderResults[i];
        const r2 = diag2.renderResults[i];
        if (r1.outputPath && r2.outputPath && fs.existsSync(r1.outputPath) && fs.existsSync(r2.outputPath)) {
          const size1 = fs.statSync(r1.outputPath).size;
          const size2 = fs.statSync(r2.outputPath).size;
          const max = Math.max(size1, size2);
          const min = Math.min(size1, size2);
          totalSimilarity += max > 0 ? min / max : 1;
        }
      }
      renderedSizeSimilarity = diag1.renderResults.length > 0
        ? totalSimilarity / diag1.renderResults.length
        : 1;
    } else {
      renderedSizeSimilarity = 0;
    }

    const notes: string[] = [];
    if (!pageCountMatch)
      notes.push(
        `Page count differs: ${diag1.pageCount} vs ${diag2.pageCount}`
      );
    if (!producerMatch)
      notes.push(`Producer differs: ${diag1.producer} vs ${diag2.producer}`);
    if (!geometryMatch) notes.push("Page geometry differs");
    if (!fontCountMatch)
      notes.push(
        `Font count differs: ${diag1.fonts.length} vs ${diag2.fonts.length}`
      );
    if (renderedSizeSimilarity < 0.8)
      notes.push(
        `Rendered output similarity: ${(renderedSizeSimilarity * 100).toFixed(1)}%`
      );

    const areEquivalent =
      pageCountMatch &&
      geometryMatch &&
      renderedSizeSimilarity > 0.8;

    return {
      pdf1Path,
      pdf2Path,
      pdf1Diagnostics: diag1,
      pdf2Diagnostics: diag2,
      pageCountMatch,
      producerMatch,
      geometryMatch,
      fontCountMatch,
      embeddedFontsMatch,
      renderedPageCountMatch,
      renderedSizeSimilarity,
      areEquivalent,
      equivalenceNotes: notes,
    };
  } finally {
    if (shouldCleanup) {
      fs.rmSync(dir1, { recursive: true, force: true });
      fs.rmSync(dir2, { recursive: true, force: true });
    }
  }
}
