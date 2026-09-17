// ============================================================
// PDF Forms - Zustand Store
// ============================================================

import { create } from "zustand"
import type {
  FormField,
  EditorMode,
  ViewMode,
  ThemeMode,
  FieldAppearance,
  FieldPosition,
  ValidationRule,
  FieldOption,
  GridSettings,
  FieldClipboardData,
  ExportOptions,
  ExportMode,
  PageDimensions,
} from "@/types/pdfForms"
import type { ValidationError } from "@/lib/validation"
import { DEFAULT_GRID_SETTINGS } from "@/types/pdfForms"

// --- Store State ---
interface PDFFormsState {
  // Document
  readonly file: File | null
  readonly fileName: string
  readonly pdfDoc: any | null // pdfjsLib.PDFDocumentProxy
  readonly numPages: number
  readonly currentPage: number
  readonly pageDimensions: Record<number, PageDimensions>

  // Fields
  readonly fields: readonly FormField[]
  readonly selectedFieldId: string | null
  readonly hoveredFieldId: string | null

  // Modes
  readonly editorMode: EditorMode
  readonly viewMode: ViewMode
  readonly themeMode: ThemeMode

  // UI State
  readonly isLoading: boolean
  readonly isSaving: boolean
  readonly isExporting: boolean
  readonly error: string | null
  readonly sidebarOpen: boolean
  readonly propertiesPanelOpen: boolean
  readonly fieldTreeOpen: boolean
  readonly searchQuery: string
  readonly searchResults: readonly string[]

  // History
  readonly historyStack: readonly (readonly FormField[])[]
  readonly historyIndex: number
  readonly canUndo: boolean
  readonly canRedo: boolean

  // Clipboard
  readonly clipboard: FieldClipboardData | null

  // Grid
  readonly grid: GridSettings

  // Zoom
  readonly zoom: number

  // Validation
  readonly validationErrors: readonly ValidationError[]
  readonly showValidationErrors: boolean

  // Export
  readonly exportOptions: ExportOptions

  // Pending field creation
  readonly pendingFieldType: string | null

  // --- Actions ---
  readonly actions: {
    // Document
    readonly setFile: (file: File | null) => void
    readonly setPdfDoc: (doc: any) => void
    readonly setNumPages: (n: number) => void
    readonly setCurrentPage: (page: number) => void
    readonly setPageDimensions: (page: number, dims: PageDimensions) => void

    // Fields
    readonly addField: (field: FormField) => void
    readonly addFields: (fields: readonly FormField[]) => void
    readonly updateField: (fieldId: string, updates: Partial<FormField>) => void
    readonly updateFieldValue: (fieldId: string, value: string) => void
    readonly updateFieldPosition: (fieldId: string, position: Partial<FieldPosition>) => void
    readonly updateFieldAppearance: (fieldId: string, appearance: Partial<FieldAppearance>) => void
    readonly updateFieldValidation: (fieldId: string, validation: readonly ValidationRule[]) => void
    readonly updateFieldOptions: (fieldId: string, options: readonly FieldOption[]) => void
    readonly removeField: (fieldId: string) => void
    readonly removeFields: (fieldIds: readonly string[]) => void
    readonly duplicateField: (fieldId: string) => void
    readonly moveField: (fieldId: string, dx: number, dy: number) => void
    readonly resizeField: (fieldId: string, position: Partial<FieldPosition>) => void
    readonly alignFields: (fieldIds: readonly string[], direction: string) => void
    readonly distributeFields: (fieldIds: readonly string[], direction: string) => void
    readonly bringForward: (fieldId: string) => void
    readonly sendBackward: (fieldId: string) => void
    readonly lockField: (fieldId: string) => void
    readonly unlockField: (fieldId: string) => void
    readonly hideField: (fieldId: string) => void
    readonly showField: (fieldId: string) => void
    readonly renameField: (fieldId: string, name: string) => void
    readonly setFieldValue: (fieldId: string, value: string) => void

    // Selection
    readonly selectField: (fieldId: string | null) => void
    readonly hoverField: (fieldId: string | null) => void
    readonly selectAllFields: () => void
    readonly deselectAll: () => void

    // Modes
    readonly setEditorMode: (mode: EditorMode) => void
    readonly setViewMode: (mode: ViewMode) => void
    readonly setThemeMode: (mode: ThemeMode) => void

    // UI
    readonly setLoading: (loading: boolean) => void
    readonly setSaving: (saving: boolean) => void
    readonly setExporting: (exporting: boolean) => void
    readonly setError: (error: string | null) => void
    readonly toggleSidebar: () => void
    readonly togglePropertiesPanel: () => void
    readonly toggleFieldTree: () => void
    readonly setSearchQuery: (query: string) => void
    readonly setSearchResults: (results: readonly string[]) => void

    // History
    readonly pushHistory: () => void
    readonly undo: () => void
    readonly redo: () => void

    // Clipboard
    readonly copyFields: (fieldIds: readonly string[]) => void
    readonly cutFields: (fieldIds: readonly string[]) => void
    readonly pasteFields: () => void

    // Grid
    readonly setGrid: (grid: Partial<GridSettings>) => void

    // Zoom
    readonly setZoom: (zoom: number) => void
    readonly zoomIn: () => void
    readonly zoomOut: () => void
    readonly zoomToFit: () => void

    // Validation
    readonly setValidationErrors: (errors: readonly ValidationError[]) => void
    readonly setShowValidationErrors: (show: boolean) => void
    readonly validateAllFields: () => void

    // Export
    readonly setExportOptions: (options: Partial<ExportOptions>) => void
    readonly setExportMode: (mode: ExportMode) => void

    // Pending
    readonly setPendingFieldType: (type: string | null) => void

    // Bulk
    readonly setFields: (fields: readonly FormField[]) => void
    readonly clearAllFields: () => void
    readonly loadFields: (fields: readonly FormField[]) => void
  }
}

