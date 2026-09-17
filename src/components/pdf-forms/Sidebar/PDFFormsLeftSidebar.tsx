// ============================================================
// PDF Forms - Left Sidebar (Pages + Field Tree)
// ============================================================

import { useCallback, useEffect, useState } from "react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import {
  FileText,
  Search,
  ChevronRight,
  Type,
  CheckSquare,
  CircleDot,
  PenTool,
  Hash,
} from "lucide-react"
import type { FormField, FormFieldType } from "@/types/pdfForms"

const FIELD_TYPE_ICONS: Record<FormFieldType, any> = {
  text: Type,
  multilineText: Type,
  checkbox: CheckSquare,
  radio: CircleDot,
  dropdown: ChevronRight,
  listBox: ChevronRight,
  signature: PenTool,
  date: Hash,
  email: Hash,
  phone: Hash,
  number: Hash,
  password: Hash,
  url: Hash,
  currency: Hash,
  time: Hash,
  fileUpload: Hash,
  image: Hash,
  button: Hash,
  submitButton: Hash,
  resetButton: Hash,
}

export function PDFFormsLeftSidebar() {
  const {
    numPages,
    currentPage,
    fields,
    selectedFieldId,
    searchQuery,
    pdfDoc,
    actions,
  } = usePDFFormsStore()

  const [thumbnails, setThumbnails] = useState<Record<number, string>>({})
  const [activeTab, setActiveTab] = useState<"pages" | "fields">("pages")

  // Generate thumbnails
  useEffect(() => {
    if (!pdfDoc) return

    const generateThumbnails = async () => {
      const newThumbnails: Record<number, string> = {}

      for (let i = 1; i <= pdfDoc.numPages; i++) {
        try {
          const page = await pdfDoc.getPage(i)
          const viewport = page.getViewport({ scale: 0.3 })
          const canvas = document.createElement("canvas")
          canvas.width = viewport.width
          canvas.height = viewport.height
          const ctx = canvas.getContext("2d")
          if (!ctx) continue

          await page.render({
            canvas,
            canvasContext: ctx,
            viewport,
          }).promise

          newThumbnails[i] = canvas.toDataURL("image/png")
        } catch {
          // Skip failed thumbnails
        }
      }

      setThumbnails(newThumbnails)
    }

    generateThumbnails()
  }, [pdfDoc])

  const handleFieldClick = useCallback(
    (field: FormField) => {
      actions.selectField(field.id)
      actions.setCurrentPage(field.page)
    },
    [actions]
  )

  const filteredFields = fields.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Group fields by page
  const fieldsByPage = filteredFields.reduce<Record<number, FormField[]>>(
    (acc, field) => {
      if (!acc[field.page]) acc[field.page] = []
      acc[field.page].push(field)
      return acc
    },
    {}
  )

  return (
    <div className="w-[240px] border-r bg-white flex flex-col shrink-0">
      {/* Tabs */}
      <div className="flex border-b border-gray-100">
        <button
          onClick={() => setActiveTab("pages")}
          className={`flex-1 py-2.5 text-[10px] font-semibold uppercase tracking-wider transition-all ${
            activeTab === "pages"
              ? "text-red-500 border-b-2 border-red-500"
              : "text-gray-400 hover:text-gray-600"
          }`}
        >
          Pages ({numPages})
        </button>
        <button
          onClick={() => setActiveTab("fields")}
          className={`flex-1 py-2.5 text-[10px] font-semibold uppercase tracking-wider transition-all ${
            activeTab === "fields"
              ? "text-red-500 border-b-2 border-red-500"
              : "text-gray-400 hover:text-gray-600"
          }`}
        >
          Fields ({fields.length})
        </button>
      </div>

      {/* Search */}
      {activeTab === "fields" && (
        <div className="px-3 py-2 border-b border-gray-100">
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-lg px-2 h-8">
            <Search className="w-3.5 h-3.5 text-gray-400 shrink-0 mr-1.5" />
            <input
              type="text"
              placeholder="Search fields..."
              value={searchQuery}
              onChange={(e) => actions.setSearchQuery(e.target.value)}
              className="bg-transparent outline-none border-none text-xs w-full placeholder:text-gray-400"
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto py-2">
        {activeTab === "pages" ? (
          <div className="px-3 space-y-3">
            {Array.from({ length: numPages }, (_, i) => i + 1).map(
              (pageNum) => (
                <div
                  key={pageNum}
                  onClick={() => actions.setCurrentPage(pageNum)}
                  className={`flex flex-col items-center gap-1.5 cursor-pointer group rounded-lg p-1.5 transition-all ${
                    currentPage === pageNum
                      ? "bg-red-50 ring-1 ring-red-200"
                      : "hover:bg-gray-50"
                  }`}
                >
                  <div
                    className={`w-[150px] h-[195px] bg-white border rounded-md transition-all shadow-sm flex items-center justify-center overflow-hidden ${
                      currentPage === pageNum
                        ? "border-red-300 shadow-md"
                        : "border-gray-200"
                    }`}
                  >
                    {thumbnails[pageNum] ? (
                      <img
                        src={thumbnails[pageNum]}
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
                    <span
                      className={`absolute top-1 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        currentPage === pageNum
                          ? "bg-red-500 text-white"
                          : "bg-black/50 text-white"
                      }`}
                    >
                      {pageNum}
                    </span>
                  </div>
                </div>
              )
            )}
          </div>
        ) : (
          <div className="px-3 space-y-1">
            {Object.entries(fieldsByPage).map(([pageStr, pageFields]) => {
              const page = parseInt(pageStr, 10)
              return (
                <div key={page}>
                  <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider py-1.5 px-1">
                    Page {page}
                  </div>
                  {pageFields.map((field) => {
                    const Icon = FIELD_TYPE_ICONS[field.type] || Hash
                    const isSelected = selectedFieldId === field.id
                    return (
                      <button
                        key={field.id}
                        onClick={() => handleFieldClick(field)}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-all ${
                          isSelected
                            ? "bg-red-50 text-red-600"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-medium truncate">
                            {field.name}
                          </div>
                          <div className="text-[9px] text-gray-400 truncate">
                            {field.type}
                          </div>
                        </div>
                        {field.required && (
                          <span className="text-[8px] text-red-400 font-bold">
                            *
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )
            })}
            {filteredFields.length === 0 && (
              <div className="text-center py-8 text-gray-400 text-[10px]">
                No fields found
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
