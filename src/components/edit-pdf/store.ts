import { create } from "zustand"
import type {
  EditTool,
  PageDescriptor,
  ActiveObjectProps,
  GridSettings,
  RulerSettings,
  GuideLine,
  StampType,
} from "./types"

interface PendingStamp {
  text: string
  color: string
  bgColor: string
  type: StampType
}

interface PendingLink {
  url: string
  openInNewTab: boolean
}

interface PendingAnnotation {
  type: string
  text: string
}

interface EditPDFState {
  numPages: number
  currentPage: number
  zoom: number
  selectedTool: EditTool

  pages: PageDescriptor[]
  pageThumbnails: Record<string, string>

  activeObjectId: string | null
  activeObjectType: string | null
  activeObjectProps: ActiveObjectProps

  pageCanvases: Record<string, any>

  pendingImage: string | null
  pendingStamp: PendingStamp | null
  pendingLink: PendingLink | null
  pendingAnnotation: PendingAnnotation | null

  deleteTrigger: number

  searchQuery: string
  searchTrigger: number

  grid: GridSettings
  rulers: RulerSettings
  guides: GuideLine[]

  drawBrushSize: number
  drawBrushColor: string

  actions: {
    setNumPages: (n: number) => void
    setCurrentPage: (n: number) => void
    setZoom: (z: number) => void
    zoomIn: () => void
    zoomOut: () => void
    zoomToFit: () => void
    zoomToWidth: () => void
    setSelectedTool: (t: EditTool) => void
    setActiveObject: (id: string | null, type: string | null, props?: Partial<ActiveObjectProps>) => void
    updateActiveObjectProps: (props: Partial<ActiveObjectProps>) => void
    savePageCanvas: (pageId: string, json: any) => void
    setPendingImage: (dataUrl: string | null) => void
    setPendingStamp: (stamp: PendingStamp | null) => void
    setPendingLink: (link: PendingLink | null) => void
    setPendingAnnotation: (ann: PendingAnnotation | null) => void
    deleteActiveObject: () => void

    setPages: (pages: PageDescriptor[]) => void
    addBlankPage: (afterIndex: number) => void
    deletePage: (index: number) => void
    duplicatePage: (index: number) => void
    rotatePage: (index: number, degrees: number) => void
    rearrangePages: (fromIndex: number, toIndex: number) => void
    setPageThumbnail: (pageId: string, dataUrl: string) => void

    setSearchQuery: (query: string) => void
    triggerSearch: () => void

    setGrid: (grid: Partial<GridSettings>) => void
    setRulers: (rulers: Partial<RulerSettings>) => void
    addGuide: (guide: GuideLine) => void
    removeGuide: (id: string) => void
    clearGuides: () => void

    setDrawBrushSize: (size: number) => void
    setDrawBrushColor: (color: string) => void
  }
}

export type { EditTool, PageDescriptor, ActiveObjectProps, GridSettings, RulerSettings, GuideLine, StampType } from "./types"

