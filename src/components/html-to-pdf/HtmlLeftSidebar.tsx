// ============================================================
// HTML to PDF - Left Sidebar (Project Files)
// ============================================================


import {
  FileCode,
  FileImage,
  File,
  X,
  Globe,
  Code2,
  Palette,
  Braces,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"
import { useHtmlEditor } from "@/hooks/useHtmlEditor"
import { formatFileSize } from "@/lib/htmlUtils"

function getFileIcon(type: string) {
  switch (type) {
    case "html": return <FileCode className="h-4 w-4 text-orange-500" />
    case "css": return <Palette className="h-4 w-4 text-blue-500" />
    case "js": return <Braces className="h-4 w-4 text-yellow-500" />
    case "image": return <FileImage className="h-4 w-4 text-green-500" />
    default: return <File className="h-4 w-4 text-gray-500" />
  }
}

export default function HtmlLeftSidebar() {
  const projectFiles = useHtmlToPdfStore((s) => s.projectFiles)
  const sourceUrl = useHtmlToPdfStore((s) => s.sourceUrl)
  const removeProjectFile = useHtmlToPdfStore((s) => s.actions.removeProjectFile)
  const { openHtmlPicker, openCssPicker, openJsPicker } = useHtmlEditor()

  const htmlFiles = projectFiles.filter((f) => f.type === "html")
  const cssFiles = projectFiles.filter((f) => f.type === "css")
  const jsFiles = projectFiles.filter((f) => f.type === "js")
  const otherFiles = projectFiles.filter((f) => !["html", "css", "js"].includes(f.type))

  return (
    <div className="w-56 border-r border-border bg-card flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-border">
        <h3 className="text-sm font-medium mb-2">Project Files</h3>
        <div className="flex flex-wrap gap-1">
          <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={openHtmlPicker}>
            + HTML
          </Button>
          <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={openCssPicker}>
            + CSS
          </Button>
          <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={openJsPicker}>
            + JS
          </Button>
        </div>
      </div>

      {/* Source URL */}
      {sourceUrl && (
        <div className="p-2 border-b border-border">
          <div className="flex items-center gap-2 text-xs">
            <Globe className="h-3.5 w-3.5 text-blue-500 shrink-0" />
            <span className="truncate text-muted-foreground" title={sourceUrl}>
              {new URL(sourceUrl).hostname}
            </span>
          </div>
        </div>
      )}

      {/* File List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {projectFiles.length === 0 && !sourceUrl && (
          <div className="text-center py-6 text-muted-foreground text-xs">
            <Code2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>No files loaded.</p>
            <p className="mt-1">Open HTML files or start typing in the editor.</p>
          </div>
        )}

        {htmlFiles.length > 0 && (
          <div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-1 px-1">
              <FileCode className="h-3 w-3" />
              <span>HTML ({htmlFiles.length})</span>
            </div>
            {htmlFiles.map((file) => (
              <div key={file.id} className="flex items-center gap-2 px-2 py-1 rounded text-xs hover:bg-muted group">
                {getFileIcon(file.type)}
                <span className="truncate flex-1">{file.name}</span>
                <span className="text-[10px] text-muted-foreground shrink-0">{formatFileSize(file.size)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 shrink-0"
                  onClick={() => removeProjectFile(file.id)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {cssFiles.length > 0 && (
          <div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-1 px-1">
              <Palette className="h-3 w-3" />
              <span>CSS ({cssFiles.length})</span>
            </div>
            {cssFiles.map((file) => (
              <div key={file.id} className="flex items-center gap-2 px-2 py-1 rounded text-xs hover:bg-muted group">
                {getFileIcon(file.type)}
                <span className="truncate flex-1">{file.name}</span>
                <span className="text-[10px] text-muted-foreground shrink-0">{formatFileSize(file.size)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 shrink-0"
                  onClick={() => removeProjectFile(file.id)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {jsFiles.length > 0 && (
          <div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-1 px-1">
              <Braces className="h-3 w-3" />
              <span>JavaScript ({jsFiles.length})</span>
            </div>
            {jsFiles.map((file) => (
              <div key={file.id} className="flex items-center gap-2 px-2 py-1 rounded text-xs hover:bg-muted group">
                {getFileIcon(file.type)}
                <span className="truncate flex-1">{file.name}</span>
                <span className="text-[10px] text-muted-foreground shrink-0">{formatFileSize(file.size)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 shrink-0"
                  onClick={() => removeProjectFile(file.id)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {otherFiles.length > 0 && (
          <div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-1 px-1">
              <File className="h-3 w-3" />
              <span>Assets ({otherFiles.length})</span>
            </div>
            {otherFiles.map((file) => (
              <div key={file.id} className="flex items-center gap-2 px-2 py-1 rounded text-xs hover:bg-muted group">
                {getFileIcon(file.type)}
                <span className="truncate flex-1">{file.name}</span>
                <span className="text-[10px] text-muted-foreground shrink-0">{formatFileSize(file.size)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 shrink-0"
                  onClick={() => removeProjectFile(file.id)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
