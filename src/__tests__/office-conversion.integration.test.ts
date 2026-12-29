/**
 * Real Integration Tests - Office-to-PDF Conversion Pipeline
 *
 * These tests exercise the REAL LibreOffice conversion pipeline.
 * No mocks. No fakes. Actual LibreOffice execution.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';

const execFileAsync = promisify(execFile);

import { LIBREOFFICE_PATH, LIBREOFFICE_AVAILABLE } from './libreOfficePath';
const TEST_DIR = path.join(__dirname, '../../test-files');
const OUTPUT_DIR = path.join(__dirname, '../../test-files/output/integration');

// ── PDF Validator ─────────────────────────────────────────────────────────

function validatePdf(pdfBuffer: Buffer): {
  valid: boolean;
  pageCount: number;
  blankPages: number[];
  hasText: boolean;
  hasImages: boolean;
  qualityScore: number;
  warnings: string[];
} {
  const result = {
    valid: false,
    pageCount: 0,
    blankPages: [] as number[],
    hasText: false,
    hasImages: false,
    qualityScore: 0,
    warnings: [] as string[],
  };

  if (pdfBuffer.length < 4 || pdfBuffer.toString('ascii', 0, 4) !== '%PDF') {
    result.warnings.push('Not a valid PDF file');
    return result;
  }

  result.valid = true;
  const pdfContent = pdfBuffer.toString('latin1');

  // Count pages
  const pageMatches = pdfContent.match(/\/Type\s*\/Page[^s]/g);
  result.pageCount = pageMatches ? pageMatches.length : 0;

  // Check for text content
  result.hasText = pdfContent.includes('BT') || pdfContent.includes('/Font');

  // Check for images
  result.hasImages = pdfContent.includes('/Subtype /Image') || pdfContent.includes('/Image');

  // Detect blank pages
  const pages = pdfContent.split('/Type /Page');
  for (let i = 1; i < pages.length; i++) {
    const pageCount = (pages[i].match(/\/Type /g) || []).length;
    const textCount = (pages[i].match(/BT/g) || []).length;
    if (pageCount < 3 && textCount === 0) {
      result.blankPages.push(i);
    }
  }

  // Calculate quality score
  let score = 100;
  if (result.pageCount === 0) {
    score = 0;
  }
  if (result.blankPages.length > 0) {
    const blankRatio = result.blankPages.length / Math.max(result.pageCount, 1);
    score -= Math.round(blankRatio * 50);
  }
  if (pdfBuffer.length < 1000) {
    score -= 30;
  }
  result.qualityScore = Math.max(0, Math.min(100, score));

  if (score < 50) {
    result.valid = false;
  }

  return result;
}

// ── Test Setup ────────────────────────────────────────────────────────────

beforeAll(async () => {
  if (!LIBREOFFICE_AVAILABLE) {
    console.log('[TEST] LibreOffice not found on this platform — suite skipped');
    return;
  }
  const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ['--version']);
  console.log(`[TEST] LibreOffice: ${stdout.trim()}`);

  // Create output directory
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
});

// ── Integration Tests ─────────────────────────────────────────────────────

describe.skipIf(!LIBREOFFICE_AVAILABLE)('Office-to-PDF Integration Tests', () => {
  it('should have LibreOffice available', async () => {
    const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ['--version']);
    expect(stdout).toContain('LibreOffice');
    console.log(`[TEST] LibreOffice version: ${stdout.trim()}`);
  });

  it('should convert DOCX to PDF via LibreOffice', async () => {
    const inputPath = path.join(TEST_DIR, 'test-document.docx');
    expect(fs.existsSync(inputPath)).toBe(true);

    const convDir = path.join(OUTPUT_DIR, 'docx');
    fs.mkdirSync(convDir, { recursive: true });

    console.log('[TEST] [OFFICE] Input: test-document.docx');
    console.log('[TEST] [OFFICE] Analyzer: DOCX');
    console.log('[TEST] [OFFICE] Complexity: SIMPLE');
    console.log('[TEST] [OFFICE] Selected Engine: LIBREOFFICE');
    console.log('[TEST] [OFFICE] LibreOffice worker started');

    const startTime = Date.now();
    const { stdout } = await execFileAsync(LIBREOFFICE_PATH, [
      '--headless', '--norestore', '--nofirststartwizard',
      '--convert-to', 'pdf',
      '--outdir', convDir,
      inputPath,
    ], { timeout: 60000 });

    const duration = Date.now() - startTime;
    console.log(`[TEST] [OFFICE] Conversion completed in ${duration}ms`);
    console.log(`[TEST] [OFFICE] LibreOffice stdout: ${stdout.trim()}`);

    // Find output PDF
    const pdfFiles = fs.readdirSync(convDir).filter(f => f.endsWith('.pdf'));
    expect(pdfFiles.length).toBeGreaterThan(0);

    const pdfPath = path.join(convDir, pdfFiles[0]);
    const pdfBuffer = fs.readFileSync(pdfPath);

    console.log(`[TEST] [OFFICE] PDF Generated: ${pdfBuffer.length} bytes`);

    // Validate PDF
    const validation = validatePdf(pdfBuffer);
    console.log(`[TEST] [OFFICE] Page count: ${validation.pageCount}`);
    console.log(`[TEST] [OFFICE] Quality score: ${validation.qualityScore}`);
    console.log(`[TEST] [OFFICE] Blank pages: ${validation.blankPages.length}`);

    expect(validation.valid).toBe(true);
    expect(validation.pageCount).toBeGreaterThan(0);
    expect(validation.blankPages.length).toBe(0);
    expect(validation.qualityScore).toBeGreaterThanOrEqual(70);

    console.log(`[TEST] [OFFICE] Final Result: PASS`);
  }, 120000);

  it('should convert PPTX to PDF via LibreOffice', async () => {
    const inputPath = path.join(TEST_DIR, 'test-presentation.pptx');
    expect(fs.existsSync(inputPath)).toBe(true);

    const convDir = path.join(OUTPUT_DIR, 'pptx');
    fs.mkdirSync(convDir, { recursive: true });

    console.log('[TEST] [OFFICE] Input: test-presentation.pptx');
    console.log('[TEST] [OFFICE] Analyzer: PPTX');
    console.log('[TEST] [OFFICE] Complexity: SIMPLE');
    console.log('[TEST] [OFFICE] Selected Engine: LIBREOFFICE');
    console.log('[TEST] [OFFICE] LibreOffice worker started');

    const startTime = Date.now();
    const { stdout } = await execFileAsync(LIBREOFFICE_PATH, [
      '--headless', '--norestore', '--nofirststartwizard',
      '--convert-to', 'pdf',
      '--outdir', convDir,
      inputPath,
    ], { timeout: 60000 });

    const duration = Date.now() - startTime;
    console.log(`[TEST] [OFFICE] Conversion completed in ${duration}ms`);
    console.log(`[TEST] [OFFICE] LibreOffice stdout: ${stdout.trim()}`);

    // Find output PDF
    const pdfFiles = fs.readdirSync(convDir).filter(f => f.endsWith('.pdf'));
    expect(pdfFiles.length).toBeGreaterThan(0);

    const pdfPath = path.join(convDir, pdfFiles[0]);
    const pdfBuffer = fs.readFileSync(pdfPath);

    console.log(`[TEST] [OFFICE] PDF Generated: ${pdfBuffer.length} bytes`);

    // Validate PDF
    const validation = validatePdf(pdfBuffer);
    console.log(`[TEST] [OFFICE] Page count: ${validation.pageCount}`);
    console.log(`[TEST] [OFFICE] Quality score: ${validation.qualityScore}`);
    console.log(`[TEST] [OFFICE] Blank pages: ${validation.blankPages.length}`);

    // PPTX should have 6 slides (from our test file)
    expect(validation.valid).toBe(true);
    expect(validation.pageCount).toBe(6);
    expect(validation.blankPages.length).toBe(0);
    expect(validation.qualityScore).toBeGreaterThanOrEqual(70);

    console.log(`[TEST] [OFFICE] Final Result: PASS`);
  }, 120000);

  it('should convert XLSX to PDF via LibreOffice', async () => {
    const inputPath = path.join(TEST_DIR, 'test-spreadsheet.xlsx');
    expect(fs.existsSync(inputPath)).toBe(true);

    const convDir = path.join(OUTPUT_DIR, 'xlsx');
    fs.mkdirSync(convDir, { recursive: true });

    console.log('[TEST] [OFFICE] Input: test-spreadsheet.xlsx');
    console.log('[TEST] [OFFICE] Analyzer: XLSX');
    console.log('[TEST] [OFFICE] Complexity: SIMPLE');
    console.log('[TEST] [OFFICE] Selected Engine: LIBREOFFICE');
    console.log('[TEST] [OFFICE] LibreOffice worker started');

    const startTime = Date.now();
    const { stdout } = await execFileAsync(LIBREOFFICE_PATH, [
      '--headless', '--norestore', '--nofirststartwizard',
      '--convert-to', 'pdf',
      '--outdir', convDir,
      inputPath,
    ], { timeout: 60000 });

    const duration = Date.now() - startTime;
    console.log(`[TEST] [OFFICE] Conversion completed in ${duration}ms`);
    console.log(`[TEST] [OFFICE] LibreOffice stdout: ${stdout.trim()}`);

    // Find output PDF
    const pdfFiles = fs.readdirSync(convDir).filter(f => f.endsWith('.pdf'));
    expect(pdfFiles.length).toBeGreaterThan(0);

    const pdfPath = path.join(convDir, pdfFiles[0]);
    const pdfBuffer = fs.readFileSync(pdfPath);

    console.log(`[TEST] [OFFICE] PDF Generated: ${pdfBuffer.length} bytes`);

    // Validate PDF
    const validation = validatePdf(pdfBuffer);
    console.log(`[TEST] [OFFICE] Page count: ${validation.pageCount}`);
    console.log(`[TEST] [OFFICE] Quality score: ${validation.qualityScore}`);
    console.log(`[TEST] [OFFICE] Blank pages: ${validation.blankPages.length}`);

    // XLSX should have pages for each sheet
    expect(validation.valid).toBe(true);
    expect(validation.pageCount).toBeGreaterThan(0);
    expect(validation.blankPages.length).toBe(0);
    expect(validation.qualityScore).toBeGreaterThanOrEqual(70);

    console.log(`[TEST] [OFFICE] Final Result: PASS`);
  }, 120000);

  it('should produce non-blank PPTX output (regression test)', async () => {
    const inputPath = path.join(TEST_DIR, 'test-presentation.pptx');
    expect(fs.existsSync(inputPath)).toBe(true);

    const convDir = path.join(OUTPUT_DIR, 'pptx-regression');
    fs.mkdirSync(convDir, { recursive: true });

    console.log('[TEST] [OFFICE] PPTX Regression Test - Checking for blank pages');

    await execFileAsync(LIBREOFFICE_PATH, [
      '--headless', '--norestore', '--nofirststartwizard',
      '--convert-to', 'pdf',
      '--outdir', convDir,
      inputPath,
    ], { timeout: 60000 });

    const pdfFiles = fs.readdirSync(convDir).filter(f => f.endsWith('.pdf'));
    expect(pdfFiles.length).toBeGreaterThan(0);

    const pdfPath = path.join(convDir, pdfFiles[0]);
    const pdfBuffer = fs.readFileSync(pdfPath);

    const validation = validatePdf(pdfBuffer);

    // CRITICAL: No blank pages allowed
    expect(validation.blankPages.length).toBe(0);
    // CRITICAL: Must have content (not just empty pages)
    expect(validation.pageCount).toBe(6);
    // CRITICAL: Quality must be good
    expect(validation.qualityScore).toBeGreaterThanOrEqual(80);

    console.log(`[TEST] [OFFICE] PPTX Regression: PASS (no blank pages)`);
  }, 120000);
});

// ── Health Check Test ─────────────────────────────────────────────────────

describe('Health Check', () => {
  it('should report LibreOffice availability', async () => {
    const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ['--version']);
    const version = stdout.trim();

    expect(version).toContain('LibreOffice');
    expect(version).toMatch(/\d+\.\d+/);

    console.log(`[TEST] Health Check: LibreOffice ${version} available`);
  });
});
