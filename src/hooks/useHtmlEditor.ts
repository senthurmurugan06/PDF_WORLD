// ============================================================
// HTML to PDF - Editor Hook
// ============================================================

import { useCallback } from "react"
import { useHtmlToPdfStore } from "@/store/htmlToPdfStore"

export function useHtmlEditor() {
  const htmlContent = useHtmlToPdfStore((s) => s.htmlContent)
  const cssContent = useHtmlToPdfStore((s) => s.cssContent)
  const jsContent = useHtmlToPdfStore((s) => s.jsContent)
  const setHtmlContent = useHtmlToPdfStore((s) => s.actions.setHtmlContent)
  const setCssContent = useHtmlToPdfStore((s) => s.actions.setCssContent)
  const setJsContent = useHtmlToPdfStore((s) => s.actions.setJsContent)
  const loadHtmlFile = useHtmlToPdfStore((s) => s.actions.loadHtmlFile)
  const editorFontSize = useHtmlToPdfStore((s) => s.editorFontSize)
  const editorTabSize = useHtmlToPdfStore((s) => s.editorTabSize)
  const editorWordWrap = useHtmlToPdfStore((s) => s.editorWordWrap)

  const openHtmlPicker = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".html,.htm"
    input.multiple = true
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files
      if (files) {
        Array.from(files).forEach((file) => {
          const reader = new FileReader()
          reader.onload = (ev) => {
            const content = ev.target?.result as string
            if (content) loadHtmlFile(content, file.name)
          }
          reader.readAsText(file)
        })
      }
    }
    input.click()
  }, [loadHtmlFile])

  const openCssPicker = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".css"
    input.multiple = true
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files
      if (files) {
        Array.from(files).forEach((file) => {
          const reader = new FileReader()
          reader.onload = (ev) => {
            const content = ev.target?.result as string
            if (content) setCssContent(content)
          }
          reader.readAsText(file)
        })
      }
    }
    input.click()
  }, [setCssContent])

  const openJsPicker = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".js"
    input.multiple = true
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files
      if (files) {
        Array.from(files).forEach((file) => {
          const reader = new FileReader()
          reader.onload = (ev) => {
            const content = ev.target?.result as string
            if (content) setJsContent(content)
          }
          reader.readAsText(file)
        })
      }
    }
    input.click()
  }, [setJsContent])

  const openZipPicker = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".zip"
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return

      const JSZip = (await import("jszip")).default
      const arrayBuffer = await file.arrayBuffer()
      const zip = await JSZip.loadAsync(arrayBuffer)

      const files = new Map<string, string>()
      for (const [path, entry] of Object.entries(zip.files)) {
        if (!entry.dir) {
          const content = await entry.async("string")
          files.set(path, content)
        }
      }

      useHtmlToPdfStore.getState().actions.loadZipContent(files)
    }
    input.click()
  }, [])

  const pasteHtml = useCallback(() => {
    navigator.clipboard.readText().then((text) => {
      if (text) setHtmlContent(text)
    }).catch(() => {
      // Clipboard access denied
    })
  }, [setHtmlContent])

  return {
    htmlContent,
    cssContent,
    jsContent,
    setHtmlContent,
    setCssContent,
    setJsContent,
    editorFontSize,
    editorTabSize,
    editorWordWrap,
    openHtmlPicker,
    openCssPicker,
    openJsPicker,
    openZipPicker,
    pasteHtml,
  }
}
