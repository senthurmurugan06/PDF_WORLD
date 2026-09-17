import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  Type,
  Image as ImageIcon,
  PenTool,
  Square,
  MousePointer2,
  Circle,
  Minus,
  ArrowRight,
  Undo2,
  Redo2,
  Search,
  Highlighter,
  ChevronLeft,
  ZoomIn,
  ZoomOut,
  ChevronRight,
  Edit3,
  FileSignature,
  Eraser,
  Hand,
  Triangle,
  StickyNote,
  MessageSquare,
  GitBranch,
  Stamp,
  Link,
  Download,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  Crop,
  Pencil,
  Shapes,
  FileText,
} from "lucide-react"
import { useEditPDFStore } from "./store"
import { SignatureModal } from "./SignatureModal"
import { WatermarkModal } from "./WatermarkModal"
import { StampModal } from "./StampModal"
import { LinkModal } from "./LinkModal"
import { TextCommentModal } from "./TextCommentModal"
import type { EditTool } from "./types"

type EditorMode = "annotate" | "edit"

type ToolCategory = "annotate" | "shapes" | "insert" | "editText" | "forms"

interface ToolDef {
  tool: EditTool
  icon: any
  label: string
}

const ANNOTATE_TOOLS: ToolDef[] = [
  { tool: "highlighter", icon: Highlighter, label: "Highlight" },
  { tool: "draw", icon: PenTool, label: "Draw" },
  { tool: "eraserBrush", icon: Eraser, label: "Eraser" },
  { tool: "stickyNote", icon: StickyNote, label: "Note" },
  { tool: "textComment", icon: MessageSquare, label: "Comment" },
  { tool: "callout", icon: GitBranch, label: "Callout" },
  { tool: "arrowComment", icon: ArrowRight, label: "Arrow Note" },
  { tool: "stamp", icon: Stamp, label: "Stamp" },
  { tool: "signature", icon: FileSignature, label: "Sign" },
]

const SHAPES_TOOLS: ToolDef[] = [
  { tool: "rect", icon: Square, label: "Rectangle" },
  { tool: "circle", icon: Circle, label: "Circle" },
  { tool: "triangle", icon: Triangle, label: "Triangle" },
  { tool: "ellipse", icon: Circle, label: "Ellipse" },
  { tool: "polygon", icon: Shapes, label: "Polygon" },
  { tool: "line", icon: Minus, label: "Line" },
  { tool: "arrow", icon: ArrowRight, label: "Arrow" },
]

const INSERT_TOOLS: ToolDef[] = [
  { tool: "image", icon: ImageIcon, label: "Image" },
  { tool: "link", icon: Link, label: "Link" },
  { tool: "crop", icon: Crop, label: "Crop" },
]

const EDIT_TEXT_TOOLS: ToolDef[] = [
  { tool: "editText", icon: Type, label: "Edit Text" },
  { tool: "text", icon: Type, label: "Add Text" },
  { tool: "eraser", icon: Eraser, label: "Whiteout" },
]

const FORMS_TOOLS: ToolDef[] = [
  { tool: "select", icon: MousePointer2, label: "Select" },
]

