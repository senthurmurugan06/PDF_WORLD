// ============================================================
// ComplexityEstimator Tests
// ============================================================

import { describe, it, expect } from "vitest"
import { ComplexityEstimator } from "../ComplexityEstimator"

describe("ComplexityEstimator", () => {
  let estimator: ComplexityEstimator

  beforeEach(() => {
    estimator = new ComplexityEstimator()
  })

  describe("estimateComplexity", () => {
    it("should estimate LOW complexity for simple document", () => {
      const result = estimator.estimateComplexity({
        documentSize: 1024 * 10,
        pageCount: 1,
        slideCount: 0,
        worksheetCount: 0,
        objectCount: 2,
        imageCount: 1,
        chartCount: 0,
        tableCount: 0,
        shapeCount: 0,
        animationCount: 0,
        embeddedObjectCount: 0,
        features: [
          { name: "Paragraphs", classification: "SUPPORTED", severity: "INFO", description: "", count: 5 },
          { name: "Images", classification: "SUPPORTED", severity: "INFO", description: "", count: 1 },
        ],
        documentType: "docx",
      })

      expect(result.level).toBe("LOW")
      expect(result.score).toBeLessThan(50)
      expect(result.estimatedMemoryMB).toBeGreaterThan(0)
      expect(result.estimatedRuntimeMs).toBeGreaterThan(0)
    })

    it("should estimate MEDIUM complexity for moderate document", () => {
      const result = estimator.estimateComplexity({
        documentSize: 1024 * 100,
        pageCount: 10,
        slideCount: 0,
        worksheetCount: 0,
        objectCount: 20,
        imageCount: 10,
        chartCount: 2,
        tableCount: 5,
        shapeCount: 3,
        animationCount: 0,
        embeddedObjectCount: 0,
        features: [
          { name: "Tables", classification: "SUPPORTED", severity: "INFO", description: "", count: 5 },
          { name: "FloatingImages", classification: "PARTIALLY_SUPPORTED", severity: "MEDIUM", description: "", count: 2 },
        ],
        documentType: "docx",
      })

      expect(result.level).toBe("MEDIUM")
      expect(result.score).toBeGreaterThanOrEqual(50)
      expect(result.score).toBeLessThan(150)
    })

    it("should estimate HIGH complexity for complex document", () => {
      const result = estimator.estimateComplexity({
        documentSize: 1024 * 500,
        pageCount: 30,
        slideCount: 0,
        worksheetCount: 0,
        objectCount: 50,
        imageCount: 20,
        chartCount: 5,
        tableCount: 10,
        shapeCount: 8,
        animationCount: 2,
        embeddedObjectCount: 2,
        features: [
          { name: "Charts", classification: "PARTIALLY_SUPPORTED", severity: "MEDIUM", description: "", count: 5 },
          { name: "SmartArt", classification: "PARTIALLY_SUPPORTED", severity: "MEDIUM", description: "", count: 2 },
        ],
        documentType: "docx",
      })

      expect(result.level).toBe("HIGH")
      expect(result.score).toBeGreaterThanOrEqual(150)
      expect(result.score).toBeLessThan(300)
    })

    it("should estimate CRITICAL complexity for very complex document", () => {
      const result = estimator.estimateComplexity({
        documentSize: 1024 * 1024 * 10,
        pageCount: 100,
        slideCount: 0,
        worksheetCount: 0,
        objectCount: 500,
        imageCount: 200,
        chartCount: 50,
        tableCount: 100,
        shapeCount: 50,
        animationCount: 20,
        embeddedObjectCount: 20,
        features: [
          { name: "Macros", classification: "UNSUPPORTED", severity: "HIGH", description: "", count: 10 },
          { name: "EmbeddedVideo", classification: "UNSUPPORTED", severity: "HIGH", description: "", count: 5 },
        ],
        documentType: "docx",
      })

      expect(result.level).toBe("CRITICAL")
      expect(result.score).toBeGreaterThanOrEqual(300)
    })
  })

  describe("getLevelDescription", () => {
    it("should return description for LOW complexity", () => {
      const desc = estimator.getLevelDescription("LOW")
      expect(desc).toContain("Simple")
    })

    it("should return description for MEDIUM complexity", () => {
      const desc = estimator.getLevelDescription("MEDIUM")
      expect(desc).toContain("Moderate")
    })

    it("should return description for HIGH complexity", () => {
      const desc = estimator.getLevelDescription("HIGH")
      expect(desc).toContain("Complex")
    })

    it("should return description for CRITICAL complexity", () => {
      const desc = estimator.getLevelDescription("CRITICAL")
      expect(desc).toContain("Very complex")
    })
  })

  describe("custom weights", () => {
    it("should use custom weights", () => {
      const customEstimator = new ComplexityEstimator({
        objectWeight: 10,
        imageWeight: 10,
        chartWeight: 10,
        tableWeight: 10,
        shapeWeight: 10,
        animationWeight: 10,
        embeddedWeight: 10,
        featureWeight: 10,
        unsupportedWeight: 10,
      })

      const result = customEstimator.estimateComplexity({
        documentSize: 1024 * 10,
        pageCount: 1,
        slideCount: 0,
        worksheetCount: 0,
        objectCount: 10,
        imageCount: 10,
        chartCount: 0,
        tableCount: 0,
        shapeCount: 0,
        animationCount: 0,
        embeddedObjectCount: 0,
        features: [],
        documentType: "docx",
      })

      expect(result.score).toBeGreaterThan(100)
    })
  })
})
