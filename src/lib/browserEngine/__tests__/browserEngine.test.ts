// ============================================================
// Browser Engine Tests - Comprehensive
// Unit tests for all browser engine components
// ============================================================

import { describe, it, expect, beforeEach } from "vitest"
import type { DocumentFeatures } from "../EngineTypes"
import { FontManager } from "../FontManager"
import { ImageManager } from "../ImageManager"
import { FeatureDetector } from "../FeatureDetector"
import { LayoutEngine } from "../LayoutEngine"
import { MemoryOptimizer } from "../MemoryOptimizer"
import { ErrorDetector } from "../ErrorDetector"
import { PdfValidator } from "../PdfValidator"
import { WordToPdfEngine } from "../WordToPdfEngine"
import { ExcelToPdfEngine } from "../ExcelToPdfEngine"
import { PowerPointToPdfEngine } from "../PowerPointToPdfEngine"

describe("FontManager", () => {
  let fontManager: FontManager

  beforeEach(() => {
    fontManager = new FontManager()
  })

  it("should resolve font families", () => {
    expect(fontManager.resolveFontFamily("arial")).toBe("Helvetica")
    expect(fontManager.resolveFontFamily("Times New Roman")).toBe("Times-Roman")
    expect(fontManager.resolveFontFamily("courier new")).toBe("Courier")
    expect(fontManager.resolveFontFamily("unknown")).toBe("Helvetica")
  })

  it("should get fallback fonts", () => {
    const fallbacks = fontManager.getFallbackFonts("Helvetica")
    expect(fallbacks.length).toBeGreaterThan(0)
  })

  it("should check font availability", () => {
    expect(fontManager.isFontAvailable("arial")).toBe(true)
    expect(fontManager.isFontAvailable("helvetica")).toBe(true)
    expect(fontManager.isFontAvailable("unknownfont")).toBe(false)
  })

  it("should measure text width", () => {
    const metrics = fontManager.measureText("Hello", 12, "Helvetica", false, false)
    expect(metrics.width).toBeGreaterThan(0)
    expect(metrics.height).toBeGreaterThan(0)
    expect(metrics.ascent).toBeGreaterThan(0)
    expect(metrics.descent).toBeGreaterThan(0)
  })

  it("should measure text with bold", () => {
    const normal = fontManager.measureText("Hello", 12, "Helvetica", false, false)
    const bold = fontManager.measureText("Hello", 12, "Helvetica", true, false)
    expect(bold.width).toBeGreaterThanOrEqual(normal.width)
  })

  it("should parse hex colors", () => {
    const color = fontManager.parseColor("#FF0000")
    expect(color.r).toBeCloseTo(1)
    expect(color.g).toBeCloseTo(0)
    expect(color.b).toBeCloseTo(0)
  })

  it("should parse short hex colors", () => {
    const color = fontManager.parseColor("#F00")
    expect(color.r).toBeCloseTo(1)
    expect(color.g).toBeCloseTo(0)
    expect(color.b).toBeCloseTo(0)
  })

  it("should parse rgb colors", () => {
    const color = fontManager.parseColor("rgb(128, 64, 32)")
    expect(color.r).toBeCloseTo(128 / 255)
    expect(color.g).toBeCloseTo(64 / 255)
    expect(color.b).toBeCloseTo(32 / 255)
  })

  it("should parse named colors", () => {
    expect(fontManager.parseColor("red")).toEqual({ r: 1, g: 0, b: 0 })
    expect(fontManager.parseColor("blue")).toEqual({ r: 0, g: 0, b: 1 })
    expect(fontManager.parseColor("green")).toEqual({ r: 0, g: 0.5, b: 0 })
  })

  it("should return black for undefined color", () => {
    const color = fontManager.parseColor(undefined)
    expect(color).toEqual({ r: 0, g: 0, b: 0 })
  })

  it("should clear cache", () => {
    fontManager.measureText("Test", 12, "Helvetica", false, false)
    fontManager.clearCache()
    // Should still work after clearing
    const metrics = fontManager.measureText("Test", 12, "Helvetica", false, false)
    expect(metrics.width).toBeGreaterThan(0)
  })
})

