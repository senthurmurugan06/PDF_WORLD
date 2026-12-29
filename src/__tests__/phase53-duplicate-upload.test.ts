// Phase 53 regression tests: duplicate file upload / stale-file sync.
// Covers the upload-screen -> workspace handoff logic in
// src/lib/toolFileSeeding.ts with real zustand stores whose
// add/clear actions are stubbed to record calls (no PDF parsing).

import { describe, it, expect, beforeEach, vi } from "vitest"

// Stores transitively import pdfjs, which needs browser globals
// jsdom lacks; these tests never parse PDFs.
vi.mock("pdfjs-dist", () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }))
vi.mock("@/lib/pdfjs", () => ({ pdfjsLib: { GlobalWorkerOptions: {}, getDocument: vi.fn() } }))
vi.mock("@/lib/documentParser", () => ({}))
vi.mock("@/lib/pdfAIEngine", () => ({ createPdfAIEngine: () => ({}) }))
import {
  dedupeFiles,
  selectionMatchesExisting,
  seedWorkspaceStore,
  syncSelectionToStore,
} from "@/lib/toolFileSeeding"
import { useSplitPdfStore } from "@/store/splitPdfStore"
import { useRemovePagesStore } from "@/store/removePagesStore"
import { useWordToPdfStore } from "@/store/wordToPdfStore"
import { useComparePdfStore } from "@/store/comparePdfStore"

function pdf(name: string, size = 1000): File {
  return new File([new Uint8Array(size)], name, { type: "application/pdf" })
}

interface StubbedStore {
  added: string[]
  clears: number
}

function stubSplitStore(existing: { name: string; size: number }[]): StubbedStore {
  const record: StubbedStore = { added: [], clears: 0 }
  const state = useSplitPdfStore.getState()
  useSplitPdfStore.setState({
    files: existing.map((f, i) => ({ id: `f${i}`, name: f.name, size: f.size })) as never,
    actions: {
      ...state.actions,
      clearFiles: () => {
        record.clears++
        useSplitPdfStore.setState({ files: [] })
      },
      addFile: async (file: File) => {
        record.added.push(file.name)
        useSplitPdfStore.setState((s) => ({
          files: [...s.files, { id: file.name, name: file.name, size: file.size } as never],
        }))
      },
    },
  })
  return record
}

function stubRemovePagesStore(existing: { name: string; size: number }[]): StubbedStore {
  const record: StubbedStore = { added: [], clears: 0 }
  const state = useRemovePagesStore.getState()
  useRemovePagesStore.setState({
    documents: existing.map((f, i) => ({ id: `d${i}`, name: f.name, size: f.size })) as never,
    actions: {
      ...state.actions,
      clearDocuments: () => {
        record.clears++
        useRemovePagesStore.setState({ documents: [] })
      },
      addDocument: async (file: File) => {
        record.added.push(file.name)
        useRemovePagesStore.setState((s) => ({
          documents: [...s.documents, { id: file.name, name: file.name, size: file.size } as never],
        }))
      },
    },
  })
  return record
}

describe("dedupeFiles / selectionMatchesExisting", () => {
  it("removes accidental duplicates within one selection", () => {
    const files = [pdf("a.pdf"), pdf("a.pdf"), pdf("b.pdf"), pdf("a.pdf", 2000)]
    expect(dedupeFiles(files).map((f) => `${f.name}:${f.size}`)).toEqual([
      "a.pdf:1000",
      "b.pdf:1000",
      "a.pdf:2000",
    ])
  })

  it("matches same selection in any order, rejects different selection", () => {
    const selected = [pdf("a.pdf"), pdf("b.pdf")]
    expect(selectionMatchesExisting(selected, [pdf("b.pdf"), pdf("a.pdf")])).toBe(true)
    expect(selectionMatchesExisting(selected, [pdf("a.pdf")])).toBe(false)
    expect(selectionMatchesExisting(selected, [pdf("a.pdf"), pdf("c.pdf")])).toBe(false)
    expect(selectionMatchesExisting([], [])).toBe(true)
  })
})

