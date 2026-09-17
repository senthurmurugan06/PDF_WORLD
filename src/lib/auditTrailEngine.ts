// ============================================================
// Sign PDF - Audit Trail Engine (Pluggable Abstraction)
// ============================================================
//
// Interface: AuditTrailEngine
// Implementation: ClientAuditTrailEngine
//
// Generates and manages cryptographic audit trails for signed PDFs.
// Tracks signing time, document hash, signer identity, action history.
//
// Future replacement: Blockchain-based, Server-side, Timestamp Authority, etc.
// ============================================================

import type { AuditEntry, AuditTrail } from "@/types/signPdf"

export interface AuditTrailEngine {
  createTrail(documentBytes: Uint8Array): Promise<AuditTrail>

  addEntry(
    trail: AuditTrail,
    action: string,
    signerName: string,
    signatureId?: string
  ): Promise<AuditTrail>

  hashDocument(bytes: Uint8Array): Promise<string>

  exportTrail(trail: AuditTrail): string

  importTrail(json: string): AuditTrail | null

  dispose(): void
}

function generateId(): string {
  return `audit_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

async function computeHash(data: Uint8Array): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", new Uint8Array(data))
  const hashArray = new Uint8Array(hashBuffer)
  return Array.from(hashArray)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

export class ClientAuditTrailEngine implements AuditTrailEngine {
  async hashDocument(bytes: Uint8Array): Promise<string> {
    return computeHash(bytes)
  }

  async createTrail(documentBytes: Uint8Array): Promise<AuditTrail> {
    const hash = await this.hashDocument(documentBytes)
    return {
      entries: [],
      documentHash: hash,
      createdAt: Date.now(),
    }
  }

  async addEntry(
    trail: AuditTrail,
    action: string,
    signerName: string,
    signatureId?: string
  ): Promise<AuditTrail> {
    const entry: AuditEntry = {
      id: generateId(),
      timestamp: Date.now(),
      action,
      signerName,
      signatureId,
      documentHash: trail.documentHash,
      metadata: {
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
        platform: typeof navigator !== "undefined" ? navigator.platform : "unknown",
      },
    }

    return {
      ...trail,
      entries: [...trail.entries, entry],
    }
  }

  exportTrail(trail: AuditTrail): string {
    return JSON.stringify(trail, null, 2)
  }

  importTrail(json: string): AuditTrail | null {
    try {
      const parsed = JSON.parse(json)
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        "entries" in parsed &&
        "documentHash" in parsed &&
        "createdAt" in parsed
      ) {
        return parsed as AuditTrail
      }
      return null
    } catch {
      return null
    }
  }

  dispose(): void {
    // Cleanup
  }
}

export function createAuditTrailEngine(): AuditTrailEngine {
  return new ClientAuditTrailEngine()
}