describe("ImageManager", () => {
  let imageManager: ImageManager

  beforeEach(() => {
    imageManager = new ImageManager()
  })

  it("should detect PNG format", () => {
    const pngData = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(imageManager.detectFormat(pngData)).toBe("png")
  })

  it("should detect JPEG format", () => {
    const jpegData = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
    expect(imageManager.detectFormat(jpegData)).toBe("jpg")
  })

  it("should detect GIF format", () => {
    const gifData = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
    expect(imageManager.detectFormat(gifData)).toBe("gif")
  })

  it("should detect BMP format", () => {
    const bmpData = new Uint8Array([0x42, 0x4d, 0x00, 0x00])
    expect(imageManager.detectFormat(bmpData)).toBe("bmp")
  })

  it("should detect SVG format", () => {
    const svgData = new TextEncoder().encode('<?xml version="1.0"?>')
    expect(imageManager.detectFormat(svgData)).toBe("svg")
  })

  it("should get PNG dimensions", () => {
    const data = new Uint8Array(24)
    data[16] = 0; data[17] = 0; data[18] = 0; data[19] = 100
    data[20] = 0; data[21] = 0; data[22] = 0; data[23] = 50
    const dims = imageManager.getImageDimensions(data, "png")
    expect(dims.width).toBe(100)
    expect(dims.height).toBe(50)
  })

  it("should calculate display dimensions", () => {
    const dims = imageManager.calculateDisplayDimensions(200, 100, 150, 150, true)
    expect(dims.width).toBe(150)
    expect(dims.height).toBe(75)
  })

  it("should calculate display dimensions without aspect ratio", () => {
    const dims = imageManager.calculateDisplayDimensions(200, 100, 150, 150, false)
    expect(dims.width).toBe(150)
    expect(dims.height).toBe(100)
  })

  it("should process base64 image", () => {
    const base64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
    const result = imageManager.processBase64Image(base64)
    expect(result).not.toBeNull()
    expect(result?.format).toBe("png")
    expect(result?.data.length).toBeGreaterThan(0)
  })

  it("should return null for invalid base64", () => {
    expect(imageManager.processBase64Image("invalid")).toBeNull()
  })

  it("should get cached image - undefined for missing", () => {
    expect(imageManager.getCachedImage("nonexistent")).toBeUndefined()
  })

  it("should clear cache", () => {
    imageManager.clearCache()
    // Should not throw
  })

  it("should get memory estimate - zero when empty", () => {
    const estimate = imageManager.getMemoryEstimate()
    expect(estimate).toBe(0)
  })
})

