import { useState } from "react"
import { useEditPDFStore } from "./store"
import { Button } from "@/components/ui/button"
import {
  RotateCw,
  Copy,
  Trash2,
  Plus,
  Download,
  ChevronUp,
  ChevronDown,
  FileText,
} from "lucide-react"
import { saveEditedPDF } from "./savePDF"

export function LeftSidebar({ file }: { file: File }) {
  const {
    pages,
    currentPage,
    pageThumbnails,
    pageCanvases,
    actions: {
      setCurrentPage,
      addBlankPage,
      deletePage,
      duplicatePage,
      rotatePage,
      rearrangePages,
    },
  } = useEditPDFStore()

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)

  const handleDragStart = (index: number) => {
    setDraggedIndex(index)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault()
    if (draggedIndex === null || draggedIndex === targetIndex) return
    rearrangePages(draggedIndex, targetIndex)
    setDraggedIndex(null)
  }

  const handleExtractPage = async (index: number, e: React.MouseEvent) => {
    e.stopPropagation()
    const pageDesc = pages[index]
    try {
      await saveEditedPDF(
        file,
        { [pageDesc.id]: pageCanvases[pageDesc.id] },
        [pageDesc]
      )
    } catch (err) {
      console.error("Failed to extract page:", err)
    }
  }

  return (
    <div className="w-[220px] border-r bg-white flex flex-col shrink-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          Pages ({pages.length})
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => addBlankPage(currentPage - 1)}
          className="h-7 gap-1 text-[10px] font-medium text-gray-500 hover:text-gray-700"
          title="Add Blank Page"
        >
          <Plus className="w-3 h-3" /> Add
        </Button>
      </div>

      {/* Page List */}
      <div className="flex-1 overflow-auto py-2">
        <div className="px-3 space-y-3">
          {pages.map((pageDesc, index) => {
            const pageNum = index + 1
            const isActive = pageNum === currentPage
            const thumb = pageThumbnails[pageDesc.id]

            return (
              <div
                key={pageDesc.id}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, index)}
                onClick={() => setCurrentPage(pageNum)}
                className={`relative flex flex-col items-center gap-1.5 cursor-pointer group rounded-lg p-1.5 transition-all ${
                  isActive
                    ? "bg-red-50 ring-1 ring-red-200"
                    : "hover:bg-gray-50"
                }`}
              >
                {/* Thumbnail */}
                <div
                  className={`w-[150px] h-[195px] bg-white border rounded-md transition-all shadow-sm flex items-center justify-center relative overflow-hidden ${
                    isActive
                      ? "border-red-300 shadow-md"
                      : "border-gray-200"
                  }`}
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={`Page ${pageNum}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-gray-300">
                      <FileText className="w-8 h-8 stroke-[1.5]" />
                      <span className="text-[10px] font-medium">
                        Page {pageNum}
                      </span>
                    </div>
                  )}

                  {/* Page number badge */}
                  <span
                    className={`absolute top-1 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded ${
                      isActive
                        ? "bg-red-500 text-white"
                        : "bg-black/50 text-white"
                    }`}
                  >
                    {pageNum}
                  </span>

                  {/* Hover actions overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-1.5 z-10">
                    <div className="flex justify-between w-full">
                      <Button
                        variant="secondary"
                        size="icon"
                        className="w-6 h-6 bg-white hover:bg-gray-100 text-gray-700"
                        onClick={(e) => {
                          e.stopPropagation()
                          rotatePage(index, 90)
                        }}
                        title="Rotate 90°"
                      >
                        <RotateCw className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="w-6 h-6 bg-white hover:bg-gray-100 text-gray-700"
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicatePage(index)
                        }}
                        title="Duplicate"
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                    <div className="flex justify-between w-full">
                      <Button
                        variant="secondary"
                        size="icon"
                        className="w-6 h-6 bg-white hover:bg-gray-100 text-gray-700"
                        onClick={(e) => handleExtractPage(index, e)}
                        title="Extract Page"
                      >
                        <Download className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="destructive"
                        size="icon"
                        className="w-6 h-6"
                        disabled={pages.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation()
                          deletePage(index)
                        }}
                        title="Delete Page"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Reorder arrows */}
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-4 h-4 rounded-full"
                    disabled={index === 0}
                    onClick={(e) => {
                      e.stopPropagation()
                      rearrangePages(index, index - 1)
                    }}
                  >
                    <ChevronUp className="w-3 h-3" />
                  </Button>
                  <span className="text-[9px] font-medium text-gray-400 select-none">
                    {pageNum}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-4 h-4 rounded-full"
                    disabled={index === pages.length - 1}
                    onClick={(e) => {
                      e.stopPropagation()
                      rearrangePages(index, index + 1)
                    }}
                  >
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
