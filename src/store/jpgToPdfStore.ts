// ============================================================
// JPG to PDF - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  ImageItem,
  ConversionSettings,
  ImageEditorSettings,
  SortOrder,
  ZoomMode,
  UploadProgress,
  HistoryEntry,
  MarginSettings,
  BackgroundSettings,
  QualitySettings,
  PageSizeKey,
  Orientation,
  ImageFit,
} from "@/types/jpgToPdf"
import { DEFAULT_CONVERSION_SETTINGS, DEFAULT_EDITOR_SETTINGS } from "@/types/jpgToPdf"

// --- Store State ---
interface JPGToPdfState {
  // Images
  readonly images: readonly ImageItem[]
  readonly selectedImageIds: readonly string[]
  readonly hoveredImageId: string | null
  readonly focusedIndex: number

  // Settings
  readonly settings: ConversionSettings

  // UI State
  readonly isLoading: boolean
  readonly isGenerating: boolean
  readonly isPreviewOpen: boolean
  readonly error: string | null
  readonly uploadProgress: readonly UploadProgress[]

  // Sidebar state
  readonly leftSidebarOpen: boolean
  readonly rightSidebarOpen: boolean
  readonly rightPanelTab: "pages" | "settings" | "image"

  // Zoom & Preview
  readonly zoom: number
  readonly zoomMode: ZoomMode
  readonly previewIndex: number

  // History (undo/redo)
  readonly history: readonly HistoryEntry[]
  readonly historyIndex: number
  readonly canUndo: boolean
  readonly canRedo: boolean

  // Sort
  readonly sortOrder: SortOrder

  // Generation result
  readonly generatedPdfBlob: Blob | null
  readonly generatedPdfUrl: string | null

  // --- Actions ---
  readonly actions: {
    // Image management
    addImages: (images: readonly ImageItem[]) => void
    removeImages: (ids: readonly string[]) => void
    clearImages: () => void
    moveImage: (fromIndex: number, toIndex: number) => void
    duplicateImage: (id: string) => void
    renameImage: (id: string, name: string) => void

    // Image editing
    rotateImage: (id: string, degrees: number) => void
    flipImage: (id: string, direction: "horizontal" | "vertical") => void
    updateImageEditorSettings: (id: string, settings: Partial<ImageEditorSettings>) => void
    resetImageEditorSettings: (id: string) => void

    // Selection
    selectImage: (id: string) => void
    selectImages: (ids: readonly string[]) => void
    toggleImageSelection: (id: string) => void
    selectAll: () => void
    deselectAll: () => void
    setHoveredImage: (id: string | null) => void
    setFocusedIndex: (index: number) => void

    // Bulk operations
    bulkDelete: () => void
    bulkRotate: (degrees: number) => void
    bulkFlip: (direction: "horizontal" | "vertical") => void

    // Settings
    updateSettings: (settings: Partial<ConversionSettings>) => void
    setPageSize: (size: PageSizeKey) => void
    setOrientation: (orientation: Orientation) => void
    setImageFit: (fit: ImageFit) => void
    setMargins: (margins: MarginSettings) => void
    setQuality: (quality: QualitySettings) => void
    setBackground: (background: BackgroundSettings) => void

    // Sort
    setSortOrder: (order: SortOrder) => void

    // UI
    setLoading: (loading: boolean) => void
    setGenerating: (generating: boolean) => void
    setPreviewOpen: (open: boolean) => void
    setError: (error: string | null) => void
    setUploadProgress: (progress: readonly UploadProgress[]) => void
    setLeftSidebarOpen: (open: boolean) => void
    setRightSidebarOpen: (open: boolean) => void
    setRightPanelTab: (tab: "pages" | "settings" | "image") => void

    // Zoom
    setZoom: (zoom: number) => void
    setZoomMode: (mode: ZoomMode) => void
    zoomIn: () => void
    zoomOut: () => void
    zoomToFit: () => void
    setPreviewIndex: (index: number) => void

    // History
    pushHistory: () => void
    undo: () => void
    redo: () => void

    // Generation result
    setGeneratedPdf: (blob: Blob | null) => void
    clearGeneratedPdf: () => void

    // Reset
    reset: () => void
  }
}

const MAX_HISTORY = 50

const initialState = {
  images: [] as readonly ImageItem[],
  selectedImageIds: [] as readonly string[],
  hoveredImageId: null,
  focusedIndex: 0,
  settings: { ...DEFAULT_CONVERSION_SETTINGS },
  isLoading: false,
  isGenerating: false,
  isPreviewOpen: false,
  error: null,
  uploadProgress: [] as readonly UploadProgress[],
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  rightPanelTab: "settings" as const,
  zoom: 1,
  zoomMode: "fitWidth" as ZoomMode,
  previewIndex: 0,
  history: [] as readonly HistoryEntry[],
  historyIndex: -1,
  canUndo: false,
  canRedo: false,
  sortOrder: "uploadOrder" as SortOrder,
  generatedPdfBlob: null,
  generatedPdfUrl: null,
}

