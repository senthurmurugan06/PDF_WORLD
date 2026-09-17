// ============================================================
// HTML to PDF - HTML Utilities
// ============================================================

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match ? match[1].trim() : "Untitled"
}

export function extractCss(html: string): string {
  const styles: string[] = []
  const regex = /<style[^>]*>([\s\S]*?)<\/style>/gi
  let match
  while ((match = regex.exec(html)) !== null) {
    styles.push(match[1])
  }
  return styles.join("\n")
}

export function extractScripts(html: string): string {
  const scripts: string[] = []
  const regex = /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi
  let match
  while ((match = regex.exec(html)) !== null) {
    scripts.push(match[1])
  }
  return scripts.join("\n")
}

export function extractImages(html: string): readonly string[] {
  const images: string[] = []
  const regex = /<img[^>]+src=["']([^"']+)["']/gi
  let match
  while ((match = regex.exec(html)) !== null) {
    if (!match[1].startsWith("data:")) {
      images.push(match[1])
    }
  }
  return images
}

export function generateFullHtml(htmlContent: string, cssContent?: string, jsContent?: string): string {
  const hasDoctype = htmlContent.trim().toLowerCase().startsWith("<!doctype")
  const hasHtmlTag = htmlContent.includes("<html")

  if (hasDoctype || hasHtmlTag) {
    // Inject CSS/JS into existing HTML
    let result = htmlContent
    if (cssContent) {
      const styleTag = `<style>\n${cssContent}\n</style>`
      if (result.includes("</head>")) {
        result = result.replace("</head>", `${styleTag}\n</head>`)
      } else {
        result = `${styleTag}\n${result}`
      }
    }
    if (jsContent) {
      const scriptTag = `<script>\n${jsContent}\n</script>`
      if (result.includes("</body>")) {
        result = result.replace("</body>", `${scriptTag}\n</body>`)
      } else {
        result = `${result}\n${scriptTag}`
      }
    }
    return result
  }

  // Wrap bare HTML in full document
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${cssContent ? `<style>\n${cssContent}\n</style>` : ""}
</head>
<body>
${htmlContent}
${jsContent ? `<script>\n${jsContent}\n</script>` : ""}
</body>
</html>`
}

export function sanitizeHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/on\w+="[^"]*"/gi, "")
    .replace(/on\w+='[^']*'/gi, "")
}

export function getDocumentHeight(html: string): number {
  const match = html.match(/height\s*[:=]\s*["']?(\d+)/i)
  return match ? parseInt(match[1], 10) : 0
}

export function generateId(): string {
  return `html_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}
