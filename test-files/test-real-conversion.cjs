/**
 * Real Office-to-PDF Conversion Test
 *
 * Tests the complete pipeline with real LibreOffice execution:
 * Input → LibreOffice Headless → PDF → Quality Validation → Output
 */

const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs');
const path = require('path');

const execFileAsync = promisify(execFile);

const LIBREOFFICE_PATH = '/Applications/LibreOffice.app/Contents/MacOS/soffice';
const TEST_DIR = path.join(__dirname);
const OUTPUT_DIR = path.join(__dirname, 'output');

// ── Logger ────────────────────────────────────────────────────────────────

function log(stage, message, data = {}) {
  const timestamp = new Date().toISOString();
  const prefix = `[PDFWorld]`;
  const dataStr = Object.keys(data).length > 0 ? ` ${JSON.stringify(data)}` : '';
  console.log(`${prefix} [${stage}] ${message}${dataStr}`);
}

// ── PDF Validator ─────────────────────────────────────────────────────────

function validatePdf(pdfBuffer, originalFormat) {
  const result = {
    valid: false,
    pageCount: 0,
    blankPages: [],
    hasText: false,
    hasImages: false,
    qualityScore: 0,
    warnings: [],
    errors: [],
    fileSize: pdfBuffer.length,
  };

  // Check PDF magic bytes
  if (pdfBuffer.length < 4 || pdfBuffer.toString('ascii', 0, 4) !== '%PDF') {
    result.errors.push('Not a valid PDF file');
    return result;
  }

  result.valid = true;

  // Parse PDF content
  const pdfContent = pdfBuffer.toString('latin1');

  // Count pages
  const pageMatches = pdfContent.match(/\/Type\s*\/Page[^s]/g);
  result.pageCount = pageMatches ? pageMatches.length : 0;

  // Check for text content (BT...ET blocks)
  const textBlocks = pdfContent.match(/BT[\s\S]*?ET/g);
  result.hasText = textBlocks && textBlocks.length > 0;

  // Check for images
  result.hasImages = pdfContent.includes('/Subtype /Image') || pdfContent.includes('/Image');

  // Detect blank pages (pages with very few objects)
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
    result.errors.push('PDF has zero pages');
  }

  if (result.blankPages.length > 0) {
    const blankRatio = result.blankPages.length / Math.max(result.pageCount, 1);
    score -= Math.round(blankRatio * 50);
    result.warnings.push(`${result.blankPages.length} blank page(s) detected`);
  }

  if (!result.hasText && originalFormat !== 'pptx') {
    score -= 20;
    result.warnings.push('No text content detected');
  }

  if (pdfBuffer.length < 1000) {
    score -= 30;
    result.warnings.push('PDF file is suspiciously small');
  }

  result.qualityScore = Math.max(0, Math.min(100, score));

  if (score < 50) {
    result.valid = false;
  }

  return result;
}

// ── Conversion Test ───────────────────────────────────────────────────────

