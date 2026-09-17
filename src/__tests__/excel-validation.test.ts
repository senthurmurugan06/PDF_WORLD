// ============================================================
// Excel Validation Tests - Production Error Handling
// ============================================================

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { validateExcelFile, validatePdfOutput } from '@/lib/validation/ExcelValidation'

describe('ExcelValidation', () => {
  // ── Magic Byte Detection ──────────────────────────────────────────────

  describe('validateExcelFile', () => {
    it('should reject empty files', async () => {
      const file = new File([], 'empty.xls', { type: 'application/vnd.ms-excel' })
      const result = await validateExcelFile(file)
      expect(result.valid).toBe(false)
      expect(result.errors[0]).toContain('empty')
    })

    it('should reject oversized files', async () => {
      // Create a fake 201MB file (just needs to report correct size)
      const file = new File([new ArrayBuffer(201 * 1024 * 1024)], 'huge.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const result = await validateExcelFile(file)
      expect(result.valid).toBe(false)
      expect(result.errors[0]).toContain('too large')
    })

    it('should accept valid XLS magic bytes', async () => {
      // OLE2 signature: D0 CF 11 E0 A1 B1 1A E1
      const buf = new ArrayBuffer(512)
      const view = new Uint8Array(buf)
      view.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
      const file = new File([buf], 'test.xls', { type: 'application/vnd.ms-excel' })

      const result = await validateExcelFile(file)
      expect(result.valid).toBe(true)
      expect(result.details.formatConfirmed).toBe('xls')
      expect(result.details.magicBytesValid).toBe(true)
    })

    it('should accept valid XLSX magic bytes', async () => {
      // ZIP signature: 50 4B 03 04
      const buf = new ArrayBuffer(512)
      const view = new Uint8Array(buf)
      view.set([0x50, 0x4b, 0x03, 0x04])
      const file = new File([buf], 'test.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })

      const result = await validateExcelFile(file)
      expect(result.valid).toBe(true)
      expect(result.details.formatConfirmed).toBe('xlsx')
      expect(result.details.magicBytesValid).toBe(true)
    })

    it('should warn when .xls file contains XLSX content', async () => {
      const buf = new ArrayBuffer(512)
      const view = new Uint8Array(buf)
      view.set([0x50, 0x4b, 0x03, 0x04]) // ZIP/XLSX magic
      const file = new File([buf], 'wrong.xls', { type: 'application/vnd.ms-excel' })

      const result = await validateExcelFile(file)
      expect(result.warnings.length).toBeGreaterThan(0)
      expect(result.warnings[0]).toContain('XLSX')
    })

    it('should warn when .xlsx file contains XLS content', async () => {
      const buf = new ArrayBuffer(512)
      const view = new Uint8Array(buf)
      view.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) // OLE2/XLS magic
      const file = new File([buf], 'wrong.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })

      const result = await validateExcelFile(file)
      expect(result.warnings.length).toBeGreaterThan(0)
      expect(result.warnings[0]).toContain('XLS')
    })

    it('should error on .xls with invalid magic bytes', async () => {
      const buf = new ArrayBuffer(512)
      const view = new Uint8Array(buf)
      view.set([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      const file = new File([buf], 'corrupt.xls', { type: 'application/vnd.ms-excel' })

      const result = await validateExcelFile(file)
      expect(result.valid).toBe(false)
      expect(result.errors[0]).toContain('not a valid Excel')
    })

    it('should error on .xlsx with invalid magic bytes', async () => {
      const buf = new ArrayBuffer(512)
      const view = new Uint8Array(buf)
      view.set([0x00, 0x00, 0x00, 0x00])
      const file = new File([buf], 'corrupt.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })

      const result = await validateExcelFile(file)
      expect(result.valid).toBe(false)
      expect(result.errors[0]).toContain('not a valid Excel')
    })

    it('should warn on unknown extensions', async () => {
      const buf = new ArrayBuffer(512)
      const view = new Uint8Array(buf)
      view.set([0x50, 0x4b, 0x03, 0x04])
      const file = new File([buf], 'data.csv', { type: 'text/csv' })

      const result = await validateExcelFile(file)
      expect(result.warnings.length).toBeGreaterThan(0)
    })

    it('should report correct file size', async () => {
      const buf = new ArrayBuffer(1024)
      const file = new File([buf], 'small.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })

      const result = await validateExcelFile(file)
      expect(result.details.sizeBytes).toBe(1024)
      expect(result.details.withinSizeLimit).toBe(true)
    })
  })

  // ── PDF Output Validation ─────────────────────────────────────────────

  describe('validatePdfOutput', () => {
    it('should reject empty blobs', () => {
      const blob = new Blob([], { type: 'application/pdf' })
      const result = validatePdfOutput(blob)
      expect(result.valid).toBe(false)
      expect(result.error).toContain('empty')
    })

    it('should reject suspiciously small blobs', () => {
      const blob = new Blob(['x'], { type: 'application/pdf' })
      const result = validatePdfOutput(blob)
      expect(result.valid).toBe(false)
      expect(result.error).toContain('small')
    })

    it('should accept valid-sized PDF blob', () => {
      const data = new ArrayBuffer(5000)
      const blob = new Blob([data], { type: 'application/pdf' })
      const result = validatePdfOutput(blob)
      expect(result.valid).toBe(true)
    })

    it('should reject wrong MIME type', () => {
      const data = new ArrayBuffer(5000)
      const blob = new Blob([data], { type: 'text/plain' })
      const result = validatePdfOutput(blob)
      expect(result.valid).toBe(false)
      expect(result.error).toContain('unexpected type')
    })
  })
})
