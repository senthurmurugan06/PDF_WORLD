// ============================================================
// EngineRecommendationService Tests
// ============================================================

import { describe, it, expect } from "vitest"
import { EngineRecommendationService } from "../EngineRecommendationService"

describe("EngineRecommendationService", () => {
  let service: EngineRecommendationService

  beforeEach(() => {
    service = new EngineRecommendationService()
  })

  describe("recommendEngine", () => {
    it("should recommend Browser for simple Word document", () => {
      const result = service.recommendEngine(
        "docx",
        "LOW",
        1024 * 100,
        [
          { name: "Paragraphs", classification: "SUPPORTED", severity: "INFO", description: "", count: 5 },
          { name: "Images", classification: "SUPPORTED", severity: "INFO", description: "", count: 2 },
        ]
      )

      expect(result.engine).toBe("Browser")
      expect(result.confidence).toBeGreaterThan(50)
    })

    it("should recommend an engine for complex document", () => {
      const result = service.recommendEngine(
        "docx",
        "HIGH",
        1024 * 1024,
        [
          { name: "Charts", classification: "PARTIALLY_SUPPORTED", severity: "MEDIUM", description: "", count: 10 },
          { name: "SmartArt", classification: "PARTIALLY_SUPPORTED", severity: "MEDIUM", description: "", count: 5 },
        ]
      )

      expect(["LibreOffice", "MicrosoftOffice"]).toContain(result.engine)
      expect(result.confidence).toBeGreaterThan(50)
    })

    it("should recommend MicrosoftOffice for critical features", () => {
      const result = service.recommendEngine(
        "docx",
        "CRITICAL",
        1024 * 1024 * 10,
        [
          { name: "Macros", classification: "UNSUPPORTED", severity: "HIGH", description: "", count: 1 },
          { name: "EmbeddedVideo", classification: "UNSUPPORTED", severity: "HIGH", description: "", count: 2 },
        ]
      )

      expect(result.engine).toBe("MicrosoftOffice")
      expect(result.confidence).toBeGreaterThan(50)
    })

    it("should recommend Browser for simple Excel document", () => {
      const result = service.recommendEngine(
        "xlsx",
        "LOW",
        1024 * 50,
        [
          { name: "Worksheets", classification: "SUPPORTED", severity: "INFO", description: "", count: 2 },
          { name: "Formulas", classification: "SUPPORTED", severity: "INFO", description: "", count: 20 },
        ]
      )

      expect(result.engine).toBe("Browser")
    })

    it("should recommend an engine for complex PowerPoint", () => {
      const result = service.recommendEngine(
        "pptx",
        "HIGH",
        1024 * 500,
        [
          { name: "Animations", classification: "UNSUPPORTED", severity: "HIGH", description: "", count: 10 },
          { name: "ThreeDEffects", classification: "PARTIALLY_SUPPORTED", severity: "HIGH", description: "", count: 5 },
        ]
      )

      expect(["LibreOffice", "MicrosoftOffice"]).toContain(result.engine)
    })

    it("should return confidence between 0 and 100", () => {
      const result = service.recommendEngine(
        "docx",
        "LOW",
        1024,
        []
      )

      expect(result.confidence).toBeGreaterThanOrEqual(0)
      expect(result.confidence).toBeLessThanOrEqual(100)
    })

    it("should provide reason for recommendation", () => {
      const result = service.recommendEngine(
        "docx",
        "LOW",
        1024,
        []
      )

      expect(result.reason).toBeTruthy()
      expect(typeof result.reason).toBe("string")
    })
  })

  describe("estimateQuality", () => {
    it("should estimate quality for Browser engine", () => {
      const result = service.estimateQuality(
        "Browser",
        [
          { name: "Paragraphs", classification: "SUPPORTED", severity: "INFO", description: "", count: 5 },
        ],
        "LOW"
      )

      expect(result.expectedSimilarity).toBeGreaterThan(0)
      expect(result.expectedSimilarity).toBeLessThanOrEqual(100)
      expect(result.expectedRenderingQuality).toBeDefined()
      expect(result.expectedRuntime).toBeGreaterThan(0)
      expect(result.expectedMemoryMB).toBeGreaterThan(0)
      expect(result.expectedConversionSuccess).toBeGreaterThan(0)
      expect(result.confidenceLevel).toBeGreaterThan(0)
    })

    it("should estimate quality for MicrosoftOffice engine", () => {
      const result = service.estimateQuality(
        "MicrosoftOffice",
        [
          { name: "Macros", classification: "UNSUPPORTED", severity: "HIGH", description: "", count: 1 },
        ],
        "CRITICAL"
      )

      expect(result.expectedSimilarity).toBeGreaterThan(0)
      expect(result.warnings.length).toBeGreaterThan(0)
    })

    it("should reduce quality for unsupported features", () => {
      const withUnsupported = service.estimateQuality(
        "Browser",
        [
          { name: "Macros", classification: "UNSUPPORTED", severity: "HIGH", description: "", count: 1 },
        ],
        "LOW"
      )

      const withoutUnsupported = service.estimateQuality(
        "Browser",
        [],
        "LOW"
      )

      expect(withUnsupported.expectedSimilarity).toBeLessThan(withoutUnsupported.expectedSimilarity)
    })
  })

  describe("getEngineCapabilities", () => {
    it("should return capabilities for Browser engine", () => {
      const capabilities = service.getEngineCapabilities("Browser")

      expect(capabilities).toBeDefined()
      expect(capabilities?.engine).toBe("Browser")
      expect(capabilities?.maxComplexity).toBe("LOW")
      expect(capabilities?.supportedFormats).toContain("docx")
    })

    it("should return capabilities for LibreOffice engine", () => {
      const capabilities = service.getEngineCapabilities("LibreOffice")

      expect(capabilities).toBeDefined()
      expect(capabilities?.engine).toBe("LibreOffice")
      expect(capabilities?.supportedFormats).toContain("docx")
      expect(capabilities?.supportedFormats).toContain("xlsx")
      expect(capabilities?.supportedFormats).toContain("pptx")
    })

    it("should return capabilities for MicrosoftOffice engine", () => {
      const capabilities = service.getEngineCapabilities("MicrosoftOffice")

      expect(capabilities).toBeDefined()
      expect(capabilities?.engine).toBe("MicrosoftOffice")
      expect(capabilities?.maxComplexity).toBe("CRITICAL")
    })

    it("should return undefined for unknown engine", () => {
      const capabilities = service.getEngineCapabilities("UnknownEngine" as any)
      expect(capabilities).toBeUndefined()
    })
  })

  describe("getAvailableEngines", () => {
    it("should return list of available engines", () => {
      const engines = service.getAvailableEngines()

      expect(engines.length).toBeGreaterThan(0)
      expect(engines).toContain("Browser")
      expect(engines).toContain("LibreOffice")
      expect(engines).toContain("MicrosoftOffice")
    })
  })
})
