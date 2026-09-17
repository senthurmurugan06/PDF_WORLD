// ============================================================
// FeatureLogger Tests
// ============================================================

import { describe, it, expect } from "vitest"
import { FeatureLogger } from "../FeatureLogger"

describe("FeatureLogger", () => {
  let logger: FeatureLogger

  beforeEach(() => {
    logger = new FeatureLogger("TestComponent")
  })

  describe("info", () => {
    it("should log info messages", () => {
      logger.info("Test message", { key: "value" })

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].level).toBe("INFO")
      expect(logs[0].message).toBe("Test message")
    })
  })

  describe("warn", () => {
    it("should log warning messages", () => {
      logger.warn("Warning message", { key: "value" })

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].level).toBe("WARN")
    })
  })

  describe("error", () => {
    it("should log error messages", () => {
      logger.error("Error message", { key: "value" })

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].level).toBe("ERROR")
    })
  })

  describe("debug", () => {
    it("should log debug messages", () => {
      logger.debug("Debug message", { key: "value" })

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].level).toBe("DEBUG")
    })
  })

  describe("getLogs", () => {
    it("should track all logs", () => {
      logger.info("Message 1")
      logger.info("Message 2")
      logger.warn("Message 3")

      const logs = logger.getLogs()

      expect(logs.length).toBe(3)
      expect(logs[0].level).toBe("INFO")
      expect(logs[1].level).toBe("INFO")
      expect(logs[2].level).toBe("WARN")
    })

    it("should include timestamps", () => {
      logger.info("Message 1")

      const logs = logger.getLogs()

      expect(logs[0].timestamp).toBeTruthy()
    })

    it("should include message and data", () => {
      logger.info("Test message", { key: "value" })

      const logs = logger.getLogs()

      expect(logs[0].message).toBe("Test message")
      expect(logs[0].data).toEqual({ key: "value" })
    })

    it("should include component name", () => {
      logger.info("Message 1")

      const logs = logger.getLogs()

      expect(logs[0].component).toBe("TestComponent")
    })
  })

  describe("getLogsByLevel", () => {
    it("should filter logs by level", () => {
      logger.info("Info message")
      logger.warn("Warning message")
      logger.error("Error message")
      logger.info("Another info")

      const infoLogs = logger.getLogsByLevel("INFO")

      expect(infoLogs.length).toBe(2)
      expect(infoLogs.every((l) => l.level === "INFO")).toBe(true)
    })
  })

  describe("getRecentLogs", () => {
    it("should return recent logs", () => {
      logger.info("Message 1")
      logger.info("Message 2")
      logger.info("Message 3")
      logger.info("Message 4")

      const recent = logger.getRecentLogs(2)

      expect(recent.length).toBe(2)
      expect(recent[0].message).toBe("Message 3")
      expect(recent[1].message).toBe("Message 4")
    })
  })

  describe("clearLogs", () => {
    it("should clear all logs", () => {
      logger.info("Message 1")
      logger.info("Message 2")

      logger.clearLogs()

      const logs = logger.getLogs()
      expect(logs.length).toBe(0)
    })
  })

  describe("generateAuditTrail", () => {
    it("should generate audit trail as string", () => {
      logger.info("Message 1")
      logger.info("Message 2")

      const trail = logger.generateAuditTrail()

      expect(trail).toBeTruthy()
      expect(typeof trail).toBe("string")
      expect(trail).toContain("Message 1")
      expect(trail).toContain("Message 2")
    })
  })

  describe("logAnalysisStart", () => {
    it("should log analysis start", () => {
      logger.logAnalysisStart("docx", "test.docx", 1024)

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].message).toBe("Analysis started")
    })
  })

  describe("logAnalysisComplete", () => {
    it("should log analysis complete", () => {
      logger.logAnalysisComplete("docx", 100, 10)

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].message).toBe("Analysis complete")
    })
  })

  describe("logFeatureDetected", () => {
    it("should log feature detection", () => {
      logger.logFeatureDetected("Paragraphs", "SUPPORTED", 5)

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].message).toBe("Feature detected")
    })
  })

  describe("logComplexityCalculated", () => {
    it("should log complexity calculation", () => {
      logger.logComplexityCalculated("LOW", 25)

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].message).toBe("Complexity calculated")
    })
  })

  describe("logEngineRecommended", () => {
    it("should log engine recommendation", () => {
      logger.logEngineRecommended("Browser", 85, "Simple document")

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].message).toBe("Engine recommended")
    })
  })

  describe("logUnsupportedFeature", () => {
    it("should log unsupported feature", () => {
      logger.logUnsupportedFeature("Macros", "HIGH", "Not supported")

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].level).toBe("WARN")
    })
  })

  describe("logValidationError", () => {
    it("should log validation error", () => {
      logger.logValidationError("INVALID_ZIP", "Corrupted archive", "critical")

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].level).toBe("ERROR")
    })
  })

  describe("logMemoryUsage", () => {
    it("should log memory usage", () => {
      logger.logMemoryUsage(50, 45)

      const logs = logger.getLogs()
      expect(logs.length).toBe(1)
      expect(logs[0].message).toBe("Memory usage")
    })
  })

  describe("maxLogs", () => {
    it("should respect maxLogs limit", () => {
      const smallLogger = new FeatureLogger("Test", 3)
      smallLogger.info("1")
      smallLogger.info("2")
      smallLogger.info("3")
      smallLogger.info("4")

      const logs = smallLogger.getLogs()
      expect(logs.length).toBe(3)
      expect(logs[0].message).toBe("2")
    })
  })
})
