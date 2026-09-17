// ============================================================
// FeatureClassifier Tests
// ============================================================

import { describe, it, expect } from "vitest"
import { FeatureClassifier } from "../FeatureClassifier"

describe("FeatureClassifier", () => {
  let classifier: FeatureClassifier

  beforeEach(() => {
    classifier = new FeatureClassifier()
  })

  describe("classifyFeatures", () => {
    it("should classify supported features", () => {
      const result = classifier.classifyFeatures(["Paragraphs", "PageBreaks", "Images"], "docx")

      expect(result.features).toHaveLength(3)
      expect(result.supportedCount).toBe(3)
      expect(result.partiallySupportedCount).toBe(0)
      expect(result.unsupportedCount).toBe(0)
      expect(result.unknownCount).toBe(0)
    })

    it("should classify partially supported features", () => {
      const result = classifier.classifyFeatures(["Sections", "Columns"], "docx")

      expect(result.features).toHaveLength(2)
      expect(result.partiallySupportedCount).toBe(2)
    })

    it("should classify unsupported features", () => {
      const result = classifier.classifyFeatures(["Macros", "SmartArt"], "docx")

      expect(result.features).toHaveLength(2)
      expect(result.unsupportedCount).toBe(2)
    })

    it("should handle unknown features", () => {
      const result = classifier.classifyFeatures(["UnknownFeature1", "Paragraphs"], "docx")

      expect(result.features).toHaveLength(2)
      expect(result.unknownCount).toBe(1)
      expect(result.supportedCount).toBe(1)
    })

    it("should handle empty features", () => {
      const result = classifier.classifyFeatures([], "docx")

      expect(result.features).toHaveLength(0)
      expect(result.supportedCount).toBe(0)
      expect(result.partiallySupportedCount).toBe(0)
      expect(result.unsupportedCount).toBe(0)
      expect(result.unknownCount).toBe(0)
    })
  })

  describe("getFeatureDefinitions", () => {
    it("should return Word feature definitions", () => {
      const defs = classifier.getFeatureDefinitions("docx")
      expect(defs.length).toBeGreaterThan(0)
      expect(defs.some((d) => d.name === "Paragraphs")).toBe(true)
    })

    it("should return Excel feature definitions", () => {
      const defs = classifier.getFeatureDefinitions("xlsx")
      expect(defs.length).toBeGreaterThan(0)
      expect(defs.some((d) => d.name === "Worksheets")).toBe(true)
    })

    it("should return PowerPoint feature definitions", () => {
      const defs = classifier.getFeatureDefinitions("pptx")
      expect(defs.length).toBeGreaterThan(0)
      expect(defs.some((d) => d.name === "Slides")).toBe(true)
    })
  })

  describe("getSupportedFeatures", () => {
    it("should return supported Word features", () => {
      const features = classifier.getSupportedFeatures("docx")
      expect(features).toContain("Paragraphs")
      expect(features).toContain("PageBreaks")
      expect(features).toContain("Images")
      expect(features).not.toContain("Macros")
      expect(features).not.toContain("SmartArt")
    })
  })

  describe("getUnsupportedFeatures", () => {
    it("should return unsupported Word features", () => {
      const features = classifier.getUnsupportedFeatures("docx")
      expect(features).toContain("Macros")
      expect(features).toContain("SmartArt")
      expect(features).toContain("VBAMacros")
    })
  })

  describe("getPartiallySupportedFeatures", () => {
    it("should return partially supported Word features", () => {
      const features = classifier.getPartiallySupportedFeatures("docx")
      expect(features).toContain("Sections")
      expect(features).toContain("Columns")
      expect(features).toContain("Headers")
    })
  })
})
