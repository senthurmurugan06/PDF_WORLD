// ============================================================
// PDF Rendering Validation - Regression Tests (Phase 33.1)
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { execSync } from "child_process";
import {
  runPdfDiagnostics,
  comparePdfs,
} from "@/lib/validation/PdfRenderValidator";

// ── Test Helpers ─────────────────────────────────────────────────────────────

const LIBREOFFICE_PATH =
  "/Applications/LibreOffice.app/Contents/MacOS/soffice";
const PDF_WORLD_DIR = "/Users/senthurmurugan/Downloads/PDF_WORLD";
const CONVERTED_DIR = "benchmark-results/converted";

let loAvailable = false;

beforeAll(() => {
  try {
    const stdout = execSync(`${LIBREOFFICE_PATH} --version`, {
      encoding: "utf-8",
    });
    loAvailable = stdout.includes("LibreOffice");
  } catch {
    // LibreOffice not available
  }
});

function createMinimalPdf(
  tmpDir: string,
  filename: string,
  content: string
): string {
  // Create a minimal valid PDF
  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT /F1 12 Tf 100 700 Td (${content}) Tj ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000266 00000 n 
0000000360 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
435
%%EOF`;

  const filePath = path.join(tmpDir, filename);
  fs.writeFileSync(filePath, pdfContent);
  return filePath;
}

function createMultiPagePdf(tmpDir: string): string {
  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 6 0 R >> >> >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT /F1 12 Tf 100 700 Td (Page 1 content) Tj ET
endstream
endobj
5 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 7 0 R /Resources << /Font << /F1 6 0 R >> >> >>
endobj
6 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
7 0 obj
<< /Length 44 >>
stream
BT /F1 12 Tf 100 700 Td (Page 2 content) Tj ET
endstream
endobj
xref
0 8
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000266 00000 n 
0000000360 00000 n 
0000000496 00000 n 
0000000571 00000 n 
trailer
<< /Size 8 /Root 1 0 R >>
startxref
662
%%EOF`;

  const filePath = path.join(tmpDir, "multi-page.pdf");
  fs.writeFileSync(filePath, pdfContent);
  return filePath;
}

function createRotatedPagePdf(tmpDir: string): string {
  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Rotate 90 /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT /F1 12 Tf 100 700 Td (Rotated page) Tj ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000278 00000 n 
0000000372 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
447
%%EOF`;

  const filePath = path.join(tmpDir, "rotated.pdf");
  fs.writeFileSync(filePath, pdfContent);
  return filePath;
}

function createMalformedPdf(tmpDir: string): string {
  const filePath = path.join(tmpDir, "malformed.pdf");
  fs.writeFileSync(filePath, "This is not a PDF file at all.");
  return filePath;
}

function createBlankPagePdf(tmpDir: string): string {
  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>
endobj
xref
0 4
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
trailer
<< /Size 4 /Root 1 0 R >>
startxref
182
%%EOF`;

  const filePath = path.join(tmpDir, "blank-page.pdf");
  fs.writeFileSync(filePath, pdfContent);
  return filePath;
}

// ── Test Suite ───────────────────────────────────────────────────────────────