export const useJPGToPdfStore = create<JPGToPdfState>((set, get) => ({
  ...initialState,

  actions: {
    // --- Image Management ---
    addImages: (newImages) => {
      set((state) => ({
        images: [...state.images, ...newImages],
        focusedIndex: state.images.length === 0 ? 0 : state.focusedIndex,
      }))
      get().actions.pushHistory()
    },

    removeImages: (ids) => {
      set((state) => {
        const idSet = new Set(ids)
        const newImages = state.images.filter((img) => !idSet.has(img.id))
        const newSelected = state.selectedImageIds.filter((id) => !idSet.has(id))
        return {
          images: newImages,
          selectedImageIds: newSelected,
          focusedIndex: Math.min(state.focusedIndex, Math.max(0, newImages.length - 1)),
        }
      })
      get().actions.pushHistory()
    },

    clearImages: () => {
      set({
        images: [],
        selectedImageIds: [],
        focusedIndex: 0,
        previewIndex: 0,
      })
      get().actions.pushHistory()
    },

    moveImage: (fromIndex, toIndex) => {
      set((state) => {
        const arr = [...state.images]
        const [moved] = arr.splice(fromIndex, 1)
        arr.splice(toIndex, 0, moved)
        return { images: arr }
      })
      get().actions.pushHistory()
    },

    duplicateImage: (id) => {
      set((state) => {
        const original = state.images.find((img) => img.id === id)
        if (!original) return state
        const duplicate: ImageItem = {
          ...original,
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: `${original.name.replace(/\.[^.]+$/, "")}_copy.${original.name.split(".").pop()}`,
          uploadedAt: Date.now(),
        }
        const index = state.images.indexOf(original)
        const newImages = [...state.images]
        newImages.splice(index + 1, 0, duplicate)
        return { images: newImages }
      })
      get().actions.pushHistory()
    },

    renameImage: (id, name) => {
      set((state) => ({
        images: state.images.map((img) => (img.id === id ? { ...img, name } : img)),
      }))
    },

    // --- Image Editing ---
    rotateImage: (id, degrees) => {
      set((state) => ({
        images: state.images.map((img) =>
          img.id === id ? { ...img, rotation: (img.rotation + degrees + 360) % 360 } : img
        ),
      }))
      get().actions.pushHistory()
    },

    flipImage: (id, direction) => {
      set((state) => ({
        images: state.images.map((img) =>
          img.id === id
            ? {
                ...img,
                flipH: direction === "horizontal" ? !img.flipH : img.flipH,
                flipV: direction === "vertical" ? !img.flipV : img.flipV,
              }
            : img
        ),
      }))
      get().actions.pushHistory()
    },

    updateImageEditorSettings: (id, settings) => {
      set((state) => ({
        images: state.images.map((img) =>
          img.id === id
            ? { ...img, editorSettings: { ...img.editorSettings, ...settings } }
            : img
        ),
      }))
    },

    resetImageEditorSettings: (id) => {
      set((state) => ({
        images: state.images.map((img) =>
          img.id === id ? { ...img, editorSettings: { ...DEFAULT_EDITOR_SETTINGS } } : img
        ),
      }))
      get().actions.pushHistory()
    },

    // --- Selection ---
    selectImage: (id) => {
      set({ selectedImageIds: [id] })
    },

    selectImages: (ids) => {
      set({ selectedImageIds: [...ids] })
    },

    toggleImageSelection: (id) => {
      set((state) => {
        const isSelected = state.selectedImageIds.includes(id)
        return {
          selectedImageIds: isSelected
            ? state.selectedImageIds.filter((i) => i !== id)
            : [...state.selectedImageIds, id],
        }
      })
    },

    selectAll: () => {
      set((state) => ({
        selectedImageIds: state.images.map((img) => img.id),
      }))
    },

    deselectAll: () => {
      set({ selectedImageIds: [] })
    },

    setHoveredImage: (id) => set({ hoveredImageId: id }),
    setFocusedIndex: (index) => set({ focusedIndex: index }),

    // --- Bulk Operations ---
    bulkDelete: () => {
      const { selectedImageIds } = get()
      if (selectedImageIds.length === 0) return
      get().actions.removeImages(selectedImageIds)
    },

    bulkRotate: (degrees) => {
      const { selectedImageIds } = get()
      if (selectedImageIds.length === 0) return
      const idSet = new Set(selectedImageIds)
      set((state) => ({
        images: state.images.map((img) =>
          idSet.has(img.id)
            ? { ...img, rotation: (img.rotation + degrees + 360) % 360 }
            : img
        ),
      }))
      get().actions.pushHistory()
    },

    bulkFlip: (direction) => {
      const { selectedImageIds } = get()
      if (selectedImageIds.length === 0) return
      const idSet = new Set(selectedImageIds)
      set((state) => ({
        images: state.images.map((img) =>
          idSet.has(img.id)
            ? {
                ...img,
                flipH: direction === "horizontal" ? !img.flipH : img.flipH,
                flipV: direction === "vertical" ? !img.flipV : img.flipV,
              }
            : img
        ),
      }))
      get().actions.pushHistory()
    },

    // --- Settings ---
    updateSettings: (partial) => {
      set((state) => ({
        settings: { ...state.settings, ...partial },
      }))
    },

    setPageSize: (size) => {
      set((state) => ({
        settings: { ...state.settings, pageSize: size },
      }))
    },

    setOrientation: (orientation) => {
      set((state) => ({
        settings: { ...state.settings, orientation },
      }))
    },

    setImageFit: (fit) => {
      set((state) => ({
        settings: { ...state.settings, imageFit: fit },
      }))
    },

    setMargins: (margins) => {
      set((state) => ({
        settings: { ...state.settings, margins },
      }))
    },

    setQuality: (quality) => {
      set((state) => ({
        settings: { ...state.settings, quality },
      }))
    },

    setBackground: (background) => {
      set((state) => ({
        settings: { ...state.settings, background },
      }))
    },

    // --- Sort ---
    setSortOrder: (order) => {
      set((state) => {
        const sorted = [...state.images]
        switch (order) {
          case "fileName":
            sorted.sort((a, b) => a.name.localeCompare(b.name))
            break
          case "fileSize":
            sorted.sort((a, b) => a.size - b.size)
            break
          case "reverse":
            sorted.reverse()
            break
          default:
            sorted.sort((a, b) => a.uploadedAt - b.uploadedAt)
        }
        return { images: sorted, sortOrder: order }
      })
    },

    // --- UI ---
    setLoading: (loading) => set({ isLoading: loading }),
    setGenerating: (generating) => set({ isGenerating: generating }),
    setPreviewOpen: (open) => set({ isPreviewOpen: open }),
    setError: (error) => set({ error }),
    setUploadProgress: (progress) => set({ uploadProgress: progress }),
    setLeftSidebarOpen: (open) => set({ leftSidebarOpen: open }),
    setRightSidebarOpen: (open) => set({ rightSidebarOpen: open }),
    setRightPanelTab: (tab) => set({ rightPanelTab: tab }),

    // --- Zoom ---
    setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(5, zoom)) }),
    setZoomMode: (mode) => set({ zoomMode: mode }),
    zoomIn: () => set((state) => ({ zoom: Math.min(5, state.zoom + 0.1) })),
    zoomOut: () => set((state) => ({ zoom: Math.max(0.1, state.zoom - 0.1) })),
    zoomToFit: () => set({ zoom: 1, zoomMode: "fitWidth" }),
    setPreviewIndex: (index) => set({ previewIndex: index }),

    // --- History ---
    pushHistory: () => {
      set((state) => {
        const entry: HistoryEntry = { images: [...state.images], timestamp: Date.now() }
        const newHistory = state.history.slice(0, state.historyIndex + 1)
        newHistory.push(entry)
        if (newHistory.length > MAX_HISTORY) newHistory.shift()
        return {
          history: newHistory,
          historyIndex: newHistory.length - 1,
          canUndo: true,
          canRedo: false,
        }
      })
    },

    undo: () => {
      set((state) => {
        if (state.historyIndex <= 0) return state
        const newIndex = state.historyIndex - 1
        const entry = state.history[newIndex]
        return {
          images: [...entry.images],
          historyIndex: newIndex,
          canUndo: newIndex > 0,
          canRedo: true,
          selectedImageIds: [],
        }
      })
    },

    redo: () => {
      set((state) => {
        if (state.historyIndex >= state.history.length - 1) return state
        const newIndex = state.historyIndex + 1
        const entry = state.history[newIndex]
        return {
          images: [...entry.images],
          historyIndex: newIndex,
          canUndo: true,
          canRedo: newIndex < state.history.length - 1,
          selectedImageIds: [],
        }
      })
    },

    // --- Generation Result ---
    setGeneratedPdf: (blob) => {
      const prev = get().generatedPdfUrl
      if (prev) URL.revokeObjectURL(prev)
      set({
        generatedPdfBlob: blob,
        generatedPdfUrl: blob ? URL.createObjectURL(blob) : null,
      })
    },

    clearGeneratedPdf: () => {
      const prev = get().generatedPdfUrl
      if (prev) URL.revokeObjectURL(prev)
      set({ generatedPdfBlob: null, generatedPdfUrl: null })
    },

    // --- Reset ---
    reset: () => {
      const prev = get().generatedPdfUrl
      if (prev) URL.revokeObjectURL(prev)
      set({ ...initialState })
    },
  },
}))
