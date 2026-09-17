// ============================================================
// Translate PDF - Workflow Engine
// Manages the translation workflow pipeline
// ============================================================

export type WorkflowStep =
  | "upload"
  | "validate"
  | "detect-language"
  | "ocr"
  | "extract"
  | "chunk"
  | "translate"
  | "rebuild"
  | "preview"
  | "export"
  | "complete"

export type WorkflowStepInfo = {
  readonly step: WorkflowStep
  readonly label: string
  readonly description: string
  readonly progress: number
  readonly status: "pending" | "active" | "completed" | "error" | "skipped"
}

export interface WorkflowEngine {
  getSteps(): readonly WorkflowStepInfo[]
  getStepIndex(step: WorkflowStep): number
  getStepProgress(currentStep: WorkflowStep, stepProgress: number): number
  dispose(): void
}

const WORKFLOW_STEPS: readonly WorkflowStepInfo[] = [
  { step: "upload", label: "Upload PDF", description: "Loading document", progress: 0, status: "pending" },
  { step: "validate", label: "Validate", description: "Checking document integrity", progress: 5, status: "pending" },
  { step: "detect-language", label: "Detect Language", description: "Identifying source language", progress: 10, status: "pending" },
  { step: "ocr", label: "OCR", description: "Extracting text from scanned pages", progress: 20, status: "pending" },
  { step: "extract", label: "Extract Text", description: "Extracting document content", progress: 30, status: "pending" },
  { step: "chunk", label: "Chunk", description: "Splitting into translatable chunks", progress: 40, status: "pending" },
  { step: "translate", label: "Translate", description: "Translating content", progress: 50, status: "pending" },
  { step: "rebuild", label: "Rebuild Layout", description: "Reconstructing document layout", progress: 85, status: "pending" },
  { step: "preview", label: "Preview", description: "Generating translation preview", progress: 95, status: "pending" },
  { step: "export", label: "Export", description: "Exporting translated document", progress: 98, status: "pending" },
  { step: "complete", label: "Complete", description: "Translation complete", progress: 100, status: "pending" },
]

class ClientWorkflowEngine implements WorkflowEngine {
  getSteps(): readonly WorkflowStepInfo[] {
    return WORKFLOW_STEPS
  }

  getStepIndex(step: WorkflowStep): number {
    return WORKFLOW_STEPS.findIndex((s) => s.step === step)
  }

  getStepProgress(currentStep: WorkflowStep, stepProgress: number): number {
    const steps = WORKFLOW_STEPS
    const currentIndex = this.getStepIndex(currentStep)
    if (currentIndex < 0) return 0

    const current = steps[currentIndex]
    const next = steps[currentIndex + 1]

    if (!next) return 100

    const rangeStart = current.progress
    const rangeEnd = next.progress
    const rangeSize = rangeEnd - rangeStart

    return rangeStart + (stepProgress / 100) * rangeSize
  }

  dispose(): void {}
}

export function createWorkflowEngine(): WorkflowEngine {
  return new ClientWorkflowEngine()
}