describe("seedWorkspaceStore (upload screen -> workspace, asked once)", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("seeds an empty workspace with the selected file exactly once", async () => {
    const record = stubSplitStore([])
    await seedWorkspaceStore("split-pdf", [pdf("a.pdf")])
    expect(record.added).toEqual(["a.pdf"])
    expect(record.clears).toBe(0)
    expect(useSplitPdfStore.getState().files.map((f) => f.name)).toEqual(["a.pdf"])
  })

  it("is a no-op when the workspace already holds this selection (remount/effect re-run)", async () => {
    const record = stubSplitStore([{ name: "a.pdf", size: 1000 }])
    await seedWorkspaceStore("split-pdf", [pdf("a.pdf")])
    await seedWorkspaceStore("split-pdf", [pdf("a.pdf")])
    expect(record.added).toEqual([])
    expect(record.clears).toBe(0)
  })

  it("replaces stale files from a previous session instead of showing them", async () => {
    const record = stubSplitStore([{ name: "old.pdf", size: 500 }])
    await seedWorkspaceStore("split-pdf", [pdf("new.pdf")])
    expect(record.clears).toBe(1)
    expect(record.added).toEqual(["new.pdf"])
    expect(useSplitPdfStore.getState().files.map((f) => f.name)).toEqual(["new.pdf"])
  })

  it("seeds multiple files (merge-style selection) without duplicates", async () => {
    const record = stubSplitStore([])
    await seedWorkspaceStore("split-pdf", [pdf("a.pdf"), pdf("b.pdf"), pdf("a.pdf")])
    expect(record.added).toEqual(["a.pdf", "b.pdf"])
  })

  it("does not leak files between tools", async () => {
    stubSplitStore([])
    const removeRecord = stubRemovePagesStore([])
    await seedWorkspaceStore("split-pdf", [pdf("split-only.pdf")])
    await seedWorkspaceStore("remove-pages", [pdf("remove-only.pdf")])
    expect(useSplitPdfStore.getState().files.map((f) => f.name)).toEqual(["split-only.pdf"])
    expect(useRemovePagesStore.getState().documents.map((d) => d.name)).toEqual(["remove-only.pdf"])
    expect(removeRecord.added).toEqual(["remove-only.pdf"])
  })

  it("ignores unknown tools and empty selections", async () => {
    const record = stubSplitStore([])
    await seedWorkspaceStore("merge-pdf", [pdf("a.pdf")])
    await seedWorkspaceStore("split-pdf", [])
    await seedWorkspaceStore(undefined, [pdf("a.pdf")])
    expect(record.added).toEqual([])
  })
})

describe("syncSelectionToStore (files-prop workspaces)", () => {
  it("loads once, then no-ops for the same selection", () => {
    const added: string[] = []
    let existing: { name: string; size: number }[] = []
    const clear = () => {
      existing = []
    }
    const addAll = (files: File[]) => {
      added.push(...files.map((f) => f.name))
      existing = files.map((f) => ({ name: f.name, size: f.size }))
    }
    expect(syncSelectionToStore([pdf("a.pdf")], existing, clear, addAll)).toBe(true)
    expect(syncSelectionToStore([pdf("a.pdf")], existing, clear, addAll)).toBe(false)
    expect(added).toEqual(["a.pdf"])
  })

  it("replaces a previous session's files on cancel/revisit with a new file", () => {
    let existing = [{ name: "old.pdf", size: 500 }]
    const clear = vi.fn(() => {
      existing = []
    })
    const addAll = (files: File[]) => {
      existing = files.map((f) => ({ name: f.name, size: f.size }))
    }
    expect(syncSelectionToStore([pdf("new.pdf")], existing, clear, addAll)).toBe(true)
    expect(clear).toHaveBeenCalledTimes(1)
    expect(existing).toEqual([{ name: "new.pdf", size: 1000 }])
  })
})

describe("double-submit guards", () => {
  it("word-to-pdf startConversion is a no-op while already converting", async () => {
    useWordToPdfStore.setState({
      files: [{ id: "1", name: "a.docx", size: 10 } as never],
      isConverting: true,
      currentMessage: "already running",
    })
    await useWordToPdfStore.getState().actions.startConversion()
    expect(useWordToPdfStore.getState().currentMessage).toBe("already running")
  })

  it("compare runComparison is a no-op while already processing", async () => {
    const before = useComparePdfStore.getState().jobs.length
    useComparePdfStore.setState({ isProcessing: true })
    await useComparePdfStore.getState().actions.runComparison()
    expect(useComparePdfStore.getState().jobs.length).toBe(before)
    useComparePdfStore.setState({ isProcessing: false })
  })
})
