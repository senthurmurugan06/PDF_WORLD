// ============================================================
// Split PDF - Preview Component
// ============================================================

import { useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useSplitPdfStore } from "@/store/splitPdfStore"

interface SplitPdfPreviewProps {
  viewMode: "grid" | "list"
}

export function SplitPdfPreview({ viewMode }: SplitPdfPreviewProps) {
  const files = useSplitPdfStore((s) => s.files)
  const splitGroups = useSplitPdfStore((s) => s.splitGroups)
  const togglePageSelection = useSplitPdfStore((s) => s.actions.togglePageSelection)
  const selectAllPages = useSplitPdfStore((s) => s.actions.selectAllPages)
  const deselectAllPages = useSplitPdfStore((s) => s.actions.deselectAllPages)
  const rotatePage = useSplitPdfStore((s) => s.actions.rotatePage)
  const addSplitGroup = useSplitPdfStore((s) => s.actions.addSplitGroup)
  const setViewMode = useSplitPdfStore((s) => s.actions.setViewMode)

  const loadedFiles = useMemo(
    () => files.filter((f) => f.status === "loaded"),
    [files]
  )

  const totalPages = useMemo(
    () => loadedFiles.reduce((sum, f) => sum + f.pageCount, 0),
    [loadedFiles]
  )

  const selectedCount = useMemo(
    () => loadedFiles.reduce((sum, f) => sum + f.selectedPages.length, 0),
    [loadedFiles]
  )

  const getGroupColor = useCallback(
    (groupId: string | null) => {
      if (!groupId) return null
      return splitGroups.find((g) => g.id === groupId)?.color || null
    },
    [splitGroups]
  )

  const handleSelectAll = useCallback(() => {
    for (const file of loadedFiles) {
      selectAllPages(file.id)
    }
  }, [loadedFiles, selectAllPages])

  const handleDeselectAll = useCallback(() => {
    for (const file of loadedFiles) {
      deselectAllPages(file.id)
    }
  }, [loadedFiles, deselectAllPages])

  const handleCreateGroupFromSelected = useCallback(() => {
    const firstFile = loadedFiles[0]
    if (!firstFile) return
    const selectedPages = firstFile.selectedPages
    if (selectedPages.length === 0) return
    const groupNum = splitGroups.length + 1
    addSplitGroup(firstFile.id, `Group ${groupNum}`, selectedPages)
  }, [loadedFiles, splitGroups.length, addSplitGroup])

  if (loadedFiles.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        <div className="text-center">
          <span className="text-6xl block mb-4">📄</span>
          <p className="text-lg font-medium">No PDF files loaded</p>
          <p className="text-sm mt-1">Add PDF files from the sidebar to get started</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            {selectedCount} of {totalPages} pages selected
          </span>
          <Button variant="ghost" size="sm" onClick={handleSelectAll}>
            Select All
          </Button>
          <Button variant="ghost" size="sm" onClick={handleDeselectAll}>
            Deselect All
          </Button>
          {selectedCount > 0 && (
            <Button variant="outline" size="sm" onClick={handleCreateGroupFromSelected}>
              Create Group ({selectedCount} pages)
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1 border border-border rounded-md">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setViewMode("grid")}
                >
                  ▦
                </Button>
              </TooltipTrigger>
              <TooltipContent>Grid View</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setViewMode("list")}
                >
                  ☰
                </Button>
              </TooltipTrigger>
              <TooltipContent>List View</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4">
          {loadedFiles.map((file) => (
            <div key={file.id} className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <h3 className="text-sm font-medium">{file.name}</h3>
                <span className="text-xs text-muted-foreground">
                  {file.pageCount} pages · {file.selectedPages.length} selected
                </span>
              </div>

              {viewMode === "grid" ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {file.pages.map((page) => {
                    const isSelected = file.selectedPages.includes(page.index)
                    const groupColor = getGroupColor(page.groupId)

                    return (
                      <div
                        key={page.index}
                        className={`relative group cursor-pointer rounded-lg border-2 transition-all ${
                          isSelected
                            ? "border-primary shadow-md"
                            : "border-border hover:border-primary/50"
                        }`}
                        onClick={() => togglePageSelection(file.id, page.index)}
                      >
                        <div className="aspect-[3/4] bg-muted rounded-md overflow-hidden flex items-center justify-center">
                          {page.thumbnail ? (
                            <img
                              src={page.thumbnail}
                              alt={`Page ${page.index + 1}`}
                              className="w-full h-full object-contain"
                              style={{ transform: `rotate(${page.rotation}deg)` }}
                            />
                          ) : (
                            <div className="text-center">
                              <span className="text-2xl">📄</span>
                              <p className="text-xs text-muted-foreground mt-1">Page {page.index + 1}</p>
                            </div>
                          )}
                        </div>

                        <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-5 w-5 p-0 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    rotatePage(file.id, page.index, "left")
                                  }}
                                >
                                  ↺
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Rotate Left</TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-5 w-5 p-0 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    rotatePage(file.id, page.index, "right")
                                  }}
                                >
                                  ↻
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Rotate Right</TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>

                        {groupColor && (
                          <div
                            className="absolute top-1 left-1 w-3 h-3 rounded-full"
                            style={{ backgroundColor: groupColor }}
                          />
                        )}

                        <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between">
                          <span className="text-xs bg-black/50 text-white px-1 rounded">
                            {page.index + 1}
                          </span>
                          {isSelected && (
                            <span className="text-xs bg-primary text-primary-foreground px-1 rounded">
                              ✓
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="space-y-1">
                  {file.pages.map((page) => {
                    const isSelected = file.selectedPages.includes(page.index)
                    const groupColor = getGroupColor(page.groupId)

                    return (
                      <div
                        key={page.index}
                        className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-primary/10 border border-primary"
                            : "hover:bg-accent border border-transparent"
                        }`}
                        onClick={() => togglePageSelection(file.id, page.index)}
                      >
                        <div className="w-8 h-10 bg-muted rounded flex items-center justify-center flex-shrink-0">
                          {page.thumbnail ? (
                            <img
                              src={page.thumbnail}
                              alt={`Page ${page.index + 1}`}
                              className="w-full h-full object-contain rounded"
                            />
                          ) : (
                            <span className="text-xs">📄</span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">Page {page.index + 1}</p>
                          <p className="text-xs text-muted-foreground">
                            {page.width} × {page.height}
                          </p>
                        </div>

                        {groupColor && (
                          <div
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: groupColor }}
                          />
                        )}

                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={(e) => {
                              e.stopPropagation()
                              rotatePage(file.id, page.index, "left")
                            }}
                          >
                            ↺
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={(e) => {
                              e.stopPropagation()
                              rotatePage(file.id, page.index, "right")
                            }}
                          >
                            ↻
                          </Button>
                        </div>

                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {isSelected ? "✓ Selected" : ""}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