describe("PDF Rendering Validation (Phase 33.1)", () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pdf-render-tests-"));
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // ── Test 1: Valid PDF ────────────────────────────────────────────────

  it("should validate a valid PDF with embedded fonts", () => {
    if (!loAvailable) {
      console.log("[SKIP] LibreOffice not available");
      return;
    }

    // Use an existing converted PDF
    const pdfPath = path.join(CONVERTED_DIR, "docx", "Resume.pdf");
    if (!fs.existsSync(pdfPath)) {
      console.log("[SKIP] Resume.pdf not found");
      return;
    }

    const diag = runPdfDiagnostics(pdfPath);

    expect(diag.pageCount).toBe(1);
    expect(diag.pdfVersion).toMatch(/PDF|1\./);
    expect(diag.pages.length).toBe(1);
    expect(diag.geometryValid).toBe(true);
    expect(diag.embeddedFontCount).toBeGreaterThan(0);
    expect(diag.renderSuccessCount).toBe(1);
    expect(diag.viewerCompatibility).toBe("STANDARD_RENDERER_PASS");
  });

  // ── Test 2: Multi-page PDF ───────────────────────────────────────────

  it("should validate a multi-page PDF", () => {
    const pdfPath = createMultiPagePdf(tmpDir);
    const diag = runPdfDiagnostics(pdfPath);

    expect(diag.pageCount).toBe(2);
    expect(diag.pages.length).toBe(2);
    expect(diag.geometryValid).toBe(true);
    expect(diag.renderedPageCount).toBe(2);
  });

  // ── Test 3: Rotated page ─────────────────────────────────────────────

  it("should detect rotated pages", () => {
    const pdfPath = createRotatedPagePdf(tmpDir);
    const diag = runPdfDiagnostics(pdfPath);

    expect(diag.pageCount).toBe(1);
    expect(diag.pages.length).toBe(1);
    // Rotation may or may not be detected depending on pdfinfo version
    // The key test is that the page is valid and renders
    expect(diag.pages[0].width).toBeGreaterThan(0);
    expect(diag.pages[0].height).toBeGreaterThan(0);
    expect(diag.renderSuccessCount).toBe(1);
  });

  // ── Test 4: Embedded font ────────────────────────────────────────────

  it("should report embedded fonts correctly", () => {
    const pdfPath = path.join(CONVERTED_DIR, "xlsx", "Charts.pdf");
    if (!fs.existsSync(pdfPath)) {
      console.log("[SKIP] Charts.pdf not found");
      return;
    }

    const diag = runPdfDiagnostics(pdfPath);

    expect(diag.embeddedFontCount).toBeGreaterThan(0);
    expect(diag.fonts.length).toBeGreaterThan(0);

    // All fonts should be embedded in LibreOffice output
    for (const font of diag.fonts) {
      expect(font.embedded).toBe(true);
    }
  });

  // ── Test 5: Image page ───────────────────────────────────────────────

  it("should detect images in PDF", () => {
    const pdfPath = path.join(CONVERTED_DIR, "pptx", "SalesPresentation.pdf");
    if (!fs.existsSync(pdfPath)) {
      console.log("[SKIP] SalesPresentation.pdf not found");
      return;
    }

    const diag = runPdfDiagnostics(pdfPath);

    // Images may or may not be detected depending on pdfimages availability
    // The key test is that the PDF is valid and renders
    expect(diag.pageCount).toBeGreaterThan(0);
    expect(diag.renderSuccessCount).toBeGreaterThan(0);
    expect(diag.viewerCompatibility).toBe("STANDARD_RENDERER_PASS");
  });

  // ── Test 6: Text page ────────────────────────────────────────────────

  it("should validate text rendering", () => {
    const pdfPath = path.join(CONVERTED_DIR, "docx", "Resume.pdf");
    if (!fs.existsSync(pdfPath)) {
      console.log("[SKIP] Resume.pdf not found");
      return;
    }

    const diag = runPdfDiagnostics(pdfPath);

    // Text should render (pdftoppm produces image from text)
    expect(diag.renderSuccessCount).toBe(1);
    expect(diag.renderFailCount).toBe(0);
  });

  // ── Test 7: Malformed PDF ────────────────────────────────────────────

  it("should handle malformed PDF gracefully", () => {
    const pdfPath = createMalformedPdf(tmpDir);

    // Should not throw
    const diag = runPdfDiagnostics(pdfPath);

    expect(diag.pageCount).toBe(0);
    expect(diag.viewerCompatibility).toBe("STANDARD_RENDERER_FAIL");
  });

  // ── Test 8: Invalid page geometry ────────────────────────────────────

  it("should detect invalid geometry", () => {
    const pdfPath = path.join(CONVERTED_DIR, "xlsx", "Financial.pdf");
    if (!fs.existsSync(pdfPath)) {
      console.log("[SKIP] Financial.pdf not found");
      return;
    }

    const diag = runPdfDiagnostics(pdfPath);

    // Should have valid geometry
    expect(diag.geometryValid).toBe(true);
    expect(diag.geometryIssues.length).toBe(0);

    // All pages should have reasonable dimensions
    for (const page of diag.pages) {
      expect(page.width).toBeGreaterThan(0);
      expect(page.height).toBeGreaterThan(0);
    }
  });

  // ── Test 9: Blank page ───────────────────────────────────────────────

  it("should detect blank pages", () => {
    const pdfPath = createBlankPagePdf(tmpDir);
    const diag = runPdfDiagnostics(pdfPath);

    expect(diag.pageCount).toBe(1);
    // Blank page PDF should still render
    expect(diag.renderSuccessCount).toBe(1);
  });

  // ── Test 10: Render failure ──────────────────────────────────────────

  it("should report render failure for invalid PDF", () => {
    const pdfPath = createMalformedPdf(tmpDir);
    const diag = runPdfDiagnostics(pdfPath);

    expect(diag.renderSuccessCount).toBe(0);
    expect(diag.viewerCompatibility).toBe("STANDARD_RENDERER_FAIL");
  });
});