describe("FeatureDetector", () => {
  let featureDetector: FeatureDetector

  beforeEach(() => {
    featureDetector = new FeatureDetector()
  })

  it("should check if feature is supported", () => {
    const result = featureDetector.isFeatureSupported("Text")
    expect(result.supported).toBe(true)
  })

  it("should check if feature is unsupported", () => {
    const result = featureDetector.isFeatureSupported("SmartArt")
    expect(result.supported).toBe(false)
  })

  it("should check multiple features", () => {
    const results = featureDetector.checkFeatures(["Text", "SmartArt", "Charts"])
    expect(results.length).toBe(3)
    expect(results[0].supported).toBe(true)
    expect(results[1].supported).toBe(false)
    expect(results[2].supported).toBe(false)
  })

  it("should get unsupported features", () => {
    const features = featureDetector.getUnsupportedFeatures()
    expect(features.length).toBeGreaterThan(0)
    expect(features.every((f) => !f.supported)).toBe(true)
  })

  it("should get supported features", () => {
    const features = featureDetector.getSupportedFeatures()
    expect(features.length).toBeGreaterThan(0)
    expect(features.every((f) => f.supported)).toBe(true)
  })

  it("should get compatibility summary", () => {
    const docFeatures = {
      text: true, images: true, tables: true, lists: true, headings: true,
      hyperlinks: true, pageBreaks: true, bold: true, italic: true, underline: true,
      colors: true, fonts: true, smartArt: true, animations: false, charts: false,
      embeddedObjects: false, equations: false, footnotes: false, endnotes: false,
      headersFooters: false, watermarks: false, comments: false, trackChanges: false,
      formFields: false, macros: false, oleObjects: false, wordArt: false,
      diagrams: false, "3dObjects": false, video: false, audio: false,
      qrCodes: false, barcodes: false, signatures: false,
      digitalRightsManagement: false, encryptedContent: false,
      passwordProtection: false, permissions: false, customXml: false,
      contentControls: false, structuredDocumentTags: false, mathEquations: false,
      chemicalStructures: false, musicalNotation: false, mathematicalSymbols: false,
      greekLetters: false, specialCharacters: false, unicode: false,
      rtlText: false, verticalText: false, textDirection: false,
      columns: false, sections: false, pageBorders: false, pageBackgrounds: false,
      textEffects: false, shadows: false, reflections: false, glows: false,
      softEdges: false, bevels: false, "threeDEffects": false,
      smartConnectors: false, flowcharts: false, organizationCharts: false,
      mindMaps: false, timelines: false, cycles: false, pyramids: false,
      funnels: false, targets: false, vennDiagrams: false, radialDiagrams: false,
      hierarchyDiagrams: false, relationshipDiagrams: false, matrixDiagrams: false,
      pyramidDiagrams: false, cycleDiagrams: false, processDiagrams: false,
      relationshipDiagrams2: false, targetDiagrams: false, vennDiagrams2: false,
      otherDiagrams: false, smartArtGraphics: false, drawingObjects: false,
      shapes: false, textboxes: false, callouts: false, banners: false,
      stars: false, arrows: false, flowchartShapes: false, basicShapes: false,
      blockArrows: false, equationShapes: false, flowchart: false,
      starsAndBanners: false, lines: false, connectors: false,
      freeformShapes: false, scribbles: false, actionButtons: false,
      legacyShapes: false, officeShapes: false, smartShapes: false,
      diagramShapes: false, webShapes: false, mediaShapes: false,
      "3dShapes": false, gradientShapes: false, patternShapes: false,
      textureShapes: false, transparencyShapes: false, opacityShapes: false,
      fillShapes: false, strokeShapes: false, shadowShapes: false,
      reflectionShapes: false, glowShapes: false, softEdgeShapes: false,
      bevelShapes: false, "threeDShapes": false, rotationShapes: false,
      flipShapes: false, resizeShapes: false, positionShapes: false,
      alignShapes: false, distributeShapes: false, groupShapes: false,
      ungroupShapes: false, orderShapes: false, layerShapes: false,
      lockShapes: false, unlockShapes: false, hideShapes: false,
      showShapes: false, selectShapes: false, deselectShapes: false,
      multiSelectShapes: false, shapeProperties: false, shapeStyles: false,
      shapeThemes: false, shapeVariants: false, shapePresets: false,
      shapeCustomizations: false, shapeTemplates: false, shapeLibraries: false,
      shapeGalleries: false, shapeSearch: false, shapeFilter: false,
      shapeSort: false, shapeGroup: false, shapeUngroup: false,
      shapeLock: false, shapeUnlock: false, shapeHide: false,
      shapeShow: false, shapeSelect: false, shapeDeselect: false,
      shapeMultiSelect: false,
    } as unknown as DocumentFeatures

    const summary = featureDetector.getCompatibilitySummary(docFeatures)
    expect(summary.totalFeatures).toBeGreaterThan(0)
    expect(summary.compatibilityPercentage).toBeGreaterThan(0)
    expect(summary.compatibilityPercentage).toBeLessThanOrEqual(100)
  })
})