export function TopToolbar({
  onCancel,
  onSave,
  sidebarOpen,
  onToggleSidebar,
}: {
  onCancel: () => void
  onSave: () => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
}) {
  const {
    selectedTool,
    zoom,
    searchQuery,
    currentPage,
    pages,
    drawBrushSize,
    drawBrushColor,
    actions: {
      setSelectedTool,
      setZoom,
      setSearchQuery,
      triggerSearch,
      setCurrentPage,
      setDrawBrushSize,
      setDrawBrushColor,
    },
  } = useEditPDFStore()

  const fileInputRef = useRef<HTMLInputElement>(null)

  const [editorMode, setEditorMode] = useState<EditorMode>("annotate")
  const [activeCategory, setActiveCategory] = useState<ToolCategory>("annotate")

  const [sigModalOpen, setSigModalOpen] = useState(false)
  const [watermarkModalOpen, setWatermarkModalOpen] = useState(false)
  const [stampModalOpen, setStampModalOpen] = useState(false)
  const [linkModalOpen, setLinkModalOpen] = useState(false)
  const [commentModalOpen, setCommentModalOpen] = useState(false)
  const [calloutModalOpen, setCalloutModalOpen] = useState(false)
  const [arrowCommentModalOpen, setArrowCommentModalOpen] = useState(false)

  const handleToolClick = (def: ToolDef) => {
    if (def.tool === "stamp") {
      setStampModalOpen(true)
    } else if (def.tool === "signature") {
      setSigModalOpen(true)
    } else if (def.tool === "textComment") {
      setCommentModalOpen(true)
    } else if (def.tool === "callout") {
      setCalloutModalOpen(true)
    } else if (def.tool === "arrowComment") {
      setArrowCommentModalOpen(true)
    } else if (def.tool === "link") {
      setLinkModalOpen(true)
    } else if (def.tool === "image") {
      fileInputRef.current?.click()
    } else {
      setSelectedTool(def.tool)
    }
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (event) => {
      useEditPDFStore.getState().actions.setPendingImage(event.target?.result as string)
      setSelectedTool("image")
    }
    reader.readAsDataURL(file)
    e.target.value = ""
  }

  const triggerUndo = () => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "z", ctrlKey: true, metaKey: true })
    )
  }

  const triggerRedo = () => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "z",
        ctrlKey: true,
        metaKey: true,
        shiftKey: true,
      })
    )
  }

  const handleSearchKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") triggerSearch()
  }

  const getCategoryTools = (cat: ToolCategory): ToolDef[] => {
    switch (cat) {
      case "annotate":
        return ANNOTATE_TOOLS
      case "shapes":
        return SHAPES_TOOLS
      case "insert":
        return INSERT_TOOLS
      case "editText":
        return EDIT_TEXT_TOOLS
      case "forms":
        return FORMS_TOOLS
    }
  }

  const currentTools = getCategoryTools(activeCategory)
  const isDrawTool =
    selectedTool === "draw" ||
    selectedTool === "highlighter" ||
    selectedTool === "eraserBrush"

  return (
    <div className="flex flex-col shrink-0 z-20 bg-white border-b">
      {/* Row 1: Main toolbar */}
      <div className="h-12 flex items-center px-4 gap-4 border-b border-gray-100">
        {/* Left: Back + Sidebar Toggle */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="gap-1 h-8 text-gray-600 hover:text-gray-900 text-xs font-medium"
          >
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>
          <div className="h-5 w-px bg-gray-200" />
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleSidebar}
            className="w-8 h-8 text-gray-500 hover:text-gray-700"
            title="Toggle Pages Panel"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </Button>
        </div>

        {/* Center: Annotate/Edit Toggle */}
        <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
          <button
            onClick={() => {
              setEditorMode("annotate")
              setActiveCategory("annotate")
            }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
              editorMode === "annotate"
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            Annotate
          </button>
          <button
            onClick={() => {
              setEditorMode("edit")
              setActiveCategory("editText")
            }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
              editorMode === "edit"
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </button>
        </div>

        <div className="h-5 w-px bg-gray-200" />

        {/* Hand tool (always visible) */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSelectedTool("hand")}
          className={`w-9 h-9 rounded-lg transition-all ${
            selectedTool === "hand"
              ? "bg-gray-100 text-gray-900"
              : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
          }`}
          title="Hand / Pan (H)"
        >
          <Hand className="w-4 h-4" />
        </Button>

        <div className="h-5 w-px bg-gray-200" />

        {/* Category Tabs */}
        <div className="flex items-center gap-1">
          {(editorMode === "annotate"
            ? (["annotate", "shapes", "insert", "forms"] as ToolCategory[])
            : (["editText", "annotate", "shapes", "insert"] as ToolCategory[])
          ).map((cat) => {
            const labels: Record<ToolCategory, string> = {
              annotate: "Annotate",
              shapes: "Shapes",
              insert: "Insert",
              editText: "Edit Text",
              forms: "Forms",
            }
            const icons: Record<ToolCategory, any> = {
              annotate: Pencil,
              shapes: Shapes,
              insert: Layers,
              editText: Type,
              forms: FileText,
            }
            const CatIcon = icons[cat]
            const isActive = activeCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-medium transition-all ${
                  isActive
                    ? "text-red-500 bg-red-50"
                    : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                }`}
              >
                <CatIcon className="w-4 h-4" />
                {labels[cat]}
              </button>
            )
          })}
        </div>

        <div className="flex-1" />

        {/* Right: Undo/Redo + Zoom + Search */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 text-gray-400 hover:text-gray-600"
              onClick={triggerUndo}
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 text-gray-400 hover:text-gray-600"
              onClick={triggerRedo}
              title="Redo (Ctrl+Shift+Z)"
            >
              <Redo2 className="w-4 h-4" />
            </Button>
          </div>

          <div className="h-5 w-px bg-gray-200" />

          {/* Search */}
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg px-2.5 h-8 w-44 focus-within:ring-2 focus-within:ring-red-200 focus-within:border-red-300 transition-all">
            <Search className="w-3.5 h-3.5 text-gray-400 shrink-0 mr-1.5" />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={handleSearchKeyPress}
              className="bg-transparent outline-none border-none text-xs w-full placeholder:text-gray-400 text-gray-700"
            />
          </div>

          <div className="h-5 w-px bg-gray-200" />

          {/* Zoom */}
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="w-7 h-7 text-gray-400 hover:text-gray-600"
              onClick={() => setZoom(zoom - 0.15)}
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </Button>
            <span className="text-[11px] font-semibold w-10 text-center text-gray-600 select-none">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="w-7 h-7 text-gray-400 hover:text-gray-600"
              onClick={() => setZoom(zoom + 0.15)}
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="h-5 w-px bg-gray-200" />

          {/* Page Nav */}
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="w-7 h-7 text-gray-400 hover:text-gray-600"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <span className="text-[11px] font-semibold w-14 text-center text-gray-600 select-none">
              {currentPage} / {pages.length}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="w-7 h-7 text-gray-400 hover:text-gray-600"
              disabled={currentPage >= pages.length}
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="h-5 w-px bg-gray-200" />

          {/* Download */}
          <Button
            variant="ghost"
            size="icon"
            onClick={onSave}
            className="w-8 h-8 text-gray-400 hover:text-gray-600"
            title="Download PDF"
          >
            <Download className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Row 2: Category-specific tools */}
      <div className="h-14 flex items-center px-4 gap-1 bg-gray-50/80">
        {currentTools.map((def) => {
          const isActive = selectedTool === def.tool
          const Icon = def.icon
          return (
            <button
              key={def.tool}
              onClick={() => handleToolClick(def)}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-all min-w-[60px] ${
                isActive
                  ? "bg-white shadow-sm border border-gray-200 text-red-500"
                  : "text-gray-500 hover:text-gray-700 hover:bg-white/60"
              }`}
              title={def.label}
            >
              <Icon className="w-4.5 h-4.5" />
              <span className="text-[10px] font-medium leading-none">
                {def.label}
              </span>
            </button>
          )
        })}

        {/* Brush controls when draw tools active */}
        {isDrawTool && (
          <div className="flex items-center gap-2 ml-4 pl-4 border-l border-gray-200">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-gray-500 font-medium">Color</span>
              <input
                type="color"
                value={drawBrushColor}
                onChange={(e) => setDrawBrushColor(e.target.value)}
                className="w-6 h-6 rounded border border-gray-200 p-0 cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-gray-500 font-medium">Size</span>
              <input
                type="range"
                min={1}
                max={50}
                value={drawBrushSize}
                onChange={(e) => setDrawBrushSize(parseInt(e.target.value))}
                className="w-20 accent-red-500 h-1"
              />
              <span className="text-[10px] font-mono text-gray-400 w-5">
                {drawBrushSize}
              </span>
            </div>
          </div>
        )}

        {/* Additional actions on the right */}
        <div className="flex-1" />
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setWatermarkModalOpen(true)}
            className="h-8 text-[10px] gap-1 text-gray-500 hover:text-gray-700"
          >
            Watermark
          </Button>
        </div>
      </div>

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />

      {/* Modals */}
      <SignatureModal open={sigModalOpen} onOpenChange={setSigModalOpen} />
      <WatermarkModal
        open={watermarkModalOpen}
        onOpenChange={setWatermarkModalOpen}
      />
      <StampModal open={stampModalOpen} onOpenChange={setStampModalOpen} />
      <LinkModal open={linkModalOpen} onOpenChange={setLinkModalOpen} />
      <TextCommentModal
        open={commentModalOpen}
        onOpenChange={setCommentModalOpen}
        variant="comment"
      />
      <TextCommentModal
        open={calloutModalOpen}
        onOpenChange={setCalloutModalOpen}
        variant="callout"
      />
      <TextCommentModal
        open={arrowCommentModalOpen}
        onOpenChange={setArrowCommentModalOpen}
        variant="arrowComment"
      />
    </div>
  )
}