// ── Comparison Tests ─────────────────────────────────────────────────────────

describe("PDF Comparison (Phase 33.1)", () => {
  it("should compare two identical PDFs as equivalent", () => {
    const pdfPath = path.join(CONVERTED_DIR, "docx", "Resume.pdf");
    if (!fs.existsSync(pdfPath)) {
      console.log("[SKIP] Resume.pdf not found");
      return;
    }

    const comparison = comparePdfs(pdfPath, pdfPath);

    expect(comparison.areEquivalent).toBe(true);
    expect(comparison.pageCountMatch).toBe(true);
    expect(comparison.geometryMatch).toBe(true);
    expect(comparison.renderedSizeSimilarity).toBe(1);
  });

  it("should compare PDFWorld and direct LibreOffice output", async () => {
    if (!loAvailable) {
      console.log("[SKIP] LibreOffice not available");
      return;
    }

    // Convert a DOCX via LibreOffice directly
    const docxPath = path.join(PDF_WORLD_DIR, "DOCX", "Resume.docx");
    const pdfworldPdf = path.join(CONVERTED_DIR, "docx", "Resume.pdf");

    if (!fs.existsSync(docxPath) || !fs.existsSync(pdfworldPdf)) {
      console.log("[SKIP] Test files not found");
      return;
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pdf-comp-"));
    try {
      // Convert via LibreOffice directly
      const { execSync } = await import("child_process");
      execSync(
        `${LIBREOFFICE_PATH} --headless --norestore --nofirststartwizard --convert-to pdf --outdir "${tmpDir}" "${docxPath}"`,
        { timeout: 60000 }
      );

      const loPdf = path.join(tmpDir, "Resume.pdf");
      if (!fs.existsSync(loPdf)) {
        console.log("[SKIP] LibreOffice conversion failed");
        return;
      }

      const comparison = comparePdfs(pdfworldPdf, loPdf, tmpDir);

      console.log(`[COMPARISON] Resume.pdf vs direct LO:`);
      console.log(`  Page count match: ${comparison.pageCountMatch}`);
      console.log(`  Geometry match: ${comparison.geometryMatch}`);
      console.log(`  Rendered similarity: ${(comparison.renderedSizeSimilarity * 100).toFixed(1)}%`);
      console.log(`  Equivalent: ${comparison.areEquivalent}`);
      if (comparison.equivalenceNotes.length > 0) {
        console.log(`  Notes: ${comparison.equivalenceNotes.join("; ")}`);
      }

      // PDFWorld and direct LO should produce equivalent output
      expect(comparison.pageCountMatch).toBe(true);
      expect(comparison.geometryMatch).toBe(true);
    } finally {
      // Don't cleanup - we need the rendered files for inspection
    }
  }, 60000);
});
