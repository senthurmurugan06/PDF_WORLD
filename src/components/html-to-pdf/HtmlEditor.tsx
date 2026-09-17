// ============================================================
// HTML to PDF - Code Editor (Center Left)
// ============================================================

import { useRef, useCallback, useState } from "react"
import { Code2 } from "lucide-react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useHtmlEditor } from "@/hooks/useHtmlEditor"

export default function HtmlEditor() {
  const {
    htmlContent,
    cssContent,
    jsContent,
    setHtmlContent,
    setCssContent,
    setJsContent,
    editorFontSize,
  } = useHtmlEditor()

  const [activeTab, setActiveTab] = useState<"html" | "css" | "js">("html")
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const content = activeTab === "html" ? htmlContent : activeTab === "css" ? cssContent : jsContent
  const setter = activeTab === "html" ? setHtmlContent : activeTab === "css" ? setCssContent : setJsContent

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault()
      const ta = e.currentTarget
      const start = ta.selectionStart
      const end = ta.selectionEnd
      const value = ta.value
      const newValue = value.substring(0, start) + "  " + value.substring(end)
      setter(newValue)
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2
      })
    }
  }, [setter])

  return (
    <div className="flex flex-col h-full border-r border-border bg-card">
      {/* Tab Bar */}
      <div className="flex items-center border-b border-border px-2">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "html" | "css" | "js")}>
          <TabsList className="h-8">
            <TabsTrigger value="html" className="text-xs h-6 px-3">
              <Code2 className="h-3 w-3 mr-1" />
              HTML
            </TabsTrigger>
            <TabsTrigger value="css" className="text-xs h-6 px-3">
              CSS
              {cssContent && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-blue-500" />}
            </TabsTrigger>
            <TabsTrigger value="js" className="text-xs h-6 px-3">
              JS
              {jsContent && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-yellow-500" />}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Editor */}
      <div className="flex-1 relative overflow-hidden">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setter(e.target.value)}
          onKeyDown={handleKeyDown}
          className="w-full h-full p-4 bg-background text-foreground font-mono resize-none focus:outline-none"
          style={{ fontSize: `${editorFontSize}px`, lineHeight: 1.5, tabSize: 2 }}
          spellCheck={false}
          placeholder={`Paste or type your ${activeTab.toUpperCase()} code here...`}
        />
      </div>

      {/* Status Bar */}
      <div className="flex items-center justify-between border-t border-border px-3 py-1 text-[10px] text-muted-foreground">
        <span>{content.split("\n").length} lines</span>
        <span>{activeTab.toUpperCase()}</span>
      </div>
    </div>
  )
}
