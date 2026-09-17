import { useShallow } from "zustand/react/shallow"
import { useSignPdfStore } from "@/store/signPdfStore"
import { cn } from "@/lib/utils"

export function SignPdfThumbnailSidebar() {
  const {
    files,
    selectedFileId,
    actions,
  } = useSignPdfStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    actions: s.actions,
  })))

  const selectedFile = files.find((f) => f.id === selectedFileId)

  if (!selectedFile) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        No file loaded
      </div>
    )
  }

  return (
    <div className="p-2 space-y-2">
      {Array.from({ length: selectedFile.pageCount }, (_, i) => i + 1).map(
        (pageNum) => (
          <button
            key={pageNum}
            onClick={() => actions.setCurrentPage(selectedFile.id, pageNum)}
            className={cn(
              "w-full rounded-md border-2 p-1 text-center text-xs transition-colors",
              selectedFile.currentPage === pageNum
                ? "border-primary bg-primary/10"
                : "border-border hover:border-muted-foreground/50"
            )}
          >
            <div className="aspect-[1/1.3] bg-muted rounded flex items-center justify-center mb-1">
              <span className="text-muted-foreground text-[10px]">
                Page {pageNum}
              </span>
            </div>
            <span>{pageNum}</span>
          </button>
        )
      )}
    </div>
  )
}
