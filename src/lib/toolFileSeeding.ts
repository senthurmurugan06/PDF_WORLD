// ============================================================
// Tool file seeding — single authoritative handoff of the
// upload-screen selection into store-backed workspaces.
//
// Phase 53: the upload screen (ToolTemplate) owns the selection;
// the workspace store is seeded from it exactly once per
// selection. If the store still holds a previous session's
// files, they are replaced — never shown instead of the file
// the user just selected, and never duplicated.
// ============================================================

import { usePdfToImageStore } from "@/store/pdfToImageStore"
import { usePdfToWordStore } from "@/store/pdfToWordStore"
import { usePdfToPptStore } from "@/store/pdfToPptStore"
import { usePdfToExcelStore } from "@/store/pdfToExcelStore"
import { usePdfAToPdfStore } from "@/store/pdfAToPdfStore"
import { useSplitPdfStore } from "@/store/splitPdfStore"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useExtractPagesStore } from "@/store/extractPagesStore"
import { useOrganizePdfStore } from "@/store/organizePdfStore"
import { useUnlockPdfStore } from "@/store/unlockPdfStore"
import { useProtectPdfStore } from "@/store/protectPdfStore"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import { useTranslatePdfStore } from "@/store/translatePdfStore"

/** Identity used to recognise "the same file" across selections. */
export function fileIdentityKey(file: { name: string; size: number }): string {
  return `${file.name}::${file.size}`
}

/** Remove accidental duplicates (same name + size) within one selection. */
export function dedupeFiles(files: readonly File[]): File[] {
  const seen = new Set<string>()
  const unique: File[] = []
  for (const file of files) {
    const key = fileIdentityKey(file)
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(file)
  }
  return unique
}

/**
 * True when the workspace already holds exactly this selection
 * (same files, any order) — seeding is then a no-op, which keeps
 * StrictMode remounts and effect re-runs duplicate-free.
 */
export function selectionMatchesExisting(
  selected: readonly { name: string; size: number }[],
  existing: readonly { name: string; size: number }[],
): boolean {
  if (selected.length !== existing.length) return false
  const existingKeys = new Set(existing.map(fileIdentityKey))
  return selected.every((file) => existingKeys.has(fileIdentityKey(file)))
}

interface SeedTarget {
  existing: readonly { name: string; size: number }[]
  clear: () => void
  add: (file: File) => Promise<void>
}

function seedTargetFor(toolId: string | undefined): SeedTarget | null {
  switch (toolId) {
    case "pdf-to-jpg": {
      const s = usePdfToImageStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-word": {
      const s = usePdfToWordStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-powerpoint": {
      const s = usePdfToPptStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-excel": {
      const s = usePdfToExcelStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-pdfa": {
      const s = usePdfAToPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "split-pdf": {
      const s = useSplitPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "remove-pages": {
      const s = useRemovePagesStore.getState()
      return { existing: s.documents, clear: s.actions.clearDocuments, add: (f) => s.actions.addDocument(f) }
    }
    case "extract-pages": {
      const s = useExtractPagesStore.getState()
      return { existing: s.documents, clear: s.actions.clearDocuments, add: (f) => s.actions.addDocument(f) }
    }
    case "organize-pdf": {
      const s = useOrganizePdfStore.getState()
      return { existing: s.documents, clear: s.actions.clearDocuments, add: (f) => s.actions.addDocument(f) }
    }
    case "unlock-pdf": {
      const s = useUnlockPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "protect-pdf": {
      const s = useProtectPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "ai-summarizer": {
      const s = useAiSummarizerStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "translate-pdf": {
      const s = useTranslatePdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    default:
      return null
  }
}

/**
 * Seed the workspace store for `toolId` with the upload-screen
 * selection. No-op when the store already holds exactly this
 * selection; otherwise any stale files from a previous session
 * are cleared first so the workspace shows the file(s) the user
 * just selected — asked once, displayed once.
 */
export async function seedWorkspaceStore(
  toolId: string | undefined,
  selectedFiles: readonly File[],
): Promise<void> {
  const target = seedTargetFor(toolId)
  if (!target || selectedFiles.length === 0) return
  const selection = dedupeFiles(selectedFiles)
  if (selectionMatchesExisting(selection, target.existing)) return
  if (target.existing.length > 0) target.clear()
  for (const file of selection) {
    await target.add(file)
  }
}

/**
 * Sync a files-prop workspace store with the upload-screen
 * selection: no-op if it already holds exactly this selection
 * (StrictMode remount / effect re-run), otherwise clear stale
 * files from a previous session and load the new selection.
 * Returns true when the store was (re)loaded.
 */
export function syncSelectionToStore(
  selectedFiles: readonly File[],
  existing: readonly { name: string; size: number }[],
  clear: () => void,
  addAll: (files: File[]) => void,
): boolean {
  if (selectedFiles.length === 0) return false
  const selection = dedupeFiles(selectedFiles)
  if (selectionMatchesExisting(selection, existing)) return false
  if (existing.length > 0) clear()
  addAll(selection)
  return true
}

/**
 * Clear every seeded workspace store. Called when the tool changes
 * (before any new selection), so a previous tool session's files can
 * never leak into another tool. Workspaces must NOT reset their
 * store on unmount: React StrictMode's simulated unmount would wipe
 * the just-seeded selection and the parent seeding effect does not
 * re-run (its deps are unchanged), leaving an empty workspace that
 * asks for the same file again — the Phase 53.1 root cause.
 */
export function clearSeededStores(): void {
  usePdfToImageStore.getState().actions.clearFiles()
  usePdfToWordStore.getState().actions.clearFiles()
  usePdfToPptStore.getState().actions.clearFiles()
  usePdfToExcelStore.getState().actions.clearFiles()
  usePdfAToPdfStore.getState().actions.clearFiles()
  useSplitPdfStore.getState().actions.clearFiles()
  useRemovePagesStore.getState().actions.clearDocuments()
  useExtractPagesStore.getState().actions.clearDocuments()
  useOrganizePdfStore.getState().actions.clearDocuments()
  useUnlockPdfStore.getState().actions.clearFiles()
  useProtectPdfStore.getState().actions.clearFiles()
  useAiSummarizerStore.getState().actions.clearFiles()
  useTranslatePdfStore.getState().actions.clearFiles()
}
