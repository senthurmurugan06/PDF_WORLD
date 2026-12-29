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

// Stores are imported dynamically, one per tool: statically importing
// all twelve dragged every workspace engine into every tool page.
const SEEDED_TOOL_IDS = new Set<string>()

async function seedTargetFor(toolId: string | undefined): Promise<SeedTarget | null> {
  switch (toolId) {
    case "pdf-to-jpg": {
      const { usePdfToImageStore } = await import("@/store/pdfToImageStore")
      const s = usePdfToImageStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-word": {
      const { usePdfToWordStore } = await import("@/store/pdfToWordStore")
      const s = usePdfToWordStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-powerpoint": {
      const { usePdfToPptStore } = await import("@/store/pdfToPptStore")
      const s = usePdfToPptStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-excel": {
      const { usePdfToExcelStore } = await import("@/store/pdfToExcelStore")
      const s = usePdfToExcelStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "pdf-to-pdfa": {
      const { usePdfAToPdfStore } = await import("@/store/pdfAToPdfStore")
      const s = usePdfAToPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "split-pdf": {
      const { useSplitPdfStore } = await import("@/store/splitPdfStore")
      const s = useSplitPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "remove-pages": {
      const { useRemovePagesStore } = await import("@/store/removePagesStore")
      const s = useRemovePagesStore.getState()
      return { existing: s.documents, clear: s.actions.clearDocuments, add: (f) => s.actions.addDocument(f) }
    }
    case "extract-pages": {
      const { useExtractPagesStore } = await import("@/store/extractPagesStore")
      const s = useExtractPagesStore.getState()
      return { existing: s.documents, clear: s.actions.clearDocuments, add: (f) => s.actions.addDocument(f) }
    }
    case "organize-pdf": {
      const { useOrganizePdfStore } = await import("@/store/organizePdfStore")
      const s = useOrganizePdfStore.getState()
      return { existing: s.documents, clear: s.actions.clearDocuments, add: (f) => s.actions.addDocument(f) }
    }
    case "unlock-pdf": {
      const { useUnlockPdfStore } = await import("@/store/unlockPdfStore")
      const s = useUnlockPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "protect-pdf": {
      const { useProtectPdfStore } = await import("@/store/protectPdfStore")
      const s = useProtectPdfStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "ai-summarizer": {
      const { useAiSummarizerStore } = await import("@/store/aiSummarizerStore")
      const s = useAiSummarizerStore.getState()
      return { existing: s.files, clear: s.actions.clearFiles, add: (f) => s.actions.addFile(f) }
    }
    case "translate-pdf": {
      const { useTranslatePdfStore } = await import("@/store/translatePdfStore")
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
  const target = await seedTargetFor(toolId)
  if (target && toolId) SEEDED_TOOL_IDS.add(toolId)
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
export async function clearSeededStores(): Promise<void> {
  // Only stores seeded this session can hold a previous selection;
  // clearing just those avoids loading all twelve store chunks on
  // every tool-page mount.
  const seeded = [...SEEDED_TOOL_IDS]
  SEEDED_TOOL_IDS.clear()
  await Promise.all(seeded.map(async (toolId) => {
    const target = await seedTargetFor(toolId)
    target?.clear()
  }))
}
