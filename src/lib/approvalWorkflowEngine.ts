// ============================================================
// Sign PDF - Approval Workflow Engine (Pluggable Abstraction)
// ============================================================
//
// Interface: ApprovalWorkflowEngine
// Implementation: ClientApprovalWorkflowEngine
//
// Manages multi-party signing workflows, sequential/parallel signing,
// signer ordering, and status tracking.
//
// Future replacement: Server-side workflow, DocuSign API, Adobe Sign API, etc.
// ============================================================

import type { AuditEntry } from "@/types/signPdf"

export interface SignerRequest {
  readonly id: string
  readonly name: string
  readonly email: string
  readonly order: number
  readonly status: "pending" | "sent" | "viewed" | "signed" | "declined"
  readonly signedAt?: number
  readonly declinedAt?: number
  readonly declineReason?: string
}

export interface ApprovalWorkflow {
  readonly id: string
  readonly documentId: string
  readonly signers: readonly SignerRequest[]
  readonly mode: "sequential" | "parallel"
  readonly status: "draft" | "in-progress" | "completed" | "declined"
  readonly createdAt: number
  readonly completedAt?: number
  readonly auditEntries: readonly AuditEntry[]
}

export interface ApprovalWorkflowEngine {
  createWorkflow(
    documentId: string,
    signers: readonly { name: string; email: string; order: number }[],
    mode: "sequential" | "parallel"
  ): ApprovalWorkflow

  addSigner(
    workflow: ApprovalWorkflow,
    signer: { name: string; email: string; order: number }
  ): ApprovalWorkflow

  removeSigner(workflow: ApprovalWorkflow, signerId: string): ApprovalWorkflow

  updateSignerStatus(
    workflow: ApprovalWorkflow,
    signerId: string,
    status: SignerRequest["status"]
  ): ApprovalWorkflow

  getNextSigner(workflow: ApprovalWorkflow): SignerRequest | null

  canSign(workflow: ApprovalWorkflow, signerId: string): boolean

  isComplete(workflow: ApprovalWorkflow): boolean

  getProgress(workflow: ApprovalWorkflow): {
    total: number
    signed: number
    pending: number
    declined: number
    percentage: number
  }

  dispose(): void
}

function generateId(): string {
  return `wf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function generateSignerId(): string {
  return `signer_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export class ClientApprovalWorkflowEngine implements ApprovalWorkflowEngine {
  createWorkflow(
    documentId: string,
    signers: readonly { name: string; email: string; order: number }[],
    mode: "sequential" | "parallel"
  ): ApprovalWorkflow {
    return {
      id: generateId(),
      documentId,
      signers: signers.map((s) => ({
        id: generateSignerId(),
        name: s.name,
        email: s.email,
        order: s.order,
        status: "pending" as const,
      })),
      mode,
      status: "draft",
      createdAt: Date.now(),
      auditEntries: [],
    }
  }

  addSigner(
    workflow: ApprovalWorkflow,
    signer: { name: string; email: string; order: number }
  ): ApprovalWorkflow {
    const newSigner: SignerRequest = {
      id: generateSignerId(),
      name: signer.name,
      email: signer.email,
      order: signer.order,
      status: "pending",
    }
    return {
      ...workflow,
      signers: [...workflow.signers, newSigner],
    }
  }

  removeSigner(workflow: ApprovalWorkflow, signerId: string): ApprovalWorkflow {
    return {
      ...workflow,
      signers: workflow.signers.filter((s) => s.id !== signerId),
    }
  }

  updateSignerStatus(
    workflow: ApprovalWorkflow,
    signerId: string,
    status: SignerRequest["status"]
  ): ApprovalWorkflow {
    const updatedSigners = workflow.signers.map((s) => {
      if (s.id !== signerId) return s
      const now = Date.now()
      return {
        ...s,
        status,
        ...(status === "signed" ? { signedAt: now } : {}),
        ...(status === "declined" ? { declinedAt: now } : {}),
      }
    })

    const allSigned = updatedSigners.every((s) => s.status === "signed")
    const anyDeclined = updatedSigners.some((s) => s.status === "declined")

    return {
      ...workflow,
      signers: updatedSigners,
      status: allSigned
        ? "completed"
        : anyDeclined
          ? "declined"
          : "in-progress",
      ...(allSigned ? { completedAt: Date.now() } : {}),
    }
  }

  getNextSigner(workflow: ApprovalWorkflow): SignerRequest | null {
    const pending = workflow.signers
      .filter((s) => s.status === "pending")
      .sort((a, b) => a.order - b.order)

    if (pending.length === 0) return null

    if (workflow.mode === "sequential") {
      return pending[0]
    }

    return pending[0]
  }

  canSign(workflow: ApprovalWorkflow, signerId: string): boolean {
    const signer = workflow.signers.find((s) => s.id === signerId)
    if (!signer || signer.status !== "pending") return false

    if (workflow.mode === "sequential") {
      const earlierSigners = workflow.signers
        .filter((s) => s.order < signer.order)
        .filter((s) => s.id !== signerId)
      return earlierSigners.every((s) => s.status === "signed")
    }

    return true
  }

  isComplete(workflow: ApprovalWorkflow): boolean {
    return workflow.signers.every((s) => s.status === "signed")
  }

  getProgress(workflow: ApprovalWorkflow): {
    total: number
    signed: number
    pending: number
    declined: number
    percentage: number
  } {
    const total = workflow.signers.length
    const signed = workflow.signers.filter((s) => s.status === "signed").length
    const pending = workflow.signers.filter((s) => s.status === "pending").length
    const declined = workflow.signers.filter((s) => s.status === "declined").length

    return {
      total,
      signed,
      pending,
      declined,
      percentage: total > 0 ? Math.round((signed / total) * 100) : 0,
    }
  }

  dispose(): void {
    // Cleanup
  }
}

export function createApprovalWorkflowEngine(): ApprovalWorkflowEngine {
  return new ClientApprovalWorkflowEngine()
}
