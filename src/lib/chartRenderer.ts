// ============================================================
// Chart Renderer - Renders Excel charts as images for PDF
// ============================================================

import type { CellData } from "./excelUtils"

export interface ChartData {
  readonly type: "bar" | "line" | "pie" | "scatter" | "area"
  readonly title?: string
  readonly series: ChartSeries[]
  readonly categories?: string[]
  readonly xAxisLabel?: string
  readonly yAxisLabel?: string
  readonly width?: number
  readonly height?: number
}

export interface ChartSeries {
  readonly name: string
  readonly data: number[]
  readonly color?: string
  readonly type?: "bar" | "line"
}

const CHART_COLORS = [
  "#4472C4", // Blue
  "#ED7D31", // Orange
  "#A5A5A5", // Gray
  "#FFC000", // Yellow
  "#5B9BD5", // Light Blue
  "#70AD47", // Green
  "#264478", // Dark Blue
  "#9B57A0", // Purple
  "#636363", // Dark Gray
  "#EB7E30", // Orange-Red
]

/**
 * Parse color string to RGB values
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result
    ? {
        r: parseInt(result[1], 16) / 255,
        g: parseInt(result[2], 16) / 255,
        b: parseInt(result[3], 16) / 255,
      }
    : { r: 0.27, g: 0.45, b: 0.77 }
}

/**
 * Render chart to Canvas and return data URL
 */
export function renderChartToImage(
  chartData: ChartData,
  width: number = 400,
  height: number = 300
): string {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")

  if (!ctx) {
    return createPlaceholderImage(chartData, width, height)
  }

  // Clear canvas
  ctx.fillStyle = "#FFFFFF"
  ctx.fillRect(0, 0, width, height)

  // Draw chart based on type
  switch (chartData.type) {
    case "bar":
      drawBarChart(ctx, chartData, width, height)
      break
    case "line":
      drawLineChart(ctx, chartData, width, height)
      break
    case "pie":
      drawPieChart(ctx, chartData, width, height)
      break
    case "scatter":
      drawScatterChart(ctx, chartData, width, height)
      break
    case "area":
      drawAreaChart(ctx, chartData, width, height)
      break
    default:
      drawBarChart(ctx, chartData, width, height)
  }

  // Draw title
  if (chartData.title) {
    ctx.fillStyle = "#333333"
    ctx.font = "bold 14px Arial"
    ctx.textAlign = "center"
    ctx.fillText(chartData.title, width / 2, 20)
  }

  return canvas.toDataURL("image/png")
}

