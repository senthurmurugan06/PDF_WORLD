// ============================================================
// FeatureValidation Tests
// ============================================================

import { describe, it, expect } from "vitest"
import { FeatureValidation } from "../FeatureValidation"

describe("FeatureValidation", () => {
  let validation: FeatureValidation

  beforeEach(() => {
    validation = new FeatureValidation()
  })

  describe("validateWordDocument", () => {
    it("should validate a valid Word document structure", async () => {
      const files = [
        { path: "[Content_Types].xml", isDirectory: false, size: 100 },
        { path: "word/document.xml", isDirectory: false, size: 5000 },
        { path: "word/_rels/document.xml.rels", isDirectory: false, size: 200 },
        { path: "word/media/image1.png", isDirectory: false, size: 50000 },
      ]

      const result = await validation.validateWordDocument(files)

      expect(result.isValid).toBe(true)
      expect(result.fileCount).toBe(4)
      expect(result.mediaCount).toBe(1)
      expect(result.hasContentTypes).toBe(true)
      expect(result.hasMainDocument).toBe(true)
      expect(result.hasRelationships).toBe(true)
    })

    it("should fail for missing Content_Types.xml", async () => {
      const files = [
        { path: "word/document.xml", isDirectory: false, size: 5000 },
      ]

      const result = await validation.validateWordDocument(files)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === "MISSING_CONTENT_TYPES")).toBe(true)
    })

    it("should fail for missing main document", async () => {
      const files = [
        { path: "[Content_Types].xml", isDirectory: false, size: 100 },
        { path: "word/styles.xml", isDirectory: false, size: 1000 },
      ]

      const result = await validation.validateWordDocument(files)

      expect(result.isValid).toBe(false)
      expect(result.errors.some((e) => e.code === "MISSING_MAIN_DOCUMENT")).toBe(true)
    })

    it("should fail for empty archive", async () => {
      const result = await validation.validateWordDocument([])

      expect(result.isValid).toBe(false)
    })

    it("should detect excessive files", async () => {
      const files = Array.from({ length: 6000 }, (_, i) => ({
        path: `file${i}.xml`,
        isDirectory: false,
        size: 100,
      }))

      const result = await validation.validateWordDocument(files)

      expect(result.errors.some((e) => e.code === "EXCESSIVE_FILES")).toBe(true)
    })
  })

  describe("validateExcelDocument", () => {
    it("should validate a valid Excel document structure", async () => {
      const files = [
        { path: "[Content_Types].xml", isDirectory: false, size: 100 },
        { path: "xl/workbook.xml", isDirectory: false, size: 5000 },
        { path: "xl/worksheets/sheet1.xml", isDirectory: false, size: 10000 },
        { path: "xl/_rels/workbook.xml.rels", isDirectory: false, size: 200 },
      ]

      const result = await validation.validateExcelDocument(files)

      expect(result.isValid).toBe(true)
      expect(result.fileCount).toBe(4)
      expect(result.hasMainDocument).toBe(true)
    })
  })

  describe("validatePowerPointDocument", () => {
    it("should validate a valid PowerPoint document structure", async () => {
      const files = [
        { path: "[Content_Types].xml", isDirectory: false, size: 100 },
        { path: "ppt/presentation.xml", isDirectory: false, size: 5000 },
        { path: "ppt/slides/slide1.xml", isDirectory: false, size: 10000 },
        { path: "ppt/_rels/presentation.xml.rels", isDirectory: false, size: 200 },
      ]

      const result = await validation.validatePowerPointDocument(files)

      expect(result.isValid).toBe(true)
      expect(result.fileCount).toBe(4)
      expect(result.hasMainDocument).toBe(true)
    })
  })

  describe("validateZipIntegrity", () => {
    it("should pass for valid ZIP structure", async () => {
      const files = [
        { path: "file1.xml", isDirectory: false, size: 1000 },
        { path: "file2.xml", isDirectory: false, size: 2000 },
      ]

      const errors = await validation.validateZipIntegrity(files, 3000)

      expect(errors.length).toBe(0)
    })

    it("should detect duplicate paths", async () => {
      const files = [
        { path: "file1.xml", isDirectory: false, size: 1000 },
        { path: "file1.xml", isDirectory: false, size: 2000 },
      ]

      const errors = await validation.validateZipIntegrity(files, 3000)

      expect(errors.some((e) => e.code === "DUPLICATE_PATH")).toBe(true)
    })

    it("should detect deep nesting", async () => {
      const files = [
        { path: "a/b/c/d/e/f/g/h/i/j/k/file.xml", isDirectory: false, size: 1000 },
      ]

      const errors = await validation.validateZipIntegrity(files, 1000)

      expect(errors.some((e) => e.code === "DEEP_NESTING")).toBe(true)
    })

    it("should detect long filenames", async () => {
      const files = [
        { path: "a".repeat(300) + ".xml", isDirectory: false, size: 1000 },
      ]

      const errors = await validation.validateZipIntegrity(files, 1000)

      expect(errors.some((e) => e.code === "LONG_FILENAMES")).toBe(true)
    })

    it("should detect excessive images", async () => {
      const files = Array.from({ length: 1500 }, (_, i) => ({
        path: `image${i}.png`,
        isDirectory: false,
        size: 1000,
      }))

      const errors = await validation.validateZipIntegrity(files, 1500000)

      expect(errors.some((e) => e.code === "EXCESSIVE_IMAGES")).toBe(true)
    })
  })

  describe("validateRelationships", () => {
    it("should pass for valid relationships", () => {
      const relsContent = `
        <Relationships>
          <Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml" Id="rId1"/>
        </Relationships>
      `

      const errors = validation.validateRelationships(relsContent)

      expect(errors.length).toBe(0)
    })

    it("should fail for missing required relationship", () => {
      const relsContent = `
        <Relationships>
          <Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="word/styles.xml" Id="rId1"/>
        </Relationships>
      `

      const errors = validation.validateRelationships(relsContent)

      expect(errors.some((e) => e.code === "MISSING_RELATIONSHIP")).toBe(true)
    })
  })

  describe("validateRelationshipCount", () => {
    it("should pass for normal relationship count", () => {
      const rels = [
        { target: "word/document.xml", type: "officeDocument", id: "rId1" },
        { target: "word/styles.xml", type: "styles", id: "rId2" },
      ]

      const errors = validation.validateRelationshipCount(rels)

      expect(errors.length).toBe(0)
    })

    it("should fail for excessive relationships", () => {
      const rels = Array.from({ length: 1500 }, (_, i) => ({
        target: `file${i}.xml`,
        type: "unknown",
        id: `rId${i}`,
      }))

      const errors = validation.validateRelationshipCount(rels)

      expect(errors.some((e) => e.code === "EXCESSIVE_RELATIONSHIPS")).toBe(true)
    })
  })

  describe("validateMediaTypes", () => {
    it("should pass for supported media types", () => {
      const mediaFiles = [
        { path: "image1.png", type: "image/png", size: 1000 },
        { path: "image2.jpg", type: "image/jpeg", size: 2000 },
      ]

      const errors = validation.validateMediaTypes(mediaFiles)

      expect(errors.length).toBe(0)
    })

    it("should fail for unsupported media types", () => {
      const mediaFiles = [
        { path: "file1.exe", type: "application/exe", size: 1000 },
      ]

      const errors = validation.validateMediaTypes(mediaFiles)

      expect(errors.some((e) => e.code === "UNSUPPORTED_MEDIA_TYPE")).toBe(true)
    })
  })
})