// --- Store Creation ---
export const usePDFFormsStore = create<PDFFormsState>((set, get) => ({
  // Document
  file: null,
  fileName: "",
  pdfDoc: null,
  numPages: 1,
  currentPage: 1,
  pageDimensions: {},

  // Fields
  fields: [],
  selectedFieldId: null,
  hoveredFieldId: null,

  // Modes
  editorMode: "fill",
  viewMode: "edit",
  themeMode: "light",

  // UI
  isLoading: false,
  isSaving: false,
  isExporting: false,
  error: null,
  sidebarOpen: true,
  propertiesPanelOpen: true,
  fieldTreeOpen: true,
  searchQuery: "",
  searchResults: [],

  // History
  historyStack: [[]],
  historyIndex: 0,
  canUndo: false,
  canRedo: false,

  // Clipboard
  clipboard: null,

  // Grid
  grid: DEFAULT_GRID_SETTINGS,

  // Zoom
  zoom: 1,

  // Validation
  validationErrors: [],
  showValidationErrors: false,

  // Export
  exportOptions: {
    mode: "interactive",
    preserveFonts: true,
    preserveImages: true,
    preserveMetadata: true,
    preserveBookmarks: true,
    quality: 1.0,
  },

  // Pending
  pendingFieldType: null,

  // --- Actions ---
  actions: {
    // Document
    setFile: (file) => set({ file, fileName: file?.name || "" }),
    setPdfDoc: (doc) => set({ pdfDoc: doc }),
    setNumPages: (n) => set({ numPages: n }),
    setCurrentPage: (page) => set({ currentPage: page }),
    setPageDimensions: (page, dims) =>
      set((state) => ({
        pageDimensions: { ...state.pageDimensions, [page]: dims },
      })),

    // Fields
    addField: (field) => {
      const state = get()
      set({ fields: [...state.fields, field] })
      get().actions.pushHistory()
    },

    addFields: (fields) => {
      const state = get()
      set({ fields: [...state.fields, ...fields] })
      get().actions.pushHistory()
    },

    updateField: (fieldId, updates) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, ...updates, updatedAt: Date.now() } : f
        ),
      }))
      get().actions.pushHistory()
    },

    updateFieldValue: (fieldId, value) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, value, updatedAt: Date.now() } : f
        ),
      }))
    },

    updateFieldPosition: (fieldId, position) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId
            ? { ...f, position: { ...f.position, ...position }, updatedAt: Date.now() }
            : f
        ),
      }))
      get().actions.pushHistory()
    },

    updateFieldAppearance: (fieldId, appearance) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId
            ? {
                ...f,
                appearance: { ...f.appearance, ...appearance },
                updatedAt: Date.now(),
              }
            : f
        ),
      }))
      get().actions.pushHistory()
    },

    updateFieldValidation: (fieldId, validation) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, validation, updatedAt: Date.now() } : f
        ),
      }))
      get().actions.pushHistory()
    },

    updateFieldOptions: (fieldId, options) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, options, updatedAt: Date.now() } : f
        ),
      }))
      get().actions.pushHistory()
    },

    removeField: (fieldId) => {
      set((state) => ({
        fields: state.fields.filter((f) => f.id !== fieldId),
        selectedFieldId:
          state.selectedFieldId === fieldId ? null : state.selectedFieldId,
      }))
      get().actions.pushHistory()
    },

    removeFields: (fieldIds) => {
      const idSet = new Set(fieldIds)
      set((state) => ({
        fields: state.fields.filter((f) => !idSet.has(f.id)),
        selectedFieldId:
          state.selectedFieldId && idSet.has(state.selectedFieldId)
            ? null
            : state.selectedFieldId,
      }))
      get().actions.pushHistory()
    },

    duplicateField: (fieldId) => {
      const state = get()
      const field = state.fields.find((f) => f.id === fieldId)
      if (!field) return

      const newField: FormField = {
        ...field,
        id: `field-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: `${field.name}_copy`,
        position: {
          ...field.position,
          x: field.position.x + 20,
          y: field.position.y + 20,
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      set({
        fields: [...state.fields, newField],
        selectedFieldId: newField.id,
      })
      get().actions.pushHistory()
    },

    moveField: (fieldId, dx, dy) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId
            ? {
                ...f,
                position: {
                  ...f.position,
                  x: f.position.x + dx,
                  y: f.position.y + dy,
                },
                updatedAt: Date.now(),
              }
            : f
        ),
      }))
    },

    resizeField: (fieldId, position) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId
            ? { ...f, position: { ...f.position, ...position }, updatedAt: Date.now() }
            : f
        ),
      }))
      get().actions.pushHistory()
    },

    alignFields: (_fieldIds, _direction) => {
      // Will be implemented with coordinate utils
    },

    distributeFields: (_fieldIds, _direction) => {
      // Will be implemented with coordinate utils
    },

    bringForward: (fieldId) => {
      set((state) => {
        const idx = state.fields.findIndex((f) => f.id === fieldId)
        if (idx < 0 || idx >= state.fields.length - 1) return state
        const newFields = [...state.fields]
        ;[newFields[idx], newFields[idx + 1]] = [newFields[idx + 1], newFields[idx]]
        return { fields: newFields }
      })
      get().actions.pushHistory()
    },

    sendBackward: (fieldId) => {
      set((state) => {
        const idx = state.fields.findIndex((f) => f.id === fieldId)
        if (idx <= 0) return state
        const newFields = [...state.fields]
        ;[newFields[idx], newFields[idx - 1]] = [newFields[idx - 1], newFields[idx]]
        return { fields: newFields }
      })
      get().actions.pushHistory()
    },

    lockField: (fieldId) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, disabled: true, updatedAt: Date.now() } : f
        ),
      }))
    },

    unlockField: (fieldId) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, disabled: false, updatedAt: Date.now() } : f
        ),
      }))
    },

    hideField: (fieldId) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, hidden: true, updatedAt: Date.now() } : f
        ),
      }))
    },

    showField: (fieldId) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, hidden: false, updatedAt: Date.now() } : f
        ),
      }))
    },

    renameField: (fieldId, name) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, name, updatedAt: Date.now() } : f
        ),
      }))
    },

    setFieldValue: (fieldId, value) => {
      set((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, value, updatedAt: Date.now() } : f
        ),
      }))
    },

    // Selection
    selectField: (fieldId) => set({ selectedFieldId: fieldId }),
    hoverField: (fieldId) => set({ hoveredFieldId: fieldId }),
    selectAllFields: () => {
      // Select is handled differently - just set to null for "all"
      set({ selectedFieldId: null })
    },
    deselectAll: () => set({ selectedFieldId: null }),

    // Modes
    setEditorMode: (mode) => set({ editorMode: mode }),
    setViewMode: (mode) => set({ viewMode: mode }),
    setThemeMode: (mode) => set({ themeMode: mode }),

    // UI
    setLoading: (loading) => set({ isLoading: loading }),
    setSaving: (saving) => set({ isSaving: saving }),
    setExporting: (exporting) => set({ isExporting: exporting }),
    setError: (error) => set({ error }),
    toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    togglePropertiesPanel: () =>
      set((state) => ({ propertiesPanelOpen: !state.propertiesPanelOpen })),
    toggleFieldTree: () =>
      set((state) => ({ fieldTreeOpen: !state.fieldTreeOpen })),
    setSearchQuery: (query) => set({ searchQuery: query }),
    setSearchResults: (results) => set({ searchResults: results }),

    // History
    pushHistory: () => {
      set((state) => {
        const newStack = state.historyStack.slice(0, state.historyIndex + 1)
        newStack.push([...state.fields])
        if (newStack.length > 50) newStack.shift()
        return {
          historyStack: newStack,
          historyIndex: newStack.length - 1,
          canUndo: newStack.length > 1,
          canRedo: false,
        }
      })
    },

    undo: () => {
      set((state) => {
        if (state.historyIndex <= 0) return state
        const newIndex = state.historyIndex - 1
        const fields = state.historyStack[newIndex]
        return {
          historyIndex: newIndex,
          fields: [...fields],
          canUndo: newIndex > 0,
          canRedo: true,
        }
      })
    },

    redo: () => {
      set((state) => {
        if (state.historyIndex >= state.historyStack.length - 1) return state
        const newIndex = state.historyIndex + 1
        const fields = state.historyStack[newIndex]
        return {
          historyIndex: newIndex,
          fields: [...fields],
          canUndo: true,
          canRedo: newIndex < state.historyStack.length - 1,
        }
      })
    },

    // Clipboard
    copyFields: (fieldIds) => {
      const state = get()
      const fieldsToCopy = state.fields.filter((f) => fieldIds.includes(f.id))
      set({
        clipboard: { fields: fieldsToCopy, operation: "copy" },
      })
    },

    cutFields: (fieldIds) => {
      const state = get()
      const fieldsToCut = state.fields.filter((f) => fieldIds.includes(f.id))
      const idSet = new Set(fieldIds)
      set({
        fields: state.fields.filter((f) => !idSet.has(f.id)),
        clipboard: { fields: fieldsToCut, operation: "cut" },
      })
      get().actions.pushHistory()
    },

    pasteFields: () => {
      const state = get()
      if (!state.clipboard) return

      const newFields = state.clipboard.fields.map((f) => ({
        ...f,
        id: `field-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: `${f.name}_paste`,
        position: {
          ...f.position,
          x: f.position.x + 20,
          y: f.position.y + 20,
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }))

      set({
        fields: [...state.fields, ...newFields],
        selectedFieldId: newFields[0]?.id || null,
      })
      get().actions.pushHistory()
    },

    // Grid
    setGrid: (grid) =>
      set((state) => ({ grid: { ...state.grid, ...grid } })),

    // Zoom
    setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(4, zoom)) }),
    zoomIn: () =>
      set((state) => ({ zoom: Math.min(state.zoom + 0.15, 4) })),
    zoomOut: () =>
      set((state) => ({ zoom: Math.max(state.zoom - 0.15, 0.25) })),
    zoomToFit: () => set({ zoom: 1 }),

    // Validation
    setValidationErrors: (errors) => set({ validationErrors: errors }),
    setShowValidationErrors: (show) => set({ showValidationErrors: show }),
    validateAllFields: () => {
      // Will be implemented with validation module
    },

    // Export
    setExportOptions: (options) =>
      set((state) => ({
        exportOptions: { ...state.exportOptions, ...options },
      })),
    setExportMode: (mode) =>
      set((state) => ({
        exportOptions: { ...state.exportOptions, mode },
      })),

    // Pending
    setPendingFieldType: (type) => set({ pendingFieldType: type }),

    // Bulk
    setFields: (fields) => set({ fields }),
    clearAllFields: () => {
      set({ fields: [], selectedFieldId: null })
      get().actions.pushHistory()
    },
    loadFields: (fields) => {
      set({
        fields,
        selectedFieldId: null,
        historyStack: [fields],
        historyIndex: 0,
        canUndo: false,
        canRedo: false,
      })
    },
  },
}))
