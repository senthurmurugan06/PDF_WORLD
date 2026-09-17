// ============================================================
// HTML to PDF - Main Workspace
// ============================================================

import { useEffect } from "react"
import HtmlToolbar from "./HtmlToolbar"
import HtmlLeftSidebar from "./HtmlLeftSidebar"
import HtmlEditor from "./HtmlEditor"
import HtmlPreviewArea from "./HtmlPreviewArea"
import HtmlRightSidebar from "./HtmlRightSidebar"
import HtmlConversionProgress from "./HtmlConversionProgress"
import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"

interface HtmlToPdfWorkspaceProps {
  files: readonly File[]
  onCancel: () => void
}

export default function HtmlToPdfWorkspace({ files, onCancel }: HtmlToPdfWorkspaceProps) {
  const showSettings = useHtmlToPdfStore((s) => s.showSettings)
  const loadHtmlFile = useHtmlToPdfStore((s) => s.actions.loadHtmlFile)
  const startConversion = useHtmlToPdfStore((s) => s.actions.startConversion)

  // Process initial files from ToolTemplate
  useEffect(() => {
    if (files.length > 0) {
      files.forEach((file) => {
        if (file.name.endsWith(".html") || file.name.endsWith(".htm")) {
          const reader = new FileReader()
          reader.onload = (e) => {
            const content = e.target?.result as string
            if (content) loadHtmlFile(content, file.name)
          }
          reader.readAsText(file)
        }
      })
    }
  }, [files, loadHtmlFile])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "Enter") {
          e.preventDefault()
          startConversion()
        }
      }
      if (e.key === "Escape") {
        onCancel()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onCancel, startConversion])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* Top Toolbar */}
      <HtmlToolbar />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <HtmlLeftSidebar />

        {/* Center: Editor + Preview */}
        <div className="flex-1 flex overflow-hidden">
          <div className="w-1/2 min-w-0">
            <HtmlEditor />
          </div>
          <div className="w-1/2 min-w-0">
            <HtmlPreviewArea />
          </div>
        </div>

        {/* Right Sidebar - Settings */}
        {showSettings && <HtmlRightSidebar />}
      </div>

      {/* Bottom - Conversion Progress */}
      <HtmlConversionProgress />
    </div>
  )
}