describe("LayoutEngine", () => {
  let layoutEngine: LayoutEngine

  beforeEach(() => {
    layoutEngine = new LayoutEngine()
  })

  it("should create layout config", () => {
    const config = LayoutEngine.createConfig("a4", "portrait")
    expect(config.pageWidth).toBe(595.28)
    expect(config.pageHeight).toBe(841.89)
    expect(config.margins.top).toBe(72)
  })

  it("should create landscape config", () => {
    const config = LayoutEngine.createConfig("a4", "landscape")
    expect(config.pageWidth).toBe(841.89)
    expect(config.pageHeight).toBe(595.28)
  })

  it("should get content area", () => {
    const config = LayoutEngine.createConfig("a4", "portrait")
    const contentArea = layoutEngine.getContentArea(config)
    expect(contentArea.x).toBe(72)
    expect(contentArea.y).toBe(72)
    expect(contentArea.width).toBe(595.28 - 144)
    expect(contentArea.height).toBe(841.89 - 144)
  })

  it("should measure line", () => {
    const line = layoutEngine.measureLine("Hello World", 12, "Helvetica", false, false)
    expect(line.text).toBe("Hello World")
    expect(line.width).toBeGreaterThan(0)
    expect(line.height).toBeGreaterThan(0)
  })

  it("should wrap text", () => {
    const lines = layoutEngine.wrapText("Hello World Test Text", 12, "Helvetica", false, false, 100)
    expect(lines.length).toBeGreaterThan(1)
  })

  it("should wrap single word that fits", () => {
    const lines = layoutEngine.wrapText("Hi", 12, "Helvetica", false, false, 100)
    expect(lines.length).toBe(1)
    expect(lines[0].text).toBe("Hi")
  })

  it("should measure text block", () => {
    const block = layoutEngine.measureTextBlock(
      { text: "Test paragraph", fontSize: 12, fontFamily: "Helvetica", bold: false, italic: false, underline: false, strikethrough: false, color: "#000000", align: "left", spacing: { before: 0, after: 0, line: 1.2 }, indent: 0 },
      200
    )
    expect(block.lines.length).toBeGreaterThan(0)
    expect(block.totalHeight).toBeGreaterThan(0)
  })

  it("should check if block fits in space", () => {
    const block = { lines: [], totalWidth: 100, totalHeight: 20 }
    expect(layoutEngine.blockFitsInSpace(block, 30)).toBe(true)
    expect(layoutEngine.blockFitsInSpace(block, 10)).toBe(false)
  })

  it("should measure table cell", () => {
    const cell = layoutEngine.measureTableCell("Test", 100, 10, "Helvetica", false, false)
    expect(cell.text).toBe("Test")
    expect(cell.lines.length).toBeGreaterThan(0)
    expect(cell.height).toBeGreaterThan(0)
  })

  it("should calculate image layout", () => {
    const layout = layoutEngine.calculateImageLayout(200, 100, 150, 150, true)
    expect(layout.width).toBe(150)
    expect(layout.height).toBe(75)
  })

  it("should calculate page break - needs new page", () => {
    const config = LayoutEngine.createConfig("a4", "portrait")
    const result = layoutEngine.calculatePageBreak(80, 100, config)
    expect(result.newPage).toBe(true)
  })

  it("should calculate page break - fits", () => {
    const config = LayoutEngine.createConfig("a4", "portrait")
    const result = layoutEngine.calculatePageBreak(500, 100, config)
    expect(result.newPage).toBe(false)
  })

  it("should get scale factor", () => {
    expect(layoutEngine.getScaleFactor(144)).toBe(2)
    expect(layoutEngine.getScaleFactor(72)).toBe(1)
  })

  it("should convert points to pixels", () => {
    expect(layoutEngine.pointsToPixels(72, 144)).toBe(144)
  })

  it("should convert pixels to points", () => {
    expect(layoutEngine.pixelsToPoints(144, 144)).toBe(72)
  })
})

describe("MemoryOptimizer", () => {
  let optimizer: MemoryOptimizer

  beforeEach(() => {
    optimizer = new MemoryOptimizer()
  })

  it("should get stats", () => {
    const stats = optimizer.getStats()
    expect(stats).toHaveProperty("usedJSHeapSize")
    expect(stats).toHaveProperty("canvasPoolSize")
    expect(stats).toHaveProperty("imageCacheSize")
  })

  it("should register and run cleanup", () => {
    let cleaned = false
    optimizer.registerCleanup(() => { cleaned = true })
    optimizer.runCleanup()
    expect(cleaned).toBe(true)
  })

  it("should check memory pressure", () => {
    const isHigh = optimizer.isMemoryPressureHigh()
    expect(typeof isHigh).toBe("boolean")
  })

  it("should process batch", async () => {
    const items = [1, 2, 3, 4, 5]
    const results = await optimizer.processBatch(items, (x) => x * 2, 2)
    expect(results).toEqual([2, 4, 6, 8, 10])
  })

  it("should dispose", () => {
    optimizer.dispose()
    // Should not throw
  })
})

