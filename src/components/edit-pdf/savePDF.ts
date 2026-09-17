import { PDFDocument, StandardFonts, rgb, degrees, PDFFont, PDFPage } from "pdf-lib"
import * as fabric from "fabric"
import { downloadBlob } from "@/lib/converters"
import type { PageDescriptor } from "./types"

/**
 * Map a Fabric.js font specification to a pdf-lib StandardFont.
 */
function resolveStandardFont(
  category: string,
  bold: boolean,
  italic: boolean
): StandardFonts {
  if (category === 'times') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic
    if (bold) return StandardFonts.TimesRomanBold
    if (italic) return StandardFonts.TimesRomanItalic
    return StandardFonts.TimesRoman
  }
  if (category === 'courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique
    if (bold) return StandardFonts.CourierBold
    if (italic) return StandardFonts.CourierOblique
    return StandardFonts.Courier
  }
  // Default: Helvetica
  if (bold && italic) return StandardFonts.HelveticaBoldOblique
  if (bold) return StandardFonts.HelveticaBold
  if (italic) return StandardFonts.HelveticaOblique
  return StandardFonts.Helvetica
}

/**
 * Parse a CSS color string to pdf-lib rgb() values.
 */
function parseColorToRgb(colorStr: string): { r: number; g: number; b: number } {
  if (!colorStr) return { r: 0, g: 0, b: 0 }
  
  // Handle rgb(r, g, b)
  const rgbMatch = colorStr.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/)
  if (rgbMatch) {
    return {
      r: parseInt(rgbMatch[1]) / 255,
      g: parseInt(rgbMatch[2]) / 255,
      b: parseInt(rgbMatch[3]) / 255,
    }
  }
  
  // Handle hex
  if (colorStr.startsWith('#')) {
    const hex = colorStr.replace('#', '')
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16) / 255,
        g: parseInt(hex[1] + hex[1], 16) / 255,
        b: parseInt(hex[2] + hex[2], 16) / 255,
      }
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.substring(0, 2), 16) / 255,
        g: parseInt(hex.substring(2, 4), 16) / 255,
        b: parseInt(hex.substring(4, 6), 16) / 255,
      }
    }
  }
  
  return { r: 0, g: 0, b: 0 }
}

/**
 * Convert Fabric.js viewport coordinates (top-left origin, Y-down)
 * to PDF coordinates (bottom-left origin, Y-up).
 */
function viewportToPdfCoords(
  vpX: number,
  vpY: number,
  pageHeight: number
): { x: number; y: number } {
  return {
    x: vpX,
    y: pageHeight - vpY,
  }
}