function drawBarChart(
  ctx: CanvasRenderingContext2D,
  data: ChartData,
  width: number,
  height: number
): void {
  const padding = { top: 40, right: 20, bottom: 40, left: 50 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  // Find max value
  const maxValue = Math.max(
    ...data.series.flatMap((s) => s.data),
    1
  )

  // Draw axes
  ctx.strokeStyle = "#000000"
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padding.left, padding.top)
  ctx.lineTo(padding.left, height - padding.bottom)
  ctx.lineTo(width - padding.right, height - padding.bottom)
  ctx.stroke()

  // Draw bars
  const barWidth = chartWidth / (data.categories?.length || data.series[0]?.data.length || 1)
  const groupWidth = barWidth * 0.8
  const seriesCount = data.series.length
  const seriesWidth = groupWidth / seriesCount

  const categories = data.categories || data.series[0]?.data.map((_, i) => String(i + 1)) || []

  data.series.forEach((series, si) => {
    const color = hexToRgb(series.color || CHART_COLORS[si % CHART_COLORS.length])

    series.data.forEach((value, i) => {
      const barHeight = (value / maxValue) * chartHeight
      const x = padding.left + i * barWidth + (barWidth - groupWidth) / 2 + si * seriesWidth
      const y = height - padding.bottom - barHeight

      ctx.fillStyle = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`
      ctx.fillRect(x, y, seriesWidth - 1, barHeight)
    })
  })

  // Draw category labels
  ctx.fillStyle = "#333333"
  ctx.font = "10px Arial"
  ctx.textAlign = "center"

  categories.forEach((label, i) => {
    const x = padding.left + i * barWidth + barWidth / 2
    ctx.fillText(label, x, height - padding.bottom + 15)
  })
}

function drawLineChart(
  ctx: CanvasRenderingContext2D,
  data: ChartData,
  width: number,
  height: number
): void {
  const padding = { top: 40, right: 20, bottom: 40, left: 50 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const maxValue = Math.max(...data.series.flatMap((s) => s.data), 1)

  // Draw axes
  ctx.strokeStyle = "#000000"
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padding.left, padding.top)
  ctx.lineTo(padding.left, height - padding.bottom)
  ctx.lineTo(width - padding.right, height - padding.bottom)
  ctx.stroke()

  // Draw lines
  const categories = data.categories || data.series[0]?.data.map((_, i) => String(i + 1)) || []
  const stepX = chartWidth / (categories.length - 1 || 1)

  data.series.forEach((series, si) => {
    const color = hexToRgb(series.color || CHART_COLORS[si % CHART_COLORS.length])
    ctx.strokeStyle = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`
    ctx.lineWidth = 2

    ctx.beginPath()
    series.data.forEach((value, i) => {
      const x = padding.left + i * stepX
      const y = height - padding.bottom - (value / maxValue) * chartHeight
      if (i === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })
    ctx.stroke()

    // Draw data points
    series.data.forEach((value, i) => {
      const x = padding.left + i * stepX
      const y = height - padding.bottom - (value / maxValue) * chartHeight
      ctx.fillStyle = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`
      ctx.beginPath()
      ctx.arc(x, y, 3, 0, Math.PI * 2)
      ctx.fill()
    })
  })

  // Draw category labels
  ctx.fillStyle = "#333333"
  ctx.font = "10px Arial"
  ctx.textAlign = "center"
  categories.forEach((label, i) => {
    const x = padding.left + i * stepX
    ctx.fillText(label, x, height - padding.bottom + 15)
  })
}

function drawPieChart(
  ctx: CanvasRenderingContext2D,
  data: ChartData,
  width: number,
  height: number
): void {
  const centerX = width / 2
  const centerY = height / 2 + 10
  const radius = Math.min(width, height) / 2 - 40

  const values = data.series[0]?.data || []
  const total = values.reduce((a, b) => a + b, 0) || 1

  let startAngle = -Math.PI / 2

  values.forEach((value, i) => {
    const sliceAngle = (value / total) * Math.PI * 2
    const color = hexToRgb(data.series[0]?.color || CHART_COLORS[i % CHART_COLORS.length])

    ctx.fillStyle = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`
    ctx.beginPath()
    ctx.moveTo(centerX, centerY)
    ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle)
    ctx.closePath()
    ctx.fill()

    // Draw slice border
    ctx.strokeStyle = "#FFFFFF"
    ctx.lineWidth = 2
    ctx.stroke()

    startAngle += sliceAngle
  })

  // Draw category labels
  const categories = data.categories || values.map((_, i) => String(i + 1))
  ctx.fillStyle = "#333333"
  ctx.font = "10px Arial"
  ctx.textAlign = "left"

  let labelY = height - 20
  categories.slice(0, 5).forEach((label, i) => {
    const color = hexToRgb(CHART_COLORS[i % CHART_COLORS.length])
    ctx.fillStyle = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`
    ctx.fillRect(10, labelY - 8, 10, 10)
    ctx.fillStyle = "#333333"
    ctx.fillText(label, 25, labelY)
    labelY += 15
  })
}

function drawScatterChart(
  ctx: CanvasRenderingContext2D,
  data: ChartData,
  width: number,
  height: number
): void {
  const padding = { top: 40, right: 20, bottom: 40, left: 50 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const maxValue = Math.max(...data.series.flatMap((s) => s.data), 1)

  // Draw axes
  ctx.strokeStyle = "#000000"
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padding.left, padding.top)
  ctx.lineTo(padding.left, height - padding.bottom)
  ctx.lineTo(width - padding.right, height - padding.bottom)
  ctx.stroke()

  // Draw scatter points
  const stepX = chartWidth / (data.series[0]?.data.length - 1 || 1)

  data.series.forEach((series, si) => {
    const color = hexToRgb(series.color || CHART_COLORS[si % CHART_COLORS.length])

    series.data.forEach((value, i) => {
      const x = padding.left + i * stepX
      const y = height - padding.bottom - (value / maxValue) * chartHeight

      ctx.fillStyle = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
    })
  })
}

function drawAreaChart(
  ctx: CanvasRenderingContext2D,
  data: ChartData,
  width: number,
  height: number
): void {
  const padding = { top: 40, right: 20, bottom: 40, left: 50 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const maxValue = Math.max(...data.series.flatMap((s) => s.data), 1)

  // Draw axes
  ctx.strokeStyle = "#000000"
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padding.left, padding.top)
  ctx.lineTo(padding.left, height - padding.bottom)
  ctx.lineTo(width - padding.right, height - padding.bottom)
  ctx.stroke()

  // Draw areas
  const categories = data.categories || data.series[0]?.data.map((_, i) => String(i + 1)) || []
  const stepX = chartWidth / (categories.length - 1 || 1)

  data.series.forEach((series, si) => {
    const color = hexToRgb(series.color || CHART_COLORS[si % CHART_COLORS.length])

    // Fill area
    ctx.fillStyle = `rgba(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}, 0.3)`
    ctx.beginPath()
    ctx.moveTo(padding.left, height - padding.bottom)

    series.data.forEach((value, i) => {
      const x = padding.left + i * stepX
      const y = height - padding.bottom - (value / maxValue) * chartHeight
      ctx.lineTo(x, y)
    })

    ctx.lineTo(padding.left + (categories.length - 1) * stepX, height - padding.bottom)
    ctx.closePath()
    ctx.fill()

    // Draw line
    ctx.strokeStyle = `rgb(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)})`
    ctx.lineWidth = 2
    ctx.beginPath()
    series.data.forEach((value, i) => {
      const x = padding.left + i * stepX
      const y = height - padding.bottom - (value / maxValue) * chartHeight
      if (i === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })
    ctx.stroke()
  })

  // Draw category labels
  ctx.fillStyle = "#333333"
  ctx.font = "10px Arial"
  ctx.textAlign = "center"
  categories.forEach((label, i) => {
    const x = padding.left + i * stepX
    ctx.fillText(label, x, height - padding.bottom + 15)
  })
}

function createPlaceholderImage(
  data: ChartData,
  width: number,
  height: number
): string {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")

  if (!ctx) {
    return ""
  }

  // Draw background
  ctx.fillStyle = "#F5F5F5"
  ctx.fillRect(0, 0, width, height)

  // Draw border
  ctx.strokeStyle = "#CCCCCC"
  ctx.lineWidth = 1
  ctx.strokeRect(0, 0, width, height)

  // Draw text
  ctx.fillStyle = "#666666"
  ctx.font = "14px Arial"
  ctx.textAlign = "center"
  ctx.fillText(data.type.toUpperCase() + " CHART", width / 2, height / 2 - 10)
  ctx.font = "12px Arial"
  ctx.fillText(data.title || "", width / 2, height / 2 + 15)

  return canvas.toDataURL("image/png")
}

/**
 * Extract chart data from worksheet cells
 */
export function extractChartDataFromCells(
  _cells: Map<string, CellData>,
  _chartRange?: string
): ChartData | null {
  // Simple heuristic: look for data patterns
  // In a real implementation, you would parse Excel chart definitions
  return null
}
