// ============================================================
// HTML to PDF - Main Workspace
// ============================================================

import { useEffect, useRef } from "react"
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

  // Load the upload-screen selection exactly once per selection;
  // a new selection replaces the previous project instead of
  // appending to it (cancel/revisit must not duplicate files).
  const loadedSignatureRef = useRef<string>("")
  useEffect(() => {
    const htmlFiles = files.filter(
      (file) => file.name.endsWith(".html") || file.name.endsWith(".htm"),
    )
    if (htmlFiles.length === 0) return
    const signature = htmlFiles.map((f) => `${f.name}::${f.size}`).join("|")
    if (loadedSignatureRef.current === signature) return
    const existingNames = useHtmlToPdfStore.getState().projectFiles.map((f) => f.name)
    const alreadyLoaded =
      existingNames.length === htmlFiles.length &&
      htmlFiles.every((f) => existingNames.includes(f.name))
    loadedSignatureRef.current = signature
    if (alreadyLoaded) return
    useHtmlToPdfStore.getState().actions.clearProject()
    htmlFiles.forEach((file) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result as string
        if (content) loadHtmlFile(content, file.name)
      }
      reader.readAsText(file)
    })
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