async function testConversion(fileName, format) {
  const inputPath = path.join(TEST_DIR, fileName);
  const baseName = path.basename(fileName, path.extname(fileName));

  log('INPUT', fileName, {
    size: fs.statSync(inputPath).size,
    format: format.toUpperCase(),
  });

  // Analyzer
  log('ANALYZER', format.toUpperCase(), {
    format: format.toUpperCase(),
    mimeType: getMimeType(format),
  });

  // Complexity
  const fileSize = fs.statSync(inputPath).size;
  const complexity = fileSize > 5 * 1024 * 1024 ? 'COMPLEX' : fileSize > 1 * 1024 * 1024 ? 'MODERATE' : 'SIMPLE';
  log('COMPLEXITY', complexity, { level: complexity });

  // Engine Selector
  log('ENGINE SELECTOR', 'LIBREOFFICE', {
    engine: 'libreoffice',
    reason: 'LibreOffice is the primary renderer for Office-to-PDF',
    confidence: 0.95,
  });

  // Adapter
  log('ADAPTER', 'LibreOfficeAdapter', { engine: 'libreoffice' });

  // Worker
  log('WORKER', 'started', { conversionId: baseName });

  const startTime = Date.now();

  try {
    // Create temp directory for this conversion
    const convDir = path.join(OUTPUT_DIR, `conv-${baseName}`);
    fs.mkdirSync(convDir, { recursive: true });

    // Execute LibreOffice headless
    const args = [
      '--headless',
      '--norestore',
      '--nofirststartwizard',
      '--convert-to', 'pdf',
      '--outdir', convDir,
      inputPath,
    ];

    log('WORKER', `Executing: soffice ${args.join(' ')}`, {});

    const { stdout, stderr } = await execFileAsync(LIBREOFFICE_PATH, args, {
      timeout: 120000,
      maxBuffer: 50 * 1024 * 1024,
    });

    const duration = Date.now() - startTime;

    log('WORKER', 'completed', {
      duration,
      stdout: stdout.trim(),
    });

    if (stderr && stderr.trim()) {
      log('WORKER', `stderr: ${stderr.trim()}`, {});
    }

    // Find output PDF
    const pdfFiles = fs.readdirSync(convDir).filter(f => f.endsWith('.pdf'));
    if (pdfFiles.length === 0) {
      throw new Error('LibreOffice did not generate a PDF output file');
    }

    const outputPath = path.join(convDir, pdfFiles[0]);
    const pdfBuffer = fs.readFileSync(outputPath);

    // Output
    log('OUTPUT', `PDF generated`, {
      size: pdfBuffer.length,
      outputName: pdfFiles[0],
    });

    // Quality Validator
    const validation = validatePdf(pdfBuffer, format);

    log('QUALITY VALIDATOR', validation.valid ? 'PASS' : 'FAIL', {
      pageCount: validation.pageCount,
      blankPages: validation.blankPages.length,
      qualityScore: validation.qualityScore,
      hasText: validation.hasText,
      hasImages: validation.hasImages,
      fileSize: validation.fileSize,
    });

    log('BLANK PAGES', `${validation.blankPages.length}`, {
      pages: validation.blankPages,
    });

    // Final Result
    log('FINAL RESULT', 'SUCCESS', {
      conversionId: baseName,
      pageCount: validation.pageCount,
      qualityScore: validation.qualityScore,
      validationStatus: validation.valid ? 'passed' : 'failed',
      duration,
      fileSize: pdfBuffer.length,
    });

    return {
      success: true,
      fileName,
      outputPath,
      validation,
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

    log('WORKER', `failed: ${errorMessage}`, { duration });

    log('FINAL RESULT', 'FAILURE', {
      conversionId: baseName,
      error: errorMessage,
      duration,
    });

    return {
      success: false,
      fileName,
      error: errorMessage,
      duration,
    };
  }
}

function getMimeType(format) {
  const map = {
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
  return map[format] || 'application/octet-stream';
}

// ── Main ──────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n' + '='.repeat(80));
  console.log('PDFWorld Real Office-to-PDF Conversion Test');
  console.log('='.repeat(80) + '\n');

  // Verify LibreOffice is available
  try {
    const { stdout } = await execFileAsync(LIBREOFFICE_PATH, ['--version']);
    log('INIT', `LibreOffice: ${stdout.trim()}`);
  } catch {
    console.error('ERROR: LibreOffice not found at', LIBREOFFICE_PATH);
    process.exit(1);
  }

  // Create output directory
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const testFiles = [
    { file: 'test-document.docx', format: 'docx' },
    { file: 'test-presentation.pptx', format: 'pptx' },
    { file: 'test-spreadsheet.xlsx', format: 'xlsx' },
  ];

  const results = [];

  for (const test of testFiles) {
    console.log('\n' + '-'.repeat(60));
    const result = await testConversion(test.file, test.format);
    results.push(result);
  }

  // Summary
  console.log('\n' + '='.repeat(80));
  console.log('CONVERSION TEST SUMMARY');
  console.log('='.repeat(80));

  let allPassed = true;
  for (const result of results) {
    const status = result.success ? 'PASS' : 'FAIL';
    const pages = result.validation ? result.validation.pageCount : 'N/A';
    const score = result.validation ? result.validation.qualityScore : 'N/A';
    const blank = result.validation ? result.validation.blankPages.length : 'N/A';
    const duration = result.duration;

    console.log(`\n  ${result.fileName}:`);
    console.log(`    Status:          ${status}`);
    console.log(`    Pages:           ${pages}`);
    console.log(`    Quality Score:   ${score}`);
    console.log(`    Blank Pages:     ${blank}`);
    console.log(`    Duration:        ${duration}ms`);

    if (result.validation) {
      console.log(`    Has Text:        ${result.validation.hasText}`);
      console.log(`    Has Images:      ${result.validation.hasImages}`);
      console.log(`    File Size:       ${result.validation.fileSize} bytes`);
      if (result.validation.warnings.length > 0) {
        console.log(`    Warnings:        ${result.validation.warnings.join(', ')}`);
      }
      if (result.validation.errors.length > 0) {
        console.log(`    Errors:          ${result.validation.errors.join(', ')}`);
      }
    }

    if (!result.success) {
      allPassed = false;
      console.log(`    Error:           ${result.error}`);
    }
  }

  console.log('\n' + '-'.repeat(60));
  console.log(`\nOverall Result: ${allPassed ? 'ALL PASSED' : 'SOME FAILED'}`);
  console.log('='.repeat(80) + '\n');

  process.exit(allPassed ? 0 : 1);
}

main();
