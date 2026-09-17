// ============================================================
// HTML to PDF - Live Preview (Center Right)
// ============================================================

import { useEffect, useRef } from "react"
import { Monitor, Laptop, Tablet, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"
import { RESPONSIVE_PRESETS } from "@/types/html"
import { generateFullHtml } from "@/lib/htmlUtils"

export default function HtmlPreviewArea() {
  const htmlContent = useHtmlToPdfStore((s) => s.htmlContent)
  const cssContent = useHtmlToPdfStore((s) => s.cssContent)
  const jsContent = useHtmlToPdfStore((s) => s.jsContent)
  const previewWidth = useHtmlToPdfStore((s) => s.previewWidth)
  const previewHeight = useHtmlToPdfStore((s) => s.previewHeight)
  const setPreviewSize = useHtmlToPdfStore((s) => s.actions.setPreviewSize)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const fullHtml = generateFullHtml(htmlContent, cssContent || undefined, jsContent || undefined)

    let iframe = containerRef.current.querySelector("iframe")
    if (!iframe) {
      iframe = document.createElement("iframe")
      iframe.style.width = "100%"
      iframe.style.height = "100%"
      iframe.style.border = "none"
      iframe.style.background = "white"
      containerRef.current.innerHTML = ""
      containerRef.current.appendChild(iframe)
    }

    const doc = iframe.contentDocument || iframe.contentWindow?.document
    if (doc) {
      doc.open()
      doc.write(fullHtml)
      doc.close()
    }
  }, [htmlContent, cssContent, jsContent])

  const icons = [
    { preset: RESPONSIVE_PRESETS[0], icon: Monitor, label: "Desktop" },
    { preset: RESPONSIVE_PRESETS[1], icon: Laptop, label: "Laptop" },
    { preset: RESPONSIVE_PRESETS[2], icon: Tablet, label: "Tablet" },
    { preset: RESPONSIVE_PRESETS[3], icon: Smartphone, label: "Mobile" },
  ]

  return (
    <div className="flex-1 flex flex-col bg-muted/30 overflow-hidden">
      {/* Responsive Bar */}
      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-border bg-card">
        {icons.map(({ preset, icon: Icon, label }) => (
          <Button
            key={label}
            variant={previewWidth === preset.width ? "secondary" : "ghost"}
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setPreviewSize(preset.width, preset.height)}
            title={`${label} (${preset.width}×${preset.height})`}
          >
            <Icon className="h-3.5 w-3.5" />
          </Button>
        ))}
        <span className="text-[10px] text-muted-foreground ml-2">
          {previewWidth} × {previewHeight}
        </span>
      </div>

      {/* Preview */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-auto">
        <div
          className="bg-white shadow-lg rounded border overflow-hidden"
          style={{ width: `${Math.min(previewWidth, 900)}px`, height: `${Math.min(previewHeight, 600)}px` }}
        >
          <div ref={containerRef} className="w-full h-full" />
        </div>
      </div>
    </div>
  )
}
