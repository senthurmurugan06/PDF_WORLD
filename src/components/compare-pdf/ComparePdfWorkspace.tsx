// ============================================================
// Compare PDF - Comparison Workspace (Main Component)
// ============================================================

import { useCallback, useState, useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { useShallow } from "zustand/react/shallow"
import { useComparePdfStore } from "@/store/comparePdfStore"
import { useComparePdf } from "@/hooks/useComparePdf"
import { useDifferenceNavigation } from "@/hooks/useDifferenceNavigation"
import { useComparisonFilters } from "@/hooks/useComparisonFilters"
import { cn } from "@/lib/utils"
import { ComparePdfToolbar } from "./ComparePdfToolbar"
import { SideBySideViewer } from "./SideBySideViewer"
import { OverlayViewer } from "./OverlayViewer"
import { DifferencePanel } from "./DifferencePanel"
import { StatisticsPanel } from "./Statistics"
import { ReportDialog } from "./ReportDialog"
import { SettingsDialog } from "./Settings"
import { ProgressOverlay } from "./Progress"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Upload,
  FileSignature,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
} from "lucide-react"

interface ComparePdfWorkspaceProps {
  onCancel?: () => void
}

export function ComparePdfWorkspace({ onCancel }: ComparePdfWorkspaceProps) {
  // Clear the previous pair on unmount: returning to Compare must
  // start a fresh session, not resurrect stale files.
  useEffect(() => {
    return () => {
      useComparePdfStore.getState().actions.reset()
    }
  }, [])
  const [showSettings, setShowSettings] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [rightTab, setRightTab] = useState<"differences" | "statistics">("differences")

  const {
    originalFile,
    revisedFile,
    isProcessing,
    totalProgress,
    currentMessage,
    comparisonResult,
    comparisonMode,
    error,
    canCompare,
    hasBothFiles,
    uploadOriginal,
    uploadRevised,
    startComparison,
    cancelComparison,
    downloadReport,
  } = useComparePdf()

  const {
    filteredDifferences,
    currentDifference,
    currentDifferenceIndex,
    totalFiltered,
    hasNext,
    hasPrevious,
    goNext,
    goPrevious,
    jumpTo,
  } = useDifferenceNavigation()

  const {
    activeFilters,
    categoryCounts,
    totalDifferences,
    toggleFilter,
    setAllFilters,
    clearAllFilters,
  } = useComparisonFilters()

  const { actions } = useComparePdfStore(useShallow((s) => ({
    actions: s.actions,
  })))

  const originalInputRef = useRef<HTMLInputElement>(null)
  const revisedInputRef = useRef<HTMLInputElement>(null)

  const handleOriginalDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const file = Array.from(e.dataTransfer.files).find((f) => f.type === "application/pdf")
      if (file) uploadOriginal(file)
    },
    [uploadOriginal]
  )

  const handleRevisedDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const file = Array.from(e.dataTransfer.files).find((f) => f.type === "application/pdf")
      if (file) uploadRevised(file)
    },
    [uploadRevised]
  )

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "F7" && !e.shiftKey) {
        e.preventDefault()
        goNext()
      }
      if (e.key === "F7" && e.shiftKey) {
        e.preventDefault()
        goPrevious()
      }
      if (e.ctrlKey && e.key === "Enter") {
        e.preventDefault()
        if (canCompare) startComparison()
      }
      if (e.ctrlKey && e.key === "s") {
        e.preventDefault()
        downloadReport()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [goNext, goPrevious, canCompare, startComparison, downloadReport])

  if (!hasBothFiles) {
    return (
      <div className="flex flex-col min-h-[70vh]">
        <ComparePdfToolbar onOpenSettings={() => setShowSettings(true)} />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex gap-8 max-w-3xl w-full px-8">
            <div
              className="flex-1 flex flex-col items-center justify-center min-h-[30vh] border-2 border-dashed rounded-lg p-6 cursor-pointer hover:border-primary hover:bg-muted/30 transition-colors"
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleOriginalDrop}
              onClick={() => originalInputRef.current?.click()}
            >
              <input
                ref={originalInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) uploadOriginal(file)
                  e.target.value = ""
                }}
              />
              {originalFile ? (
                <div className="text-center">
                  <FileSignature className="h-10 w-10 text-green-500 mb-2 mx-auto" />
                  <p className="text-sm font-medium">{originalFile.name}</p>
                  <p className="text-xs text-muted-foreground">{originalFile.status}</p>
                </div>
              ) : (
                <div className="text-center">
                  <Upload className="h-10 w-10 text-muted-foreground mb-2 mx-auto" />
                  <p className="text-sm font-medium">Original PDF</p>
                  <p className="text-xs text-muted-foreground">Drag & drop or click to upload</p>
                </div>
              )}
            </div>

            <div className="flex items-center">
              <div className="w-px h-16 bg-border" />
            </div>

            <div
              className="flex-1 flex flex-col items-center justify-center min-h-[30vh] border-2 border-dashed rounded-lg p-6 cursor-pointer hover:border-primary hover:bg-muted/30 transition-colors"
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleRevisedDrop}
              onClick={() => revisedInputRef.current?.click()}
            >
              <input
                ref={revisedInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) uploadRevised(file)
                  e.target.value = ""
                }}
              />
              {revisedFile ? (
                <div className="text-center">
                  <FileSignature className="h-10 w-10 text-green-500 mb-2 mx-auto" />
                  <p className="text-sm font-medium">{revisedFile.name}</p>
                  <p className="text-xs text-muted-foreground">{revisedFile.status}</p>
                </div>
              ) : (
                <div className="text-center">
                  <Upload className="h-10 w-10 text-muted-foreground mb-2 mx-auto" />
                  <p className="text-sm font-medium">Revised PDF</p>
                  <p className="text-xs text-muted-foreground">Drag & drop or click to upload</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {canCompare && (
          <div className="border-t border-border px-4 py-3 flex justify-center">
            <Button onClick={startComparison} size="lg">
              <FileSignature className="h-4 w-4 mr-2" />
              Start Comparison
            </Button>
          </div>
        )}

        <SettingsDialog open={showSettings} onOpenChange={setShowSettings} />
      </div>
    )
  }

  return (
    <div className="flex flex-col min-h-[70vh]">
      {isProcessing && (
        <ProgressOverlay
          progress={totalProgress}
          message={currentMessage}
          onCancel={cancelComparison}
        />
      )}

      <ComparePdfToolbar onOpenSettings={() => setShowSettings(true)} />

      <div className="flex flex-1 min-h-0">
        <div className="w-56 border-r border-border flex-shrink-0 overflow-y-auto p-3 max-lg:hidden">
          <div className="space-y-3">
            {originalFile && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Original</p>
                <p className="text-sm font-medium truncate">{originalFile.name}</p>
                {originalFile.documentInfo && (
                  <p className="text-xs text-muted-foreground">
                    {originalFile.documentInfo.pageCount} pages
                  </p>
                )}
              </div>
            )}
            {revisedFile && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Revised</p>
                <p className="text-sm font-medium truncate">{revisedFile.name}</p>
                {revisedFile.documentInfo && (
                  <p className="text-xs text-muted-foreground">
                    {revisedFile.documentInfo.pageCount} pages
                  </p>
                )}
              </div>
            )}

            {comparisonResult && (
              <div className="space-y-1 pt-2 border-t border-border">
                <p className="text-xs font-medium text-muted-foreground">Results</p>
                <p className="text-sm">
                  <span className="font-medium">{totalDifferences}</span>{" "}
                  <span className="text-muted-foreground">differences</span>
                </p>
                <p className="text-sm">
                  <span className="font-medium">
                    {comparisonResult.statistics.similarityPercentage.toFixed(1)}%
                  </span>{" "}
                  <span className="text-muted-foreground">similar</span>
                </p>
              </div>
            )}

            {comparisonResult && (
              <div className="space-y-1 pt-2 border-t border-border">
                <p className="text-xs font-medium text-muted-foreground">Filters</p>
                <div className="space-y-1">
                  {(["text", "image", "layout", "annotation", "metadata", "bookmark", "page", "table"] as const).map(
                    (cat) => (
                      <label
                        key={cat}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={activeFilters.includes(cat)}
                          onChange={() => toggleFilter(cat)}
                          className="rounded"
                        />
                        <span className="capitalize">{cat}</span>
                        <span className="text-muted-foreground ml-auto">
                          {categoryCounts[cat]}
                        </span>
                      </label>
                    )
                  )}
                </div>
                <div className="flex gap-1 pt-1">
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={setAllFilters}>
                    All
                  </Button>
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={clearAllFilters}>
                    None
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          {comparisonMode === "side-by-side" ? (
            <SideBySideViewer
              originalFile={originalFile?.file ?? null}
              revisedFile={revisedFile?.file ?? null}
              differences={filteredDifferences}
              currentDifference={currentDifference}
              showDifferences={true}
            />
          ) : comparisonMode === "overlay" ? (
            <OverlayViewer
              originalFile={originalFile?.file ?? null}
              revisedFile={revisedFile?.file ?? null}
              differences={filteredDifferences}
              currentDifference={currentDifference}
              showDifferences={true}
            />
          ) : (
            <TextComparisonViewer
              differences={filteredDifferences}
              currentDifference={currentDifference}
              currentIndex={currentDifferenceIndex}
            />
          )}
        </div>

        {comparisonResult && (
          <div className="w-72 border-l border-border flex-shrink-0 hidden lg:flex flex-col">
            <Tabs
              value={rightTab}
              onValueChange={(v) => setRightTab(v as typeof rightTab)}
              className="flex-1 flex flex-col"
            >
              <TabsList className="grid w-full grid-cols-2 mx-2 mt-2">
                <TabsTrigger value="differences" className="text-xs">
                  Differences ({totalFiltered})
                </TabsTrigger>
                <TabsTrigger value="statistics" className="text-xs">
                  Stats
                </TabsTrigger>
              </TabsList>
              <TabsContent value="differences" className="flex-1 mt-0 overflow-hidden">
                <DifferencePanel
                  differences={filteredDifferences}
                  currentIndex={currentDifferenceIndex}
                  onSelect={jumpTo}
                />
              </TabsContent>
              <TabsContent value="statistics" className="flex-1 mt-0 overflow-hidden">
                <StatisticsPanel statistics={comparisonResult.statistics} />
              </TabsContent>
            </Tabs>

            {totalFiltered > 0 && (
              <div className="border-t border-border px-3 py-2 flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={goPrevious}
                  disabled={!hasPrevious}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-xs text-muted-foreground">
                  {currentDifferenceIndex + 1} / {totalFiltered}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={goNext}
                  disabled={!hasNext}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="border-t border-destructive/50 bg-destructive/10 px-4 py-2 flex items-center gap-2">
          <X className="h-4 w-4 text-destructive" />
          <span className="text-sm text-destructive">{error}</span>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-6"
            onClick={() => actions.setSettings({})}
          >
            Dismiss
          </Button>
        </div>
      )}

      <div className="border-t border-border px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            Close
          </Button>
          {comparisonResult && (
            <>
              <Button size="sm" onClick={() => setShowReport(true)}>
                Export Report
              </Button>
              <Button variant="outline" size="sm" onClick={actions.downloadComparisonPdf}>
                Download PDF
              </Button>
            </>
          )}
          {comparisonResult && (
            <div className="relative group">
              <Button variant="ghost" size="sm" className="text-xs">
                Continue to... <ArrowRight className="h-3 w-3 ml-1" />
              </Button>
              <div className="absolute bottom-full left-0 mb-1 hidden group-hover:block bg-card border border-border rounded-lg shadow-lg p-1 min-w-[180px] z-50">
                {[
                  { id: "organize-pdf", label: "Organize PDF" },
                  { id: "edit-pdf", label: "Edit PDF" },
                  { id: "protect-pdf", label: "Protect PDF" },
                  { id: "compress-pdf", label: "Compress PDF" },
                ].map((tool) => (
                  <Link
                    key={tool.id}
                    to={`/tools/${tool.id}`}
                    className="block px-3 py-1.5 text-sm rounded hover:bg-muted transition-colors"
                  >
                    {tool.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
        {currentMessage && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {isProcessing && <Loader2 className="h-4 w-4 animate-spin" />}
            {currentMessage}
          </div>
        )}
      </div>

      <SettingsDialog open={showSettings} onOpenChange={setShowSettings} />
      <ReportDialog open={showReport} onOpenChange={setShowReport} />
    </div>
  )
}

// --- Text Comparison Inline Viewer ---

interface TextComparisonViewerProps {
  differences: readonly import("@/types/comparePdf").ComparisonDifference[]
  currentDifference: import("@/types/comparePdf").ComparisonDifference | null
  currentIndex: number
}

function TextComparisonViewer({ differences, currentIndex }: TextComparisonViewerProps) {
  return (
    <div className="flex flex-col h-full bg-muted/30">
      <div className="flex items-center border-b border-border px-4 py-2">
        <span className="text-sm font-medium">Text Comparison</span>
        <span className="text-xs text-muted-foreground ml-2">
          {differences.length} differences found
        </span>
      </div>
      <div className="flex-1 overflow-auto p-4 space-y-2">
        {differences.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground">No text differences found</p>
          </div>
        ) : (
          differences.map((diff, i) => (
            <div
              key={diff.id}
              className={cn(
                "border rounded-lg p-3 text-sm transition-colors cursor-pointer",
                i === currentIndex
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-muted-foreground/50",
                diff.severity === "added" && "border-l-4 border-l-green-500",
                diff.severity === "removed" && "border-l-4 border-l-red-500",
                diff.severity === "modified" && "border-l-4 border-l-amber-500"
              )}
            >
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-xs font-medium",
                    diff.severity === "added" && "bg-green-100 text-green-700",
                    diff.severity === "removed" && "bg-red-100 text-red-700",
                    diff.severity === "modified" && "bg-amber-100 text-amber-700"
                  )}
                >
                  {diff.severity.toUpperCase()}
                </span>
                <span className="text-xs text-muted-foreground">
                  Page {diff.pageNumber} · {diff.category}
                </span>
              </div>
              <p className="text-sm">{diff.description}</p>
              {diff.textDiff && (
                <div className="mt-2 text-xs space-y-1">
                  {diff.textDiff.originalText && (
                    <div className="bg-red-50 text-red-800 p-2 rounded font-mono">
                      - {diff.textDiff.originalText.slice(0, 200)}
                    </div>
                  )}
                  {diff.textDiff.revisedText && (
                    <div className="bg-green-50 text-green-800 p-2 rounded font-mono">
                      + {diff.textDiff.revisedText.slice(0, 200)}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
