// ============================================================
// FeatureEvents Tests
// ============================================================

import { describe, it, expect, vi } from "vitest"
import { FeatureEventEmitter } from "../FeatureEvents"

describe("FeatureEventEmitter", () => {
  let emitter: FeatureEventEmitter

  beforeEach(() => {
    emitter = new FeatureEventEmitter()
  })

  describe("on", () => {
    it("should register and emit event", () => {
      const callback = vi.fn()
      emitter.on("DocumentAnalyzed", callback)

      emitter.emit({
        type: "DocumentAnalyzed",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          fileName: "test.docx",
          fileSize: 1024,
          documentType: "docx",
          analysisTime: 100,
          featureCount: 10,
        },
      })

      expect(callback).toHaveBeenCalledTimes(1)
    })

    it("should support multiple listeners", () => {
      const callback1 = vi.fn()
      const callback2 = vi.fn()

      emitter.on("DocumentAnalyzed", callback1)
      emitter.on("DocumentAnalyzed", callback2)

      emitter.emit({
        type: "DocumentAnalyzed",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          fileName: "test.docx",
          fileSize: 1024,
          documentType: "docx",
          analysisTime: 100,
          featureCount: 10,
        },
      })

      expect(callback1).toHaveBeenCalledTimes(1)
      expect(callback2).toHaveBeenCalledTimes(1)
    })

    it("should return unsubscribe function", () => {
      const callback = vi.fn()
      const unsubscribe = emitter.on("DocumentAnalyzed", callback)

      emitter.emit({
        type: "DocumentAnalyzed",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          fileName: "test.docx",
          fileSize: 1024,
          documentType: "docx",
          analysisTime: 100,
          featureCount: 10,
        },
      })

      expect(callback).toHaveBeenCalledTimes(1)

      unsubscribe()

      emitter.emit({
        type: "DocumentAnalyzed",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          fileName: "test2.docx",
          fileSize: 2048,
          documentType: "docx",
          analysisTime: 200,
          featureCount: 20,
        },
      })

      expect(callback).toHaveBeenCalledTimes(1)
    })
  })

  describe("onAll", () => {
    it("should subscribe to all events", () => {
      const callback = vi.fn()
      emitter.onAll(callback)

      emitter.emit({
        type: "DocumentAnalyzed",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          fileName: "test.docx",
          fileSize: 1024,
          documentType: "docx",
          analysisTime: 100,
          featureCount: 10,
        },
      })

      emitter.emit({
        type: "FeaturesDetected",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          features: [],
          supportedCount: 5,
          unsupportedCount: 2,
        },
      })

      expect(callback).toHaveBeenCalledTimes(2)
    })
  })

  describe("emit", () => {
    it("should emit event to correct handlers", () => {
      const handler1 = vi.fn()
      const handler2 = vi.fn()

      emitter.on("DocumentAnalyzed", handler1)
      emitter.on("FeaturesDetected", handler2)

      emitter.emit({
        type: "DocumentAnalyzed",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          fileName: "test.docx",
          fileSize: 1024,
          documentType: "docx",
          analysisTime: 100,
          featureCount: 10,
        },
      })

      expect(handler1).toHaveBeenCalledTimes(1)
      expect(handler2).not.toHaveBeenCalled()
    })
  })

  describe("clear", () => {
    it("should remove all handlers", () => {
      const callback = vi.fn()
      emitter.on("DocumentAnalyzed", callback)
      emitter.on("FeaturesDetected", callback)

      emitter.clear()

      emitter.emit({
        type: "DocumentAnalyzed",
        timestamp: new Date(),
        documentType: "docx",
        data: {
          fileName: "test.docx",
          fileSize: 1024,
          documentType: "docx",
          analysisTime: 100,
          featureCount: 10,
        },
      })

      expect(callback).not.toHaveBeenCalled()
    })
  })

  describe("handlerCount", () => {
    it("should return handler count for event", () => {
      emitter.on("DocumentAnalyzed", vi.fn())
      emitter.on("DocumentAnalyzed", vi.fn())
      emitter.on("FeaturesDetected", vi.fn())

      expect(emitter.handlerCount("DocumentAnalyzed")).toBe(2)
      expect(emitter.handlerCount("FeaturesDetected")).toBe(1)
      expect(emitter.handlerCount("Unknown")).toBe(0)
    })
  })
})