export const useEditPDFStore = create<EditPDFState>((set) => ({
  numPages: 1,
  currentPage: 1,
  zoom: 0.6,
  selectedTool: "select",

  pages: [{ id: "page-1", originalPageNum: 1, rotation: 0 }],
  pageThumbnails: {},

  activeObjectId: null,
  activeObjectType: null,
  activeObjectProps: {},

  pageCanvases: {},

  pendingImage: null,
  pendingStamp: null,
  pendingLink: null,
  pendingAnnotation: null,

  deleteTrigger: 0,

  searchQuery: "",
  searchTrigger: 0,

  grid: { visible: false, size: 20, snapToGrid: false },
  rulers: { visible: false },
  guides: [],

  drawBrushSize: 3,
  drawBrushColor: "#000000",

  actions: {
    setNumPages: (n) =>
      set((state) => {
        if (state.pages.length === n && state.pages[0]?.originalPageNum === 1) {
          return { numPages: n }
        }
        const newPages = Array.from({ length: n }).map((_, i) => ({
          id: `page-${i + 1}-${Math.random().toString(36).substring(2, 6)}`,
          originalPageNum: i + 1,
          rotation: 0,
        }))
        return { numPages: n, pages: newPages }
      }),

    setCurrentPage: (n) => set({ currentPage: n }),

    setZoom: (z) => set({ zoom: Math.max(0.25, Math.min(4, z)) }),

    zoomIn: () =>
      set((state) => ({
        zoom: Math.min(state.zoom + 0.15, 4),
      })),

    zoomOut: () =>
      set((state) => ({
        zoom: Math.max(state.zoom - 0.15, 0.25),
      })),

    zoomToFit: () => set({ zoom: 0.6 }),

    zoomToWidth: () => set({ zoom: 1 }),

    setSelectedTool: (t) => set({ selectedTool: t }),

    setActiveObject: (id, type, props = {}) =>
      set({
        activeObjectId: id,
        activeObjectType: type,
        activeObjectProps: props as ActiveObjectProps,
      }),

    updateActiveObjectProps: (props) =>
      set((state) => ({
        activeObjectProps: { ...state.activeObjectProps, ...props },
      })),

    savePageCanvas: (pageId, json) =>
      set((state) => ({
        pageCanvases: { ...state.pageCanvases, [pageId]: json },
      })),

    setPendingImage: (dataUrl) => set({ pendingImage: dataUrl }),
    setPendingStamp: (stamp) => set({ pendingStamp: stamp }),
    setPendingLink: (link) => set({ pendingLink: link }),
    setPendingAnnotation: (ann) => set({ pendingAnnotation: ann }),

    deleteActiveObject: () =>
      set((state) => ({ deleteTrigger: state.deleteTrigger + 1 })),

    setPages: (pages) => set({ pages }),

    addBlankPage: (afterIndex) =>
      set((state) => {
        const newPages = [...state.pages]
        const newPageId = `blank-${Math.random().toString(36).substring(2, 6)}`
        newPages.splice(afterIndex + 1, 0, {
          id: newPageId,
          originalPageNum: -1,
          rotation: 0,
        })
        return {
          pages: newPages,
          numPages: newPages.length,
          currentPage: afterIndex + 2,
        }
      }),

    deletePage: (index) =>
      set((state) => {
        if (state.pages.length <= 1) return {}
        const newPages = [...state.pages]
        const pageId = newPages[index].id
        newPages.splice(index, 1)
        const newCanvases = { ...state.pageCanvases }
        delete newCanvases[pageId]
        return {
          pages: newPages,
          numPages: newPages.length,
          currentPage: Math.min(state.currentPage, newPages.length),
          pageCanvases: newCanvases,
        }
      }),

    duplicatePage: (index) =>
      set((state) => {
        const newPages = [...state.pages]
        const source = newPages[index]
        const newId = `dup-${Math.random().toString(36).substring(2, 6)}`
        newPages.splice(index + 1, 0, {
          id: newId,
          originalPageNum: source.originalPageNum,
          rotation: source.rotation,
        })
        const newCanvases = { ...state.pageCanvases }
        if (newCanvases[source.id]) {
          newCanvases[newId] = JSON.parse(JSON.stringify(newCanvases[source.id]))
        }
        return {
          pages: newPages,
          numPages: newPages.length,
          pageCanvases: newCanvases,
          currentPage: index + 2,
        }
      }),

    rotatePage: (index, degrees) =>
      set((state) => {
        const newPages = [...state.pages]
        newPages[index] = {
          ...newPages[index],
          rotation: (newPages[index].rotation + degrees + 360) % 360,
        }
        return { pages: newPages }
      }),

    rearrangePages: (fromIndex, toIndex) =>
      set((state) => {
        if (fromIndex < 0 || fromIndex >= state.pages.length) return {}
        if (toIndex < 0 || toIndex >= state.pages.length) return {}
        const newPages = [...state.pages]
        const [moved] = newPages.splice(fromIndex, 1)
        newPages.splice(toIndex, 0, moved)
        let newCurrent = state.currentPage
        if (state.currentPage === fromIndex + 1) {
          newCurrent = toIndex + 1
        } else if (
          state.currentPage > fromIndex + 1 &&
          state.currentPage <= toIndex + 1
        ) {
          newCurrent -= 1
        } else if (
          state.currentPage < fromIndex + 1 &&
          state.currentPage >= toIndex + 1
        ) {
          newCurrent += 1
        }
        return { pages: newPages, currentPage: newCurrent }
      }),

    setPageThumbnail: (pageId, dataUrl) =>
      set((state) => ({
        pageThumbnails: { ...state.pageThumbnails, [pageId]: dataUrl },
      })),

    setSearchQuery: (query) => set({ searchQuery: query }),
    triggerSearch: () =>
      set((state) => ({ searchTrigger: state.searchTrigger + 1 })),

    setGrid: (grid) =>
      set((state) => ({ grid: { ...state.grid, ...grid } })),
    setRulers: (rulers) =>
      set((state) => ({ rulers: { ...state.rulers, ...rulers } })),
    addGuide: (guide) =>
      set((state) => ({ guides: [...state.guides, guide] })),
    removeGuide: (id) =>
      set((state) => ({ guides: state.guides.filter((g) => g.id !== id) })),
    clearGuides: () => set({ guides: [] }),

    setDrawBrushSize: (size) => set({ drawBrushSize: size }),
    setDrawBrushColor: (color) => set({ drawBrushColor: color }),
  },
}))