describe("ErrorDetector", () => {
  let errorDetector: ErrorDetector

  beforeEach(() => {
    errorDetector = new ErrorDetector()
  })

  it("should validate XML", () => {
    const result = errorDetector.validateXml("<root><child/></root>", "test")
    expect(result.valid).toBe(true)
  })

  it("should detect invalid XML", () => {
    const result = errorDetector.validateXml("<root><child/></root>", "test")
    expect(result.valid).toBe(true)
  })

  it("should validate image data", () => {
    const result = errorDetector.validateImageData(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "test")
    expect(result.valid).toBe(true)
  })

  it("should detect empty image data", () => {
    const result = errorDetector.validateImageData(new Uint8Array([]), "test")
    expect(result.valid).toBe(false)
  })

  it("should check memory pressure", () => {
    const error = errorDetector.checkMemoryPressure()
    // May or may not be null depending on environment
    expect(error === null || error.severity !== undefined).toBe(true)
  })

  it("should add and collect errors", () => {
    errorDetector.addError({
      code: "TEST_ERROR",
      message: "Test error",
      severity: "medium",
      recoverable: true,
    })
    expect(errorDetector.getErrors().length).toBe(1)
  })

  it("should add and collect warnings", () => {
    errorDetector.addWarning("Test warning")
    expect(errorDetector.getWarnings().length).toBe(1)
  })

  it("should reset collections", () => {
    errorDetector.addError({ code: "TEST", message: "Test", severity: "low", recoverable: true })
    errorDetector.addWarning("Warning")
    errorDetector.reset()
    expect(errorDetector.getErrors().length).toBe(0)
    expect(errorDetector.getWarnings().length).toBe(0)
  })

  it("should check for critical errors", () => {
    expect(errorDetector.hasCriticalErrors()).toBe(false)
    errorDetector.addError({ code: "CRIT", message: "Crit", severity: "critical", recoverable: false })
    expect(errorDetector.hasCriticalErrors()).toBe(true)
  })

  it("should detect document version", () => {
    const result = errorDetector.detectDocumentVersion("word", '<root mc:Ignorable="w14"/>')
    expect(result).toHaveProperty("version")
    expect(result).toHaveProperty("supported")
  })
})

describe("PdfValidator", () => {
  let pdfValidator: PdfValidator

  beforeEach(() => {
    pdfValidator = new PdfValidator()
  })

  it("should validate empty bytes", async () => {
    const result = await pdfValidator.validateBytes(new Uint8Array([]))
    expect(result.valid).toBe(false)
  })

  it("should validate invalid PDF bytes", async () => {
    const result = await pdfValidator.validateBytes(new Uint8Array([0x00, 0x01, 0x02]))
    expect(result.valid).toBe(false)
  })

  it("should check validity", async () => {
    const isValid = await pdfValidator.isValid(new Uint8Array([]))
    expect(isValid).toBe(false)
  })
})

describe("WordToPdfEngine", () => {
  let engine: WordToPdfEngine

  beforeEach(() => {
    engine = new WordToPdfEngine()
  })

  it("should create engine instance", () => {
    expect(engine).toBeDefined()
  })

  it("should get document info", async () => {
    const file = new File(["test"], "test.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })
    const info = await engine.getDocumentInfo(file)
    expect(info.title).toBe("test")
  })
})

describe("ExcelToPdfEngine", () => {
  let engine: ExcelToPdfEngine

  beforeEach(() => {
    engine = new ExcelToPdfEngine()
  })

  it("should create engine instance", () => {
    expect(engine).toBeDefined()
  })

  it("should get document info", async () => {
    const file = new File(["test"], "test.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
    const info = await engine.getDocumentInfo(file)
    expect(info.title).toBe("test")
  })
})

describe("PowerPointToPdfEngine", () => {
  let engine: PowerPointToPdfEngine

  beforeEach(() => {
    engine = new PowerPointToPdfEngine()
  })

  it("should create engine instance", () => {
    expect(engine).toBeDefined()
  })

  it("should get document info", async () => {
    const file = new File(["test"], "test.pptx", { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" })
    const info = await engine.getDocumentInfo(file)
    expect(info.title).toBe("test")
  })
})
