// ============================================================
// HTML to PDF - HTML Parser
// ============================================================
// Parses HTML files and extracts structure for the sidebar.

import type { ProjectFile, ProjectFileType } from "@/types/html"

function classifyFile(filename: string): ProjectFileType {
  const ext = filename.split(".").pop()?.toLowerCase()
  if (["html", "htm"].includes(ext || "")) return "html"
  if (ext === "css") return "css"
  if (ext === "js") return "js"
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext || "")) return "image"
  return "other"
}

export function parseHtmlContent(content: string, filename: string): ProjectFile {
  return {
    id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    name: filename,
    type: classifyFile(filename),
    content,
    size: new Blob([content]).size,
  }
}

export function extractLinkedFiles(html: string): readonly { href: string; type: string }[] {
  const links: { href: string; type: string }[] = []

  // CSS links
  const cssRegex = /<link[^>]+href=["']([^"']+\.css[^"']*)["']/gi
  let match
  while ((match = cssRegex.exec(html)) !== null) {
    links.push({ href: match[1], type: "css" })
  }

  // JS scripts
  const jsRegex = /<script[^>]+src=["']([^"']+\.js[^"']*)["']/gi
  while ((match = jsRegex.exec(html)) !== null) {
    links.push({ href: match[1], type: "js" })
  }

  // Images
  const imgRegex = /<img[^>]+src=["']([^"']+\.(png|jpe?g|gif|webp|svg)[^"']*)["']/gi
  while ((match = imgRegex.exec(html)) !== null) {
    links.push({ href: match[1], type: "image" })
  }

  return links
}

export function countElements(html: string): { tags: number; attributes: number } {
  const tagMatches = html.match(/<[a-zA-Z][^>]*>/g)
  const tags = tagMatches ? tagMatches.length : 0
  const attrMatches = html.match(/\s[a-zA-Z-]+=/g)
  const attributes = attrMatches ? attrMatches.length : 0
  return { tags, attributes }
}

export function getHtmlStats(html: string): {
  title: string
  elementCount: number
  hasStyles: boolean
  hasScripts: boolean
  hasImages: boolean
  lineCount: number
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const { tags } = countElements(html)

  return {
    title: titleMatch ? titleMatch[1].trim() : "Untitled",
    elementCount: tags,
    hasStyles: /<style/i.test(html) || /<link[^>]+stylesheet/i.test(html),
    hasScripts: /<script/i.test(html),
    hasImages: /<img/i.test(html),
    lineCount: html.split("\n").length,
  }
}