export async function saveEditedPDF(
  file: File,
  pageCanvases: Record<string, any>,
  pages: PageDescriptor[],
  onProgress?: (progress: number) => void
) {
  const arrayBuffer = await file.arrayBuffer()
  
  // Load original PDF document with pdf-lib to preserve all original assets
  const srcDoc = await PDFDocument.load(arrayBuffer)
  const outPdf = await PDFDocument.create()

  // Pre-embed standard fonts (lazy - only embed if needed)
  const fontCache: Record<string, PDFFont> = {}
  
  const embedFont = async (fontKey: StandardFonts): Promise<PDFFont> => {
    if (!fontCache[fontKey]) {
      fontCache[fontKey] = await outPdf.embedFont(fontKey)
    }
    return fontCache[fontKey]
  }

  for (let idx = 0; idx < pages.length; idx++) {
    const pageDesc = pages[idx]
    onProgress?.((idx) / pages.length * 100)

    let page: PDFPage
    let baseWidth = 595
    let baseHeight = 842

    if (pageDesc.originalPageNum === -1) {
      // Create a blank A4 page
      page = outPdf.addPage([baseWidth, baseHeight])
    } else {
      // Copy the original page object directly from the source PDF (preserves everything)
      const [copiedPage] = await outPdf.copyPages(srcDoc, [pageDesc.originalPageNum - 1])
      page = outPdf.addPage(copiedPage)
      
      const { width, height } = page.getSize()
      baseWidth = width
      baseHeight = height
    }

    // Get page annotations overlay if they exist
    const savedState = pageCanvases[pageDesc.id]

    if (savedState && savedState.objects && savedState.objects.length > 0) {
      const objects = savedState.objects as any[]
      
      // Separate objects into categories
      const pdfTextEdits: any[] = []
      const pdfImageEdits: any[] = []
      const otherObjects: any[] = []
      
      for (const obj of objects) {
        if (obj.id === 'pdf-background') continue
        if (obj.isSearchResult) continue
        
        if (obj.pdfTextEdit) {
          pdfTextEdits.push(obj)
        } else if (obj.pdfImageEdit) {
          pdfImageEdits.push(obj)
        } else {
          otherObjects.push(obj)
        }
      }
      
      // === 1. Process Text Edits (Vector Text) ===
      for (const textObj of pdfTextEdits) {
        const bounds = textObj.pdfOriginalBounds
        const fontInfo = textObj.pdfFontInfo || { category: 'helvetica', bold: false, italic: false }
        
        // Draw a white rectangle to mask the original text
        if (bounds) {
          const maskPos = viewportToPdfCoords(bounds.left, bounds.top, baseHeight)
          page.drawRectangle({
            x: maskPos.x - 1,
            y: maskPos.y - bounds.height - 1,
            width: bounds.width + 2,
            height: bounds.height + 2,
            color: rgb(1, 1, 1), // white
            borderWidth: 0,
          })
        }
        
        // Draw the edited text as true vector text
        const text = textObj.text || ''
        if (text.trim()) {
          const fontSize = textObj.fontSize || 12
          const fontKey = resolveStandardFont(fontInfo.category, fontInfo.bold, fontInfo.italic)
          const pdfFont = await embedFont(fontKey)
          
          const colorValues = parseColorToRgb(textObj.fill || '#000000')
          
          // Calculate position: Fabric.js uses top-left origin with Y-down,
          // PDF uses bottom-left origin with Y-up
          const textX = textObj.left || 0
          const textY = textObj.top || 0
          
          const pdfCoords = viewportToPdfCoords(textX, textY + fontSize, baseHeight)
          
          // Handle rotation if any
          const angle = textObj.angle || 0
          
          try {
            page.drawText(text, {
              x: pdfCoords.x,
              y: pdfCoords.y,
              size: fontSize,
              font: pdfFont,
              color: rgb(colorValues.r, colorValues.g, colorValues.b),
              rotate: angle !== 0 ? degrees(-angle) : undefined,
            })
          } catch (e) {
            // If drawText fails (e.g. unsupported characters), fall back to rendering
            console.warn('Vector text draw failed, character may not be in standard font:', e)
            // Try with just ASCII-safe subset
            const safeText = text.replace(/[^\x20-\x7E]/g, '?')
            try {
              page.drawText(safeText, {
                x: pdfCoords.x,
                y: pdfCoords.y,
                size: fontSize,
                font: pdfFont,
                color: rgb(colorValues.r, colorValues.g, colorValues.b),
                rotate: angle !== 0 ? degrees(-angle) : undefined,
              })
            } catch (e2) {
              console.warn('Fallback text draw also failed:', e2)
            }
          }
        }
      }
      
      // === 2. Process Image Edits (Vector Image) ===
      for (const imgObj of pdfImageEdits) {
        const originalBounds = imgObj.pdfImageBounds
        
        // Mask the original image location
        if (originalBounds) {
          const maskPos = viewportToPdfCoords(originalBounds.left, originalBounds.top, baseHeight)
          page.drawRectangle({
            x: maskPos.x - 1,
            y: maskPos.y - originalBounds.height - 1,
            width: originalBounds.width + 2,
            height: originalBounds.height + 2,
            color: rgb(1, 1, 1),
            borderWidth: 0,
          })
        }
        
        // Draw the image at its current (potentially moved/resized) position
        if (imgObj.src) {
          try {
            let embeddedImg
            if (imgObj.src.startsWith('data:image/png')) {
              embeddedImg = await outPdf.embedPng(imgObj.src)
            } else if (imgObj.src.startsWith('data:image/jpeg') || imgObj.src.startsWith('data:image/jpg')) {
              embeddedImg = await outPdf.embedJpg(imgObj.src)
            } else {
              // Try PNG for other formats
              embeddedImg = await outPdf.embedPng(imgObj.src)
            }
            
            const imgLeft = imgObj.left || 0
            const imgTop = imgObj.top || 0
            const imgWidth = (imgObj.width || 100) * (imgObj.scaleX || 1)
            const imgHeight = (imgObj.height || 100) * (imgObj.scaleY || 1)
            const angle = imgObj.angle || 0
            
            const pdfCoords = viewportToPdfCoords(imgLeft, imgTop, baseHeight)
            
            page.drawImage(embeddedImg, {
              x: pdfCoords.x,
              y: pdfCoords.y - imgHeight,
              width: imgWidth,
              height: imgHeight,
              rotate: angle !== 0 ? degrees(-angle) : undefined,
            })
          } catch (imgErr) {
            console.warn('Failed to embed edited image:', imgErr)
          }
        }
      }
      
      // === 3. Process Other Objects (drawings, shapes, erasers, etc.) ===
      // These are user-added annotations that don't have PDF object metadata.
      // We render them as a transparent PNG overlay for maximum fidelity.
      if (otherObjects.length > 0) {
        const renderScale = 2.0
        const exportWidth = baseWidth * renderScale
        const exportHeight = baseHeight * renderScale

        const tempCanvasEl = document.createElement("canvas")
        tempCanvasEl.width = exportWidth
        tempCanvasEl.height = exportHeight
        
        const tempCanvas = new fabric.Canvas(tempCanvasEl, {
          width: exportWidth,
          height: exportHeight,
          enableRetinaScaling: false,
        })

        const stateToLoad = {
          ...savedState,
          objects: otherObjects.filter((obj: any) => !(obj.id && obj.id.startsWith('whiteout-'))).map((obj: any) => {
            // Set borders to transparent on eraser whiteout rectangles
            if (obj.id && obj.id.startsWith('eraser-')) {
              return { ...obj, stroke: 'transparent', strokeWidth: 0 }
            }
            return obj
          }),
        }
        delete stateToLoad.backgroundImage

        await tempCanvas.loadFromJSON(stateToLoad)
        
        tempCanvas.setDimensions({ width: exportWidth, height: exportHeight })
        tempCanvas.setZoom(renderScale)
        tempCanvas.renderAll()

        const overlayDataUrl = tempCanvas.toDataURL({ format: "png", multiplier: 1 })
        tempCanvas.dispose()

        const overlayImage = await outPdf.embedPng(overlayDataUrl)
        
        // Draw overlay accounting for native page rotation
        const rotation = page.getRotation().angle || 0
        const { width: pWidth, height: pHeight } = page.getSize()
        
        if (rotation === 0) {
          page.drawImage(overlayImage, {
            x: 0,
            y: 0,
            width: pWidth,
            height: pHeight,
          })
        } else if (rotation === 90) {
          page.drawImage(overlayImage, {
            x: 0,
            y: pHeight,
            width: pHeight,
            height: pWidth,
            rotate: degrees(-90),
          })
        } else if (rotation === 180) {
          page.drawImage(overlayImage, {
            x: pWidth,
            y: pHeight,
            width: pWidth,
            height: pHeight,
            rotate: degrees(-180),
          })
        } else if (rotation === 270) {
          page.drawImage(overlayImage, {
            x: pWidth,
            y: 0,
            width: pHeight,
            height: pWidth,
            rotate: degrees(-270),
          })
        }
      }
    }

    // Apply custom user rotation on top of original rotation
    if (pageDesc.rotation !== 0) {
      const currentRot = page.getRotation().angle || 0
      const finalRot = (currentRot + pageDesc.rotation) % 360
      page.setRotation(degrees(finalRot))
    }
  }

  onProgress?.(100)

  const pdfBytes = await outPdf.save()
  const blob = new Blob([pdfBytes as any], { type: "application/pdf" })
  const baseName = file.name.replace(/\.[^.]+$/, "")
  downloadBlob(blob, `${baseName}_edited.pdf`)
}
