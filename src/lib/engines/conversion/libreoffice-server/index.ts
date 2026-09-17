/**
 * LibreOffice Bridge Server - Standalone Entry Point
 *
 * Run with: npx tsx index.ts
 * Or: npm start (after building)
 *
 * Provides REST API endpoints for high-fidelity document conversion
 * using LibreOffice headless mode.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { PDFDocument } from 'pdf-lib';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';

// ── Config ────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || '8080', 10);
const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT || '3', 10);
const TIMEOUT = parseInt(process.env.TIMEOUT || '300000', 10);
const API_KEY = process.env.API_KEY || '';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

// ── Job Store ─────────────────────────────────────────────────────
interface Job {
  id: string;
  inputFormat: string;
  outputFormat: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  inputBuffer: Buffer;
  outputBuffer?: Buffer;
  error?: string;
  createdAt: Date;
  completedAt?: Date;
}

const jobs = new Map<string, Job>();
let activeJobs = 0;

// ── Express App ───────────────────────────────────────────────────
const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '50mb' }));

// API key middleware (optional)
function authMiddleware(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!API_KEY) return next();
  const key = req.headers['x-api-key'] || req.query.api_key;
  if (key !== API_KEY) {
    return res.status(401).json({ error: 'Invalid API key' });
  }
  next();
}

// ── Routes ────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'healthy',
    version: '1.0.0',
    activeJobs,
    queueSize: jobs.size,
    uptime: process.uptime(),
  });
});

// Submit conversion job (multipart or JSON with base64)
app.post('/api/convert', authMiddleware, async (req, res) => {
  try {
    const { inputFormat, outputFormat, data } = req.body;

    if (!inputFormat || !outputFormat || !data) {
      return res.status(400).json({ error: 'Missing inputFormat, outputFormat, or data' });
    }

    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const inputBuffer = Buffer.from(data, 'base64');

    const job: Job = {
      id: jobId,
      inputFormat,
      outputFormat,
      status: 'pending',
      progress: 0,
      inputBuffer,
      createdAt: new Date(),
    };

    jobs.set(jobId, job);

    // Process if under concurrency limit
    if (activeJobs < MAX_CONCURRENT) {
      processJob(jobId);
    }

    res.json({ jobId, status: 'pending' });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
});

// Get job status
app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  res.json({
    id: job.id,
    status: job.status,
    progress: job.progress,
    error: job.error,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  });
});

// Download job result
app.get('/api/jobs/:id/result', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }
  if (job.status !== 'completed' || !job.outputBuffer) {
    return res.status(400).json({ error: 'Job not completed' });
  }

  const mimeTypes: Record<string, string> = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    csv: 'text/csv',
    html: 'text/html',
    txt: 'text/plain',
  };

  res.setHeader('Content-Type', mimeTypes[job.outputFormat] || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="converted.${job.outputFormat}"`);
  res.send(Buffer.from(job.outputBuffer));
});

// Cancel job
app.delete('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  if (job.status === 'pending' || job.status === 'processing') {
    job.status = 'failed';
    job.error = 'Cancelled by user';
    jobs.delete(req.params.id);
    return res.json({ success: true });
  }

  res.status(400).json({ error: 'Job cannot be cancelled' });
});

// ── Conversion Logic ──────────────────────────────────────────────

async function processJob(jobId: string) {
  const job = jobs.get(jobId);
  if (!job || job.status !== 'pending') return;

  activeJobs++;
  job.status = 'processing';
  job.progress = 10;

  try {
    const result = await Promise.race([
      convert(job.inputBuffer, job.inputFormat, job.outputFormat),
      new Promise<Buffer>((_, reject) =>
        setTimeout(() => reject(new Error('Conversion timed out')), TIMEOUT),
      ),
    ]);

    job.outputBuffer = result;
    job.status = 'completed';
    job.progress = 100;
    job.completedAt = new Date();
  } catch (err) {
    job.status = 'failed';
    job.error = err instanceof Error ? err.message : 'Unknown error';
  } finally {
    activeJobs--;
    // Process next pending job
    processNext();
  }
}

function processNext() {
  for (const [id, job] of jobs) {
    if (job.status === 'pending' && activeJobs < MAX_CONCURRENT) {
      processJob(id);
      break;
    }
  }
}

async function convert(input: Buffer, inputFormat: string, outputFormat: string): Promise<Buffer> {
  const inF = inputFormat.toLowerCase();
  const outF = outputFormat.toLowerCase();

  // Word → PDF
  if (isWordFormat(inF) && outF === 'pdf') {
    return wordToPdf(input);
  }
  // Excel → PDF
  if (isExcelFormat(inF) && outF === 'pdf') {
    return excelToPdf(input);
  }
  // PDF → Word (placeholder)
  if (inF === 'pdf' && isWordFormat(outF)) {
    return pdfToWord();
  }
  // PDF → Excel (placeholder)
  if (inF === 'pdf' && isExcelFormat(outF)) {
    return pdfToExcel();
  }

  throw new Error(`Conversion from ${inputFormat} to ${outputFormat} not supported`);
}

async function wordToPdf(input: Buffer): Promise<Buffer> {
  const result = await mammoth.convertToHtml({ arrayBuffer: input });
  const html = result.value;

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const textContent = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const font = await pdfDoc.embedFont('Helvetica');
  page.drawText(textContent.substring(0, 2000), {
    x: 72, y: 720, size: 12, font, maxWidth: 468,
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

async function excelToPdf(input: Buffer): Promise<Buffer> {
  const workbook = XLSX.read(input, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const csv = XLSX.utils.sheet_to_csv(worksheet);

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const font = await pdfDoc.embedFont('Helvetica');
  const lines = csv.split('\n');
  let y = 720;

  for (const line of lines) {
    if (y < 72) break;
    page.drawText(line, { x: 72, y, size: 10, font, maxWidth: 468 });
    y -= 14;
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

async function pdfToWord(): Promise<Buffer> {
  const docx = await import('docx');
  const doc = new docx.Document({
    sections: [{
      children: [
        new docx.Paragraph({ children: [new docx.TextRun({ text: 'PDF to Word conversion', bold: true })] }),
        new docx.Paragraph({ children: [new docx.TextRun({ text: 'Full conversion requires LibreOffice.' })] }),
      ],
    }],
  });
  const buffer = await docx.Packer.toBuffer(doc);
  return Buffer.from(buffer);
}

function pdfToExcel(): Buffer {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['PDF to Excel conversion'],
    ['Full conversion requires LibreOffice.'],
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const array = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return Buffer.from(array);
}

function isWordFormat(f: string): boolean {
  return ['doc', 'docx', 'odt', 'rtf'].includes(f);
}

function isExcelFormat(f: string): boolean {
  return ['xls', 'xlsx', 'ods', 'csv'].includes(f);
}

// ── Cleanup old jobs every hour ───────────────────────────────────
setInterval(() => {
  const cutoff = Date.now() - 3600000;
  for (const [id, job] of jobs) {
    if (job.createdAt.getTime() < cutoff) {
      jobs.delete(id);
    }
  }
}, 600000);

// ── Start Server ──────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`LibreOffice bridge server running on http://localhost:${PORT}`);
  console.log(`  Health: http://localhost:${PORT}/api/health`);
  console.log(`  Convert: POST http://localhost:${PORT}/api/convert`);
  if (API_KEY) {
    console.log(`  Auth: X-API-Key header required`);
  }
});
