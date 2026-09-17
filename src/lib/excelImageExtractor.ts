// ============================================================
// Excel Image Extraction Engine
// Extracts images from Excel files using SheetJS
// ============================================================

import * as XLSX from "xlsx"

export interface ExcelImage {
  readonly sheetName: string
  readonly row: number
  readonly col: number
  readonly width: number
  readonly height: number
  readonly dataUrl: string
  readonly type: string
}

/**
 * Extracts images from an Excel workbook
 * Note: SheetJS community edition has limited image support
 * This extracts what's available via the JS API
 */
export async function extractExcelImages(
  file: File
): Promise<readonly ExcelImage[]> {
  const images: ExcelImage[] = []

  try {
    const arrayBuffer = await file.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer, {
      type: "array",
      cellStyles: true,
      cellDates: true,
    })

    // SheetJS community edition doesn't directly expose images
    // We'll extract images from the raw workbook structure if available
    const wb = workbook as any

    // Check if workbook has images property (some versions)
    if (wb.Images || wb.images) {
      const imageList = wb.Images || wb.images
      if (Array.isArray(imageList)) {
        for (const img of imageList) {
          if (img.data) {
            images.push({
              sheetName: img.sheet || workbook.SheetNames[0] || "",
              row: img.row || 0,
              col: img.col || 0,
              width: img.width || 100,
              height: img.height || 100,
              dataUrl: `data:image/${img.type || "png"};base64,${img.data}`,
              type: img.type || "png",
            })
          }
        }
      }
    }

    // Alternative: Check for embedded objects in sheet metadata
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName]
      if (sheet) {
        // Check for drawing references
        const drawings = sheet["!drawings"]
        if (drawings && Array.isArray(drawings)) {
          for (const drawing of drawings) {
            if (drawing.data) {
              images.push({
                sheetName,
                row: drawing.row || 0,
                col: drawing.col || 0,
                width: drawing.width || 100,
                height: drawing.height || 100,
                dataUrl: `data:image/${drawing.type || "png"};base64,${drawing.data}`,
                type: drawing.type || "png",
              })
            }
          }
        }
      }
    }
  } catch (error) {
    console.warn("Failed to extract images from Excel:", error)
  }

  return images
}

/**
 * Creates a placeholder image for charts
 * In a production environment, you would use a charting library
 * to render charts as images
 */
export function createChartPlaceholder(
  chartType: string,
  width: number,
  height: number
): string {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) return ""

  // Draw placeholder background
  ctx.fillStyle = "#f8f9fa"
  ctx.fillRect(0, 0, width, height)

  // Draw border
  ctx.strokeStyle = "#dee2e6"
  ctx.lineWidth = 1
  ctx.strokeRect(0, 0, width, height)

  // Draw chart icon
  ctx.fillStyle = "#6c757d"
  ctx.font = "14px Arial"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"

  // Draw chart type icon
  switch (chartType.toLowerCase()) {
    case "bar":
    case "column":
      // Draw bar chart icon
      const barWidth = width / 8
      const bars = [0.3, 0.6, 0.8, 0.5, 0.9, 0.4, 0.7]
      bars.forEach((h, i) => {
        const x = (i + 1) * (width / (bars.length + 1)) - barWidth / 2
        const barHeight = h * (height - 40)
        ctx.fillStyle = "#4a90d9"
        ctx.fillRect(x, height - 20 - barHeight, barWidth, barHeight)
      })
      break

    case "line":
      // Draw line chart icon
      ctx.strokeStyle = "#4a90d9"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(10, height - 20)
      for (let i = 0; i < 7; i++) {
        const x = (i + 1) * (width / 8)
        const y = height - 20 - Math.random() * (height - 40)
        ctx.lineTo(x, y)
      }
      ctx.stroke()
      break

    case "pie":
      // Draw pie chart icon
      const centerX = width / 2
      const centerY = height / 2
      const radius = Math.min(width, height) / 3
      const colors = ["#4a90d9", "#e74c3c", "#2ecc71", "#f39c12"]
      colors.forEach((color, i) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.moveTo(centerX, centerY)
        ctx.arc(centerX, centerY, radius, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2)
        ctx.closePath()
        ctx.fill()
      })
      break

    default:
      ctx.fillText("Chart", width / 2, height / 2)
  }

  return canvas.toDataURL("image/png")
}
