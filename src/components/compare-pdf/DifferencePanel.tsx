// ============================================================
// Compare PDF - Difference Panel Component
// ============================================================

import { cn } from "@/lib/utils"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { ComparisonDifference, DifferenceCategory } from "@/types/comparePdf"

interface DifferencePanelProps {
  differences: readonly ComparisonDifference[]
  currentIndex: number
  onSelect: (id: string) => void
}

const CATEGORY_LABELS: Record<DifferenceCategory, string> = {
  text: "Text",
  image: "Image",
  layout: "Layout",
  annotation: "Annotation",
  metadata: "Metadata",
  bookmark: "Bookmark",
  page: "Page",
  table: "Table",
}

export function DifferencePanel({
  differences,
  currentIndex,
  onSelect,
}: DifferencePanelProps) {
  if (differences.length === 0) {
    return (
      <div className="flex items-center justify-center h-full p-4">
        <p className="text-sm text-muted-foreground text-center">
          No differences match the current filters
        </p>
      </div>
    )
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-2 space-y-1">
        {differences.map((diff, i) => (
          <button
            key={diff.id}
            className={cn(
              "w-full text-left border rounded p-2 text-sm transition-colors",
              i === currentIndex
                ? "border-primary bg-primary/5"
                : "border-border hover:border-muted-foreground/50 hover:bg-muted/50"
            )}
            onClick={() => onSelect(diff.id)}
          >
            <div className="flex items-center gap-1.5 mb-0.5">
              <span
                className={cn(
                  "inline-block w-2 h-2 rounded-full",
                  diff.severity === "added" && "bg-green-500",
                  diff.severity === "removed" && "bg-red-500",
                  diff.severity === "modified" && "bg-amber-500"
                )}
              />
              <span className="text-xs font-medium">{CATEGORY_LABELS[diff.category]}</span>
              <span className="text-[10px] text-muted-foreground ml-auto">
                p.{diff.pageNumber}
              </span>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2">
              {diff.description}
            </p>
          </button>
        ))}
      </div>
    </ScrollArea>
  )
}
