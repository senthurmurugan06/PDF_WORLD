import { useEffect, useRef, useState } from "react"
import { useEditPDFStore } from "./store"
import type { EditTool } from "./types"
import { pdfjsLib } from "@/lib/pdfjs"
import * as fabric from "fabric"
import { useToast } from "@/hooks/use-toast"

export function FabricCanvas({ file }: { file: File }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasElementRef = useRef<HTMLCanvasElement>(null)
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null)
  
  const { 
    pages, 
    currentPage, 
    zoom, 
    selectedTool, 
    searchQuery,
    searchTrigger,
    grid,
    actions: {
      setNumPages, 
      savePageCanvas, 
      setActiveObject,
      setPageThumbnail,
    }
  } = useEditPDFStore()
  
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 })
  const { toast } = useToast()

  const activePage = pages[currentPage - 1] || pages[0]
  const isImage = file.type.startsWith('image/')

  // Local Undo/Redo tracking
  const historyStackRef = useRef<any[]>([])
  const redoStackRef = useRef<any[]>([])
  const isUndoRedoRef = useRef<boolean>(false)

  // Local clipboard for Copy/Paste
  const clipboardRef = useRef<any>(null)

  // Track panning state
  const isSpacePressedRef = useRef<boolean>(false)
  const isPanningRef = useRef<boolean>(false)

  // Active render task for cancellation
  const activeRenderTaskRef = useRef<any>(null)

  // Clean up render task on unmount
  useEffect(() => {
    return () => {
      if (activeRenderTaskRef.current) {
        try {
          activeRenderTaskRef.current.cancel()
        } catch (e) {}
      }
    }
  }, [])

  // Helper: Save current state to Undo history
  const pushToHistory = (canvas: fabric.Canvas) => {
    if (isUndoRedoRef.current) return
    const state = (canvas as any).toJSON(['id', 'isSearchResult', 'pdfTextEdit', 'pdfOriginalBounds', 'pdfFontInfo', 'pdfImageEdit', 'pdfImageBounds', 'selectable', 'evented'])
    
    if (state.objects) {
      state.objects = state.objects.filter((obj: any) => obj.id !== 'pdf-background' && !obj.isSearchResult)
    }
    
    // Maintain a max history size of 30
    if (historyStackRef.current.length >= 30) {
      historyStackRef.current.shift()
    }
    historyStackRef.current.push(state)
    redoStackRef.current = [] // clear redo stack on new action
  }

  // Helper: Capture low-res thumbnail
  const captureThumbnail = () => {
    const canvas = fabricCanvasRef.current
    if (!canvas || !activePage) return
    
    try {
      const dataUrl = canvas.toDataURL({
        format: 'png',
        multiplier: 1,
      })
      setPageThumbnail(activePage.id, dataUrl)
    } catch (e) {
      console.warn("Could not capture thumbnail", e)
    }
  }

  // 1. Load PDF Document
  useEffect(() => {
    if (isImage) {
      setNumPages(1)
      return
    }
    const loadPdf = async () => {
      try {
        const arrayBuffer = await file.arrayBuffer()
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        setPdfDoc(pdf)
        setNumPages(pdf.numPages)

        // Explicitly generate pages list with unique IDs to match the store page IDs
        const newPages = Array.from({ length: pdf.numPages }).map((_, i) => ({
          id: `page-${i + 1}-${Math.random().toString(36).substring(2, 6)}`,
          originalPageNum: i + 1,
          rotation: 0,
        }))
        useEditPDFStore.getState().actions.setPages(newPages)
        
        // Generate thumbnails asynchronously in PNG format (no black backgrounds)
        for (let i = 0; i < newPages.length; i++) {
          const pageDesc = newPages[i]
          try {
            const page = await pdf.getPage(pageDesc.originalPageNum)
            const viewport = page.getViewport({ scale: 0.25, rotation: (page.rotate || 0) })
            
            const tempCanvas = document.createElement('canvas')
            tempCanvas.width = viewport.width
            tempCanvas.height = viewport.height
            const ctx = tempCanvas.getContext('2d')
              if (ctx) {
              await page.render({ canvas: tempCanvas, canvasContext: ctx, viewport }).promise
              const dataUrl = tempCanvas.toDataURL('image/png')
              setPageThumbnail(pageDesc.id, dataUrl)
            }
          } catch (err) {
            console.error("Failed to generate preview for page", i + 1, err)
          }
        }
      } catch (e) {
        console.error("Failed to load PDF:", e)
      }
    }
    loadPdf()
  }, [file, setNumPages, setPageThumbnail, isImage])

  // 2. Initialize Fabric Canvas
  useEffect(() => {
    if (!canvasElementRef.current || !containerRef.current) return
    
    // Initialize fabric canvas with retina scaling enabled to ensure crisp text and elements on High-DPI screens
    const canvas = new fabric.Canvas(canvasElementRef.current, {
      selection: true,
      preserveObjectStacking: true,
      enableRetinaScaling: true
    })
    fabricCanvasRef.current = canvas

    // Setup history starting point
    historyStackRef.current = [(canvas as any).toJSON(['id', 'isSearchResult', 'pdfTextEdit', 'pdfOriginalBounds', 'pdfFontInfo', 'pdfImageEdit', 'pdfImageBounds', 'selectable', 'evented'])]
    redoStackRef.current = []

    // Handle selection events
    const handleSelection = () => {
      const activeObj = canvas.getActiveObject() as any
      if (activeObj && activeObj.id !== 'pdf-background') {
        setActiveObject(
          activeObj.id || null, 
          activeObj.type || null, 
          {
            fill: activeObj.fill,
            stroke: activeObj.stroke,
            strokeWidth: activeObj.strokeWidth,
            fontSize: activeObj.fontSize,
            fontWeight: activeObj.fontWeight,
            fontStyle: activeObj.fontStyle,
            textAlign: activeObj.textAlign,
            fontFamily: activeObj.fontFamily,
            opacity: activeObj.opacity,
            angle: activeObj.angle,
            lineHeight: activeObj.lineHeight,
            charSpacing: activeObj.charSpacing,
            borderRadius: activeObj.borderRadius,
            shadow: activeObj.shadow
          }
        )
      } else {
        setActiveObject(null, null, {})
      }
    }
    
    canvas.on('selection:created', handleSelection)
    canvas.on('selection:updated', handleSelection)
    canvas.on('selection:cleared', handleSelection)
    
    // Track modifications to save and record history
    const handleModified = () => {
      if (isUndoRedoRef.current) return
      
      const json = (canvas as any).toJSON(['id', 'isSearchResult', 'pdfTextEdit', 'pdfOriginalBounds', 'pdfFontInfo', 'pdfImageEdit', 'pdfImageBounds', 'selectable', 'evented'])
      delete json.backgroundImage
      
      if (json.objects) {
        json.objects = json.objects.filter((obj: any) => obj.id !== 'pdf-background' && !obj.isSearchResult)
      }
      
      if (activePage) {
        savePageCanvas(activePage.id, json)
        pushToHistory(canvas)
        captureThumbnail()
      }
    }
    
    const handleRemoved = (opt: any) => {
      const obj = opt.target || opt
      if (obj && (obj as any).pdfTextEdit) {
        const whiteoutId = `whiteout-${(obj as any).id}`
        const whiteoutObj = canvas.getObjects().find((o: any) => (o as any).id === whiteoutId)
        if (whiteoutObj) {
          canvas.remove(whiteoutObj)
        }
      }
      handleModified()
    }
    
    canvas.on('object:modified', handleModified)
    canvas.on('object:added', handleModified)
    canvas.on('object:removed', handleRemoved)

    // Setup panning on drag
    canvas.on('mouse:down', () => {
      const isPanningTool = useEditPDFStore.getState().selectedTool === 'crop'
      if (isSpacePressedRef.current || isPanningTool) {
        isPanningRef.current = true
        canvas.selection = false
        canvas.defaultCursor = 'grabbing'
        canvas.requestRenderAll()
      }
    })

    canvas.on('mouse:move', (opt) => {
      if (isPanningRef.current && opt.e) {
        const e = opt.e as any
        const delta = new fabric.Point(e.movementX || 0, e.movementY || 0)
        canvas.relativePan(delta)
      }
    })

    canvas.on('mouse:up', () => {
      if (isPanningRef.current) {
        isPanningRef.current = false
        canvas.selection = true
        canvas.defaultCursor = 'default'
        canvas.requestRenderAll()
      }
    })

    return () => {
      canvas.dispose()
      fabricCanvasRef.current = null
    }
  }, [setActiveObject, savePageCanvas, activePage?.id])

  // 3. Render PDF Page / Blank Page & Restore Canvas State
  useEffect(() => {
    if (!fabricCanvasRef.current || !activePage) return
    if (!isImage && !pdfDoc && activePage.originalPageNum !== -1) return

    let active = true

    const renderPage = async () => {
      const canvas = fabricCanvasRef.current!
      if (!canvas || !canvas.lowerCanvasEl) return
      
      // Clear history stacks when changing pages
      historyStackRef.current = []
      redoStackRef.current = []

      if (activePage.originalPageNum === -1) {
        // Blank page at current zoom
        const baseWidth = 595
        const baseHeight = 842
        const displayWidth = baseWidth * zoom
        const displayHeight = baseHeight * zoom
        
        if (!active || !canvas.lowerCanvasEl) return
        setPageSize({ width: displayWidth, height: displayHeight })
        canvas.setDimensions({ width: displayWidth, height: displayHeight })
        canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]
        
        canvas.clear()
        
        // Restore saved state
        const savedState = useEditPDFStore.getState().pageCanvases[activePage.id]
        if (savedState) {
          isUndoRedoRef.current = true
          const stateToLoad = { ...savedState }
          delete stateToLoad.backgroundImage
          if (stateToLoad.objects) {
            stateToLoad.objects = stateToLoad.objects.filter((obj: any) => {
              const isBg = obj.id === 'pdf-background' || 
                           (obj.type === 'image' && obj.left === 0 && obj.top === 0);
              return !isBg;
            })
          }
          await canvas.loadFromJSON(stateToLoad)
          if (!active || !canvas.lowerCanvasEl) return
          
          // Re-apply dimensions and zoom after loadFromJSON overrides them
          canvas.setDimensions({ width: displayWidth, height: displayHeight })
          canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]

          const objects = canvas.getObjects()
          if (savedState.objects) {
            savedState.objects.forEach((obj: any, index: number) => {
              if (obj.id && index < objects.length) (objects[index] as any).id = obj.id
            })
          }
          isUndoRedoRef.current = false
        }
        
        if (!active || !canvas.lowerCanvasEl) return
        const initialJson = (canvas as any).toJSON(['id', 'isSearchResult', 'pdfTextEdit', 'pdfOriginalBounds', 'pdfFontInfo', 'pdfImageEdit', 'pdfImageBounds', 'selectable', 'evented'])
        if (initialJson.objects) {
          initialJson.objects = initialJson.objects.filter((obj: any) => obj.id !== 'pdf-background' && !obj.isSearchResult)
        }
        historyStackRef.current = [initialJson]
        canvas.requestRenderAll()
        captureThumbnail()
        return
      }

      if (isImage) {
        try {
          const fileUrl = URL.createObjectURL(file)
          const img = await fabric.FabricImage.fromURL(fileUrl)
          URL.revokeObjectURL(fileUrl)
          if (!active || !canvas.lowerCanvasEl) return

          const baseWidth = img.width || 800
          const baseHeight = img.height || 600
          const displayWidth = baseWidth * zoom
          const displayHeight = baseHeight * zoom

          setPageSize({ width: displayWidth, height: displayHeight })
          canvas.setDimensions({ width: displayWidth, height: displayHeight })
          canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]

          const savedState = useEditPDFStore.getState().pageCanvases[activePage.id]
          if (savedState) {
            isUndoRedoRef.current = true
            const stateToLoad = { ...savedState }
            delete stateToLoad.backgroundImage
            if (stateToLoad.objects) {
              stateToLoad.objects = stateToLoad.objects.filter((obj: any) => {
                const isBg = obj.id === 'pdf-background' || 
                             (obj.type === 'image' && obj.left === 0 && obj.top === 0);
                return !isBg;
              })
            }
            await canvas.loadFromJSON(stateToLoad)
            if (!active || !canvas.lowerCanvasEl) return
            
            // Re-apply correct dimensions and zoom
            canvas.setDimensions({ width: displayWidth, height: displayHeight })
            canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]

            const objects = canvas.getObjects()
            if (savedState.objects) {
              savedState.objects.forEach((obj: any, index: number) => {
                if (obj.id && index < objects.length) (objects[index] as any).id = obj.id
              })
            }
            isUndoRedoRef.current = false
          } else {
            canvas.clear()
          }

          if (!active || !canvas.lowerCanvasEl) return
          img.set({
            left: 0,
            top: 0,
            originX: 'left',
            originY: 'top',
            scaleX: 1,
            scaleY: 1,
            selectable: false,
            evented: false,
          } as any)
          ;(img as any).id = 'pdf-background'

          const objects = canvas.getObjects()
          const oldBg = objects.find((obj: any) => obj.id === 'pdf-background')
          if (oldBg) {
            canvas.remove(oldBg)
          }

          canvas.add(img)
          canvas.sendObjectToBack(img)
          
          const initialJson = (canvas as any).toJSON(['id', 'isSearchResult', 'pdfTextEdit', 'pdfOriginalBounds', 'pdfFontInfo', 'pdfImageEdit', 'pdfImageBounds', 'selectable', 'evented'])
          if (initialJson.objects) {
            initialJson.objects = initialJson.objects.filter((obj: any) => obj.id !== 'pdf-background' && !obj.isSearchResult)
          }
          historyStackRef.current = [initialJson]
          canvas.requestRenderAll()
          captureThumbnail()
        } catch (err) {
          console.error("Failed to load image as base:", err)
        }
      } else {
        // PDF Page Rendering
        try {
          if (!canvas.lowerCanvasEl) return
          const page = await pdfDoc!.getPage(activePage.originalPageNum)
          if (!active || !canvas.lowerCanvasEl) return
          
          // Base viewport (scale: 1.0) to compute unzoomed page bounds
          const baseViewport = page.getViewport({ scale: 1.0, rotation: ((page.rotate || 0) + activePage.rotation) % 360 })
          
          // Visual dimensions scaled by user zoom
          const displayWidth = baseViewport.width * zoom
          const displayHeight = baseViewport.height * zoom
          
          setPageSize({ width: displayWidth, height: displayHeight })
          canvas.setDimensions({ width: displayWidth, height: displayHeight })
          canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]

          // Render original PDF page at a dynamic scale matching zoom * devicePixelRatio (capped between 1.5 and 4.0) to ensure high-DPI crystal clarity
          const dpr = window.devicePixelRatio || 1
          const renderScale = Math.max(1.5, Math.min(4.0, zoom * dpr))
          const renderViewport = page.getViewport({ scale: renderScale, rotation: ((page.rotate || 0) + activePage.rotation) % 360 })

          const offscreen = document.createElement('canvas')
          offscreen.width = renderViewport.width
          offscreen.height = renderViewport.height
          const ctx = offscreen.getContext('2d')
          
          if (ctx) {
            // Render original page context exactly as is (No text hijacking!)
            const renderContext: any = {
              canvasContext: ctx,
              viewport: renderViewport,
            }
            
            // Cancel previous active render task
            if (activeRenderTaskRef.current) {
              try {
                activeRenderTaskRef.current.cancel()
              } catch (e) {}
            }
            
            // Wait for fonts and operator list to fully load before rendering
            await page.getOperatorList()
            if (!active || !canvas.lowerCanvasEl) return
            
            const renderTask = page.render(renderContext)
            activeRenderTaskRef.current = renderTask
            await renderTask.promise
            activeRenderTaskRef.current = null
            if (!active || !canvas.lowerCanvasEl) return

            // Pre-load image element synchronously to guarantee dimensions are loaded
            const imgElement = new Image()
            imgElement.src = offscreen.toDataURL()
            await new Promise((resolve) => {
              imgElement.onload = resolve
            })
            if (!active || !canvas.lowerCanvasEl) return

            const img = new fabric.FabricImage(imgElement)
            
            const savedState = useEditPDFStore.getState().pageCanvases[activePage.id]
            if (savedState) {
              isUndoRedoRef.current = true
              const stateToLoad = { ...savedState }
              delete stateToLoad.backgroundImage
              if (stateToLoad.objects) {
                stateToLoad.objects = stateToLoad.objects.filter((obj: any) => {
                  const isBg = obj.id === 'pdf-background' || 
                               (obj.type === 'image' && obj.left === 0 && obj.top === 0);
                  return !isBg;
                })
              }
              await canvas.loadFromJSON(stateToLoad)
              if (!active || !canvas.lowerCanvasEl) return
              
              // Re-apply correct dimensions and zoom
              canvas.setDimensions({ width: displayWidth, height: displayHeight })
              canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]

              const objects = canvas.getObjects()
              if (savedState.objects) {
                savedState.objects.forEach((obj: any, index: number) => {
                  if (obj.id && index < objects.length) (objects[index] as any).id = obj.id
                })
              }
              isUndoRedoRef.current = false
            } else {
              canvas.clear()
            }

            if (!active || !canvas.lowerCanvasEl) return
            // Fit high-res rendered image inside the base page boundaries using a constant scaling factor and top-left alignment
            img.set({
              left: 0,
              top: 0,
              originX: 'left',
              originY: 'top',
              scaleX: 1 / renderScale,
              scaleY: 1 / renderScale,
              selectable: false,
              evented: false,
            } as any)
            ;(img as any).id = 'pdf-background'
            
            const objects = canvas.getObjects()
            const oldBg = objects.find((obj: any) => obj.id === 'pdf-background')
            if (oldBg) {
              canvas.remove(oldBg)
            }
            
            canvas.add(img)
            canvas.sendObjectToBack(img)
            
            // Extract embedded images from the PDF page as selectable Fabric objects
            // Only do this if no saved state exists (first time loading)
            if (!savedState) {
              try {
                const opList = await page.getOperatorList()
                if (!active || !canvas.lowerCanvasEl) return
                const commonObjs = (page as any).commonObjs
                const objs = (page as any).objs
                
                for (let opIdx = 0; opIdx < opList.fnArray.length; opIdx++) {
                  const fn = opList.fnArray[opIdx]
                  // OPS.paintImageXObject = 85, OPS.paintJpegXObject = 82
                  if (fn === 85 || fn === 82) {
                    const imgName = opList.argsArray[opIdx][0]
                    let imgData: any = null
                    
                    try {
                      imgData = objs.get(imgName) || commonObjs.get(imgName)
                    } catch (e) {
                      continue
                    }
                    if (!imgData || !imgData.width || !imgData.height) continue
                    
                    // Find the transform matrix for this image by looking at preceding setTransform ops
                    // OPS.transform = 12
                    let transformMatrix = [1, 0, 0, 1, 0, 0]
                    for (let j = opIdx - 1; j >= 0; j--) {
                      if (opList.fnArray[j] === 12) {
                        transformMatrix = opList.argsArray[j]
                        break
                      }
                    }
                    
                    // Transform matrix: [scaleX, skewY, skewX, scaleY, translateX, translateY]
                    const [a, _b, _c, d, e, f] = transformMatrix
                    
                    // Convert PDF coordinates to viewport coordinates
                    const [vpX, vpY] = baseViewport.convertToViewportPoint(e, f + d)
                    const imgWidthInViewport = Math.abs(a) * baseViewport.scale
                    const imgHeightInViewport = Math.abs(d) * baseViewport.scale
                    
                    // Skip very small images (likely artifacts or masks)
                    if (imgWidthInViewport < 10 || imgHeightInViewport < 10) continue
                    
                    // Create a temporary canvas to extract the image data as a data URL
                    const tempImgCanvas = document.createElement('canvas')
                    tempImgCanvas.width = imgData.width
                    tempImgCanvas.height = imgData.height
                    const tempCtx = tempImgCanvas.getContext('2d')
                    if (!tempCtx) continue
                    
                    // Handle different image data formats
                    let imageDataObj: ImageData
                    if (imgData.data && imgData.data instanceof Uint8ClampedArray) {
                      imageDataObj = new ImageData(imgData.data, imgData.width, imgData.height)
                    } else if (imgData.data) {
                      const clampedData = new Uint8ClampedArray(imgData.data)
                      imageDataObj = new ImageData(clampedData, imgData.width, imgData.height)
                    } else if (imgData instanceof HTMLCanvasElement || imgData instanceof ImageBitmap) {
                      tempCtx.drawImage(imgData, 0, 0)
                      imageDataObj = tempCtx.getImageData(0, 0, tempImgCanvas.width, tempImgCanvas.height)
                    } else {
                      continue
                    }
                    
                    tempCtx.putImageData(imageDataObj, 0, 0)
                    const imgDataUrl = tempImgCanvas.toDataURL('image/png')
                    
                    try {
                      const fabricImg = await fabric.FabricImage.fromURL(imgDataUrl)
                      if (!active || !canvas.lowerCanvasEl) return
                      
                      fabricImg.set({
                        left: vpX,
                        top: vpY,
                        scaleX: imgWidthInViewport / (fabricImg.width || 1),
                        scaleY: imgHeightInViewport / (fabricImg.height || 1),
                        selectable: true,
                        evented: true,
                      } as any)
                      
                      const imgId = `pdf-image-${opIdx}-${Date.now()}`
                      ;(fabricImg as any).id = imgId
                      ;(fabricImg as any).pdfImageEdit = true
                      ;(fabricImg as any).pdfImageBounds = {
                        left: vpX,
                        top: vpY,
                        width: imgWidthInViewport,
                        height: imgHeightInViewport,
                        originalTransform: transformMatrix,
                      }
                      
                      canvas.add(fabricImg)
                    } catch (imgErr) {
                      console.warn('Failed to load extracted PDF image:', imgErr)
                    }
                  }
                }
              } catch (imgExtractErr) {
                console.warn('Image extraction failed (non-critical):', imgExtractErr)
              }
            }
            
            const initialJson = (canvas as any).toJSON(['id', 'isSearchResult', 'pdfTextEdit', 'pdfOriginalBounds', 'pdfFontInfo', 'pdfImageEdit', 'pdfImageBounds', 'selectable', 'evented'])
            if (initialJson.objects) {
              initialJson.objects = initialJson.objects.filter((obj: any) => obj.id !== 'pdf-background' && !obj.isSearchResult)
            }
            historyStackRef.current = [initialJson]
            canvas.requestRenderAll()
            captureThumbnail()
          }
        } catch (err) {
          console.error("Failed to render PDF page:", err)
        }
      }
    }
    
    renderPage()
    return () => {
      active = false
    }
  }, [pdfDoc, activePage?.id, activePage?.rotation, activePage?.originalPageNum, isImage, file, zoom])

  // 4. Handle Tools
  useEffect(() => {
    const canvas = fabricCanvasRef.current
    if (!canvas) return
    
    // Spacebar temporary hand tool state
    let previousTool: EditTool | null = null
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT' || 
          document.activeElement?.tagName === 'TEXTAREA' || 
          document.activeElement?.getAttribute('contenteditable') === 'true') {
        return
      }
      const activeObj = canvas.getActiveObject()
      const isEditing = activeObj && (activeObj as any).isEditing
      if (isEditing) return

      if (e.code === 'Space' && selectedTool !== 'hand') {
        e.preventDefault()
        previousTool = selectedTool
        useEditPDFStore.getState().actions.setSelectedTool('hand')
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && previousTool) {
        useEditPDFStore.getState().actions.setSelectedTool(previousTool)
        previousTool = null
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    canvas.defaultCursor = selectedTool === 'editText' ? 'text' : (selectedTool === 'hand' ? 'grab' : 'default')
    canvas.isDrawingMode = selectedTool === 'draw' || selectedTool === 'highlighter' || selectedTool === 'eraserBrush'
    
    if (selectedTool === 'hand') {
      canvas.selection = false
      canvas.forEachObject((obj) => {
        if ((obj as any).id !== 'pdf-background') {
          obj.selectable = false
          obj.evented = false
        }
      })
    } else {
      canvas.selection = true
      canvas.forEachObject((obj) => {
        if ((obj as any).id !== 'pdf-background' && !((obj as any).id && (obj as any).id.startsWith('whiteout-'))) {
          obj.selectable = true
          obj.evented = true
        }
      })
    }
    
    if (selectedTool === 'draw') {
      const state = useEditPDFStore.getState()
      const pencil = new fabric.PencilBrush(canvas)
      pencil.color = state.drawBrushColor
      pencil.width = state.drawBrushSize
      canvas.freeDrawingBrush = pencil
    } else if (selectedTool === 'highlighter') {
      const state = useEditPDFStore.getState()
      const highlightBrush = new fabric.PencilBrush(canvas)
      highlightBrush.color = `rgba(255, 235, 59, 0.45)`
      highlightBrush.width = state.drawBrushSize || 16
      canvas.freeDrawingBrush = highlightBrush
    } else if (selectedTool === 'eraserBrush') {
      const state = useEditPDFStore.getState()
      const eraserBrush = new fabric.PencilBrush(canvas)
      eraserBrush.color = '#ffffff'
      eraserBrush.width = state.drawBrushSize || 20
      canvas.freeDrawingBrush = eraserBrush
    }
    
    const handleCanvasClick = (opt: any) => {
      if (selectedTool === 'hand' || selectedTool === 'draw' || selectedTool === 'highlighter' || selectedTool === 'eraserBrush') return
      
      if (opt.target && (opt.target as any).id === 'pdf-background') {
        // Allow adding shapes/text over background
      } else if (opt.target) {
        return
      }
      
      const pointer = canvas.getScenePoint(opt.e)
      
      if (selectedTool === 'text') {
        const text = new fabric.IText('New Text', {
          left: pointer.x,
          top: pointer.y,
          fontFamily: 'Helvetica',
          fontSize: 20,
          fill: '#000000',
        } as any)
        ;(text as any).id = Date.now().toString()
        
        canvas.add(text)
        canvas.setActiveObject(text)
        text.enterEditing()
        text.selectAll()
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'editText') {
        const detectAndReplaceText = async () => {
          if (!pdfDoc || !activePage) return
          try {
            const page = await pdfDoc.getPage(activePage.originalPageNum)
            const baseViewport = page.getViewport({ scale: 1.0, rotation: ((page.rotate || 0) + activePage.rotation) % 360 })
            const textContent = await page.getTextContent()
            const items = textContent.items as any[]
            
            const clickX = pointer.x
            const clickY = pointer.y
            
            console.log("[Text Detection] Click Coordinates:", { clickX, clickY, selectedTool })
            console.log("[Text Detection] Total text items on page:", items.length)
            
            // Find the text item closest to click coordinates using bounding box distance
            let clickedItemIndex = -1
            let minDistance = Infinity
            
            for (let i = 0; i < items.length; i++) {
              const item = items[i]
              if (!item.transform || !item.str.trim()) continue
              
              const tx = item.transform[4]
              const ty = item.transform[5]
              const w = item.width
              const h = item.height || Math.abs(item.transform[3]) || 12
              
              // Convert bounds to viewport coordinates manually and robustly using convertToViewportPoint
              const [vx1, vy1] = baseViewport.convertToViewportPoint(tx, ty)
              const [vx2, vy2] = baseViewport.convertToViewportPoint(tx + w, ty + h)
              
              const left = Math.min(vx1, vx2)
              const right = Math.max(vx1, vx2)
              const top = Math.min(vy1, vy2)
              const bottom = Math.max(vy1, vy2)
              
              // Calculate distance from click to bounding box
              let dx = 0
              if (clickX < left) {
                dx = left - clickX
              } else if (clickX > right) {
                dx = clickX - right
              }
              
              let dy = 0
              if (clickY < top) {
                dy = top - clickY
              } else if (clickY > bottom) {
                dy = clickY - bottom
              }
              
              const dist = Math.hypot(dx, dy)
              if (dist < minDistance) {
                minDistance = dist
                clickedItemIndex = i
              }
            }
            
            console.log("[Text Detection] Closest item found:", clickedItemIndex !== -1 ? {
              str: items[clickedItemIndex].str,
              distance: minDistance,
              index: clickedItemIndex
            } : "none")
            
            // Set matching threshold to 35px for highly tolerant clicking
            if (minDistance > 35) {
              clickedItemIndex = -1
            }
            
            if (clickedItemIndex === -1) {
              if (selectedTool === 'editText') {
                // Find closest text overall to help guide the user
                let closestItem: any = null
                let minOverallDistance = Infinity
                for (let i = 0; i < items.length; i++) {
                  const item = items[i]
                  if (!item.transform) continue
                  const tx = item.transform[4]
                  const ty = item.transform[5]
                  
                  const [vx1, vy1] = baseViewport.convertToViewportPoint(tx, ty)
                  const [vx2, vy2] = baseViewport.convertToViewportPoint(tx + item.width, ty + (item.height || 12))
                  
                  const cx = (vx1 + vx2) / 2
                  const cy = (vy1 + vy2) / 2
                  const dist = Math.hypot(clickX - cx, clickY - cy)
                  if (dist < minOverallDistance) {
                    minOverallDistance = dist
                    closestItem = item
                  }
                }
                toast({
                  title: "Click on Text Characters",
                  description: closestItem 
                    ? `Please click directly on the text characters. Closest text found was: "${closestItem.str.trim()}"`
                    : "No text found at this location. Please click directly on document characters.",
                })
              }
              return
            }
            
            const clickedItem = items[clickedItemIndex]
            
            // Group all text items on the same baseline (same Y coordinate) that are adjacent/close to the clicked item
            const baselineY = clickedItem.transform[5]
            const sameLineItems = items.filter(item => {
              if (!item.transform) return false
              return Math.abs(item.transform[5] - baselineY) < 3
            })
            
            // Sort items left-to-right (horizontal X coordinate)
            sameLineItems.sort((a, b) => a.transform[4] - b.transform[4])
            
            // Find the sub-segment of items that are horizontally continuous (close to each other) and contain the clicked item
            const clickedItemSortedIndex = sameLineItems.findIndex(item => item === clickedItem)
            
            let startIdx = clickedItemSortedIndex
            while (startIdx > 0) {
              const prevItem = sameLineItems[startIdx - 1]
              const currItem = sameLineItems[startIdx]
              const prevRight = prevItem.transform[4] + prevItem.width
              const currLeft = currItem.transform[4]
              // If the gap is small (e.g. less than 30 points, which allows spaces between words), treat them as continuous
              if (currLeft - prevRight < 30) {
                startIdx--
              } else {
                break
              }
            }
            
            let endIdx = clickedItemSortedIndex
            while (endIdx < sameLineItems.length - 1) {
              const currItem = sameLineItems[endIdx]
              const nextItem = sameLineItems[endIdx + 1]
              const currRight = currItem.transform[4] + currItem.width
              const nextLeft = nextItem.transform[4]
              if (nextLeft - currRight < 30) {
                endIdx++
              } else {
                break
              }
            }
            
            const continuousItems = sameLineItems.slice(startIdx, endIdx + 1)
            
            // Merge text and calculate coordinates
            const mergedText = continuousItems.map(item => item.str).join(' ')
            const firstItem = continuousItems[0]
            const lastItem = continuousItems[continuousItems.length - 1]
            
            const minTx = firstItem.transform[4]
            const maxTx = lastItem.transform[4] + lastItem.width
            const ty = clickedItem.transform[5]
            const height = clickedItem.height || Math.abs(clickedItem.transform[3]) || 12
            
            // Convert bounds to viewport coordinates manually and robustly using convertToViewportPoint
            const [vx1, vy1] = baseViewport.convertToViewportPoint(minTx, ty)
            const [vx2, vy2] = baseViewport.convertToViewportPoint(maxTx, ty + height)
            
            const finalLeft = Math.min(vx1, vx2)
            const finalTop = Math.min(vy1, vy2)
            const finalWidth = Math.abs(vx2 - vx1)
            const finalHeight = Math.abs(vy2 - vy1)
            
            // Parse font weight and style from the clicked PDF text element to match it natively
            const fontName = (clickedItem.fontName || '').toLowerCase()
            const isBold = fontName.includes('bold') || fontName.includes('black') || fontName.includes('w7') || fontName.includes('semibold')
            const isItalic = fontName.includes('italic') || fontName.includes('oblique')
            let fontFamily = 'Helvetica'
            let pdfFontCategory = 'helvetica' // for savePDF mapping
            if (fontName.includes('times') || fontName.includes('serif') || fontName.includes('georgia')) {
              fontFamily = 'Times New Roman'
              pdfFontCategory = 'times'
            } else if (fontName.includes('courier') || fontName.includes('mono') || fontName.includes('console')) {
              fontFamily = 'Courier New'
              pdfFontCategory = 'courier'
            } else if (fontName.includes('helvetica') || fontName.includes('arial') || fontName.includes('sans')) {
              fontFamily = 'Helvetica'
              pdfFontCategory = 'helvetica'
            }
            
            // Extract text color from the PDF content item if available
            let textColor = '#000000'
            if (clickedItem.color) {
              const c = clickedItem.color
              if (c.r !== undefined && c.g !== undefined && c.b !== undefined) {
                textColor = `rgb(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)})`
              }
            }
            
            // Tag with PDF metadata for vector compilation in savePDF.ts
            const editId = `pdf-text-edit-${Date.now()}`

            // Create a dedicated background whiteout layer to mask original text
            const whiteoutRect = new fabric.Rect({
              left: finalLeft - 1,
              top: finalTop - 1,
              width: finalWidth + 2,
              height: finalHeight + 2,
              fill: '#ffffff',
              stroke: 'transparent',
              selectable: false,
              evented: false,
            } as any)
            ;(whiteoutRect as any).id = `whiteout-${editId}`
            
            canvas.add(whiteoutRect)

            // Add editable Text box directly over the original text with transparent background
            const editBox = new fabric.IText(mergedText.trim(), {
              left: finalLeft,
              top: finalTop,
              fontSize: finalHeight || 12,
              fontFamily: fontFamily,
              fontWeight: isBold ? 'bold' : 'normal',
              fontStyle: isItalic ? 'italic' : 'normal',
              fill: textColor,
              backgroundColor: 'transparent',
              lineHeight: 1.0,
              padding: 0,
            } as any)
            
            ;(editBox as any).id = editId
            ;(editBox as any).pdfTextEdit = true
            ;(editBox as any).pdfOriginalBounds = {
              left: finalLeft,
              top: finalTop,
              width: finalWidth,
              height: finalHeight,
            }
            ;(editBox as any).pdfFontInfo = {
              category: pdfFontCategory,
              bold: isBold,
              italic: isItalic,
              originalFontName: clickedItem.fontName || '',
            }
            
            canvas.add(editBox)
            canvas.setActiveObject(editBox)
            canvas.requestRenderAll()
            
            // Enter editing mode immediately
            editBox.enterEditing()
            editBox.selectAll()
            
            // Switch tool back to select so they can interact
            useEditPDFStore.getState().actions.setSelectedTool('select')
            
            toast({
              title: "Text Editable",
              description: "Click to edit. Changes will be saved as vector text in the exported PDF.",
            })
          } catch (err) {
            console.error("Failed to parse clicked text:", err)
          }
        }
        detectAndReplaceText()
      } else if (selectedTool === 'eraser') {
        const eraserRect = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 120,
          height: 60,
          fill: '#ffffff',
          stroke: 'rgba(0,0,0,0.15)',
          strokeWidth: 1,
        } as any)
        ;(eraserRect as any).id = `eraser-${Date.now()}`
        
        canvas.add(eraserRect)
        canvas.setActiveObject(eraserRect)
        useEditPDFStore.getState().actions.setSelectedTool('select')
        toast({
          title: "Eraser / Whiteout Added",
          description: "Position and resize the whiteout box to hide any existing text, image, or graphic.",
        })
      } else if (selectedTool === 'rect') {
        const rect = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 100,
          height: 80,
          fill: 'transparent',
          stroke: '#000000',
          strokeWidth: 2,
        } as any)
        ;(rect as any).id = Date.now().toString()
        
        canvas.add(rect)
        canvas.setActiveObject(rect)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'circle') {
        const circle = new fabric.Circle({
          left: pointer.x,
          top: pointer.y,
          radius: 40,
          fill: 'transparent',
          stroke: '#000000',
          strokeWidth: 2,
        } as any)
        ;(circle as any).id = Date.now().toString()
        
        canvas.add(circle)
        canvas.setActiveObject(circle)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'line') {
        const line = new fabric.Line([pointer.x, pointer.y, pointer.x + 100, pointer.y], {
          stroke: '#000000',
          strokeWidth: 3,
        } as any)
        ;(line as any).id = Date.now().toString()
        
        canvas.add(line)
        canvas.setActiveObject(line)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'arrow') {
        const arrow = new fabric.Path('M 0 0 L 80 0 M 80 0 L 68 -6 M 80 0 L 68 6', {
          left: pointer.x,
          top: pointer.y,
          stroke: '#000000',
          strokeWidth: 3,
          fill: 'transparent',
        } as any)
        ;(arrow as any).id = Date.now().toString()
        
        canvas.add(arrow)
        canvas.setActiveObject(arrow)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'triangle') {
        const triangle = new fabric.Triangle({
          left: pointer.x,
          top: pointer.y,
          width: 80,
          height: 70,
          fill: 'transparent',
          stroke: '#000000',
          strokeWidth: 2,
        } as any)
        ;(triangle as any).id = Date.now().toString()
        canvas.add(triangle)
        canvas.setActiveObject(triangle)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'ellipse') {
        const ellipse = new fabric.Ellipse({
          left: pointer.x,
          top: pointer.y,
          rx: 50,
          ry: 35,
          fill: 'transparent',
          stroke: '#000000',
          strokeWidth: 2,
        } as any)
        ;(ellipse as any).id = Date.now().toString()
        canvas.add(ellipse)
        canvas.setActiveObject(ellipse)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'stickyNote') {
        const size = 120
        const rect = new fabric.Rect({
          width: size,
          height: size,
          fill: '#fef08a',
          stroke: '#eab308',
          strokeWidth: 1,
        })
        const noteText = new fabric.IText('Note...', {
          fontSize: 11,
          fontFamily: 'Helvetica',
          fill: '#713f12',
          left: 8,
          top: 8,
        })
        const group = new fabric.Group([rect, noteText], {
          left: pointer.x,
          top: pointer.y,
        } as any)
        ;(group as any).id = Date.now().toString()
        ;(group as any).isAnnotation = true
        ;(group as any).annotationType = 'stickyNote'
        canvas.add(group)
        canvas.setActiveObject(group)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'link') {
        const pending = useEditPDFStore.getState().pendingLink
        if (pending) {
          const rect = new fabric.Rect({
            width: 200,
            height: 30,
            fill: 'rgba(59, 130, 246, 0.1)',
            stroke: '#3b82f6',
            strokeWidth: 1.5,
            strokeDashArray: [4, 4],
            rx: 4,
            ry: 4,
          } as any)
          const linkText = new fabric.IText(pending.url, {
            fontSize: 10,
            fontFamily: 'Helvetica',
            fill: '#3b82f6',
            underline: true,
            left: 8,
            top: 8,
          } as any)
          const group = new fabric.Group([rect, linkText], {
            left: pointer.x,
            top: pointer.y,
          } as any)
          ;(group as any).id = Date.now().toString()
          ;(group as any).isLink = true
          ;(group as any).linkUrl = pending.url
          canvas.add(group)
          canvas.setActiveObject(group)
          useEditPDFStore.getState().actions.setPendingLink(null)
          useEditPDFStore.getState().actions.setSelectedTool('select')
        }
      } else if (selectedTool === 'textComment') {
        const pending = useEditPDFStore.getState().pendingAnnotation
        if (pending) {
          const bodyRect = new fabric.Rect({
            width: 160,
            height: 50,
            fill: '#dbeafe',
            stroke: '#3b82f6',
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          } as any)
          const commentText = new fabric.IText(pending.text, {
            fontSize: 11,
            fontFamily: 'Helvetica',
            fill: '#1e40af',
            left: 8,
            top: 10,
          } as any)
          const group = new fabric.Group([bodyRect, commentText], {
            left: pointer.x,
            top: pointer.y,
          } as any)
          ;(group as any).id = Date.now().toString()
          ;(group as any).isAnnotation = true
          ;(group as any).annotationType = 'textComment'
          canvas.add(group)
          canvas.setActiveObject(group)
          useEditPDFStore.getState().actions.setPendingAnnotation(null)
          useEditPDFStore.getState().actions.setSelectedTool('select')
        }
      } else if (selectedTool === 'callout') {
        const pending = useEditPDFStore.getState().pendingAnnotation
        if (pending) {
          const bodyRect = new fabric.Rect({
            width: 160,
            height: 50,
            fill: '#ffffff',
            stroke: '#374151',
            strokeWidth: 1.5,
            rx: 6,
            ry: 6,
          } as any)
          const pointerShape = new fabric.Triangle({
            width: 12,
            height: 10,
            fill: '#ffffff',
            stroke: '#374151',
            strokeWidth: 1.5,
            angle: 180,
            left: 20,
            top: -9,
          } as any)
          const calloutText = new fabric.IText(pending.text, {
            fontSize: 12,
            fontFamily: 'Helvetica',
            fill: '#1f2937',
            left: 10,
            top: 14,
          } as any)
          const group = new fabric.Group([bodyRect, pointerShape, calloutText], {
            left: pointer.x,
            top: pointer.y,
          } as any)
          ;(group as any).id = Date.now().toString()
          ;(group as any).isAnnotation = true
          ;(group as any).annotationType = 'callout'
          canvas.add(group)
          canvas.setActiveObject(group)
          useEditPDFStore.getState().actions.setPendingAnnotation(null)
          useEditPDFStore.getState().actions.setSelectedTool('select')
        }
      } else if (selectedTool === 'stamp') {
        const pending = useEditPDFStore.getState().pendingStamp
        if (pending) {
          const stampText = new fabric.IText(pending.text, {
            fontSize: 36,
            fontFamily: 'Impact',
            fill: pending.color,
            textAlign: 'center',
            fontWeight: 'bold',
            charSpacing: 100,
          } as any)
          const boundingRect = stampText.getBoundingRect()
          const padding = 12
          const rect = new fabric.Rect({
            width: (boundingRect.width || 150) + padding * 2,
            height: (boundingRect.height || 40) + padding * 2,
            rx: 8,
            ry: 8,
            fill: pending.bgColor || 'rgba(255,255,255,0.85)',
            stroke: pending.color,
            strokeWidth: 3,
            angle: -15,
          } as any)
          const group = new fabric.Group([rect, stampText], {
            left: pointer.x,
            top: pointer.y,
            angle: -15,
          } as any)
          ;(group as any).id = Date.now().toString()
          ;(group as any).isStamp = true
          canvas.add(group)
          canvas.setActiveObject(group)
          useEditPDFStore.getState().actions.setPendingStamp(null)
          useEditPDFStore.getState().actions.setSelectedTool('select')
        }
      } else if (selectedTool === 'polygon') {
        const sides = 6
        const radius = 40
        const points: { x: number; y: number }[] = []
        for (let i = 0; i < sides; i++) {
          const angle = (i * 2 * Math.PI) / sides - Math.PI / 2
          points.push({
            x: radius * Math.cos(angle),
            y: radius * Math.sin(angle),
          })
        }
        const polygon = new fabric.Polygon(points, {
          left: pointer.x,
          top: pointer.y,
          fill: 'transparent',
          stroke: '#000000',
          strokeWidth: 2,
        } as any)
        ;(polygon as any).id = Date.now().toString()
        canvas.add(polygon)
        canvas.setActiveObject(polygon)
        useEditPDFStore.getState().actions.setSelectedTool('select')
      } else if (selectedTool === 'arrowComment') {
        const pending = useEditPDFStore.getState().pendingAnnotation
        if (pending) {
          const line = new fabric.Line([pointer.x, pointer.y, pointer.x + 80, pointer.y], {
            stroke: '#dc2626',
            strokeWidth: 2,
          } as any)
          const head = new fabric.Triangle({
            width: 10,
            height: 8,
            fill: '#dc2626',
            left: pointer.x + 75,
            top: pointer.y - 4,
          } as any)
          const commentBg = new fabric.Rect({
            width: 140,
            height: 30,
            fill: '#fef2f2',
            stroke: '#dc2626',
            strokeWidth: 1,
            rx: 4,
            ry: 4,
            left: pointer.x + 90,
            top: pointer.y - 15,
          } as any)
          const commentText = new fabric.IText(pending.text, {
            fontSize: 10,
            fontFamily: 'Helvetica',
            fill: '#991b1b',
            left: pointer.x + 96,
            top: pointer.y - 9,
          } as any)
          const group = new fabric.Group([line, head, commentBg, commentText], {
            left: pointer.x,
            top: pointer.y - 15,
          } as any)
          ;(group as any).id = Date.now().toString()
          ;(group as any).isAnnotation = true
          ;(group as any).annotationType = 'arrowComment'
          canvas.add(group)
          canvas.setActiveObject(group)
          useEditPDFStore.getState().actions.setPendingAnnotation(null)
          useEditPDFStore.getState().actions.setSelectedTool('select')
        }
      } else if (selectedTool === 'crop') {
        const cropRect = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 200,
          height: 150,
          fill: 'rgba(0,0,0,0.3)',
          stroke: '#ffffff',
          strokeWidth: 2,
          strokeDashArray: [6, 3],
          selectable: true,
          hasControls: true,
        } as any)
        ;(cropRect as any).id = 'crop-overlay'
        ;(cropRect as any).isCropOverlay = true
        canvas.add(cropRect)
        canvas.setActiveObject(cropRect)
      }
    }
    
    let isDragging = false
    let lastX = 0
    let lastY = 0

    const onMouseDown = (opt: any) => {
      if (selectedTool === 'hand') {
        isDragging = true
        canvas.defaultCursor = 'grabbing'
        canvas.setCursor('grabbing')
        lastX = opt.e.clientX
        lastY = opt.e.clientY
      }
    }

    const onMouseMove = (opt: any) => {
      if (isDragging && selectedTool === 'hand') {
        const e = opt.e
        const container = containerRef.current
        if (container) {
          container.scrollLeft -= e.clientX - lastX
          container.scrollTop -= e.clientY - lastY
        }
        lastX = e.clientX
        lastY = e.clientY
      }
    }

    const onMouseUp = () => {
      if (selectedTool === 'hand') {
        isDragging = false
        canvas.defaultCursor = 'grab'
        canvas.setCursor('grab')
      }
    }

    canvas.on('mouse:down', handleCanvasClick)
    canvas.on('mouse:down', onMouseDown)
    canvas.on('mouse:move', onMouseMove)
    canvas.on('mouse:up', onMouseUp)
    
    return () => {
      canvas.off('mouse:down', handleCanvasClick)
      canvas.off('mouse:down', onMouseDown)
      canvas.off('mouse:move', onMouseMove)
      canvas.off('mouse:up', onMouseUp)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [selectedTool, pdfDoc, activePage])

  // 5. Apply Properties to Active Object
  const { activeObjectProps } = useEditPDFStore()
  useEffect(() => {
    const canvas = fabricCanvasRef.current
    if (!canvas) return
    const activeObj = canvas.getActiveObject()
    if (!activeObj || (activeObj as any).id === 'pdf-background') return
    
    let modified = false
    Object.keys(activeObjectProps).forEach(key => {
      const propValue = activeObjectProps[key as keyof typeof activeObjectProps]
      if ((activeObj as any)[key] !== propValue) {
        if (key === 'shadow' && typeof propValue === 'string') {
          activeObj.set('shadow', new fabric.Shadow({
            color: propValue,
            blur: 8,
            offsetX: 4,
            offsetY: 4
          }))
        } else {
          activeObj.set(key as any, propValue)
        }
        modified = true
      }
    })
    
    if (modified) {
      canvas.requestRenderAll()
      const json = (canvas as any).toJSON(['id', 'isSearchResult', 'pdfTextEdit', 'pdfOriginalBounds', 'pdfFontInfo', 'pdfImageEdit', 'pdfImageBounds', 'selectable', 'evented'])
      if (json.objects) {
        json.objects = json.objects.filter((obj: any) => obj.id !== 'pdf-background' && !obj.isSearchResult)
      }
      if (activePage) {
        savePageCanvas(activePage.id, json)
      }
    }
  }, [activeObjectProps, activePage?.id, savePageCanvas])

  // 6. Handle Pending Image Insert
  const { pendingImage, pendingStamp } = useEditPDFStore()
  useEffect(() => {
    if (!pendingImage || !fabricCanvasRef.current) return
    const canvas = fabricCanvasRef.current
    
    fabric.FabricImage.fromURL(pendingImage).then((img) => {
      // Divide current zoomed size by zoom to operate in base scale 1.0 coordinate space
      const canvasWidth = pageSize.width / zoom
      const canvasHeight = pageSize.height / zoom

      const maxWidth = canvasWidth ? canvasWidth * 0.8 : 400
      const maxHeight = canvasHeight ? canvasHeight * 0.8 : 400
      
      if (img.width! > maxWidth || img.height! > maxHeight) {
        const scale = Math.min(maxWidth / img.width!, maxHeight / img.height!)
        img.scale(scale)
      }
      
      img.set({
        left: canvasWidth ? canvasWidth / 2 - (img.width! * img.scaleX!) / 2 : 100,
        top: canvasHeight ? canvasHeight / 2 - (img.height! * img.scaleY!) / 2 : 100,
      } as any)
      ;(img as any).id = Date.now().toString()
      
      canvas.add(img)
      canvas.setActiveObject(img)
      canvas.requestRenderAll()
      
      useEditPDFStore.getState().actions.setSelectedTool('select')
      useEditPDFStore.getState().actions.setPendingImage(null)
      pushToHistory(canvas)
      captureThumbnail()
    }).catch(err => {
      console.error("Failed to load image onto canvas", err)
      useEditPDFStore.getState().actions.setPendingImage(null)
    })
  }, [pendingImage, pageSize, zoom])

  // 6b. Handle Pending Stamp Insert
  useEffect(() => {
    if (!pendingStamp || !fabricCanvasRef.current) return
    const canvas = fabricCanvasRef.current
    const state = useEditPDFStore.getState()
    const canvasWidth = pageSize.width / zoom
    const canvasHeight = pageSize.height / zoom

    const text = new fabric.IText(pendingStamp.text, {
      fontSize: 40,
      fontFamily: 'Impact',
      fill: pendingStamp.color,
      textAlign: 'center',
      fontWeight: 'bold',
      charSpacing: 100,
      stroke: '#000000',
      strokeWidth: 0.5,
    } as any)

    const padding = 12
    const boundingRect = text.getBoundingRect()
    const textWidth = boundingRect.width || 150
    const textHeight = boundingRect.height || 40

    const rect = new fabric.Rect({
      width: textWidth + padding * 2,
      height: textHeight + padding * 2,
      rx: 8,
      ry: 8,
      fill: pendingStamp.bgColor || 'rgba(255,255,255,0.85)',
      stroke: pendingStamp.color,
      strokeWidth: 3,
      angle: -15,
    } as any)

    const group = new fabric.Group([rect, text], {
      left: canvasWidth ? canvasWidth / 2 - (textWidth + padding * 2) / 2 : 100,
      top: canvasHeight ? canvasHeight / 2 - (textHeight + padding * 2) / 2 : 100,
      angle: -15,
    } as any)
    ;(group as any).id = Date.now().toString()
    ;(group as any).isStamp = true

    canvas.add(group)
    canvas.setActiveObject(group)
    canvas.requestRenderAll()

    state.actions.setPendingStamp(null)
    state.actions.setSelectedTool('select')
    pushToHistory(canvas)
    captureThumbnail()
  }, [pendingStamp, pageSize, zoom])

  // 6c. Handle Grid Overlay
  useEffect(() => {
    const canvas = fabricCanvasRef.current
    if (!canvas) return
    const state = useEditPDFStore.getState()

    canvas.getObjects().forEach((obj: any) => {
      if (obj.id === 'grid-overlay') canvas.remove(obj)
    })

    if (state.grid.visible) {
      const canvasWidth = pageSize.width / zoom
      const canvasHeight = pageSize.height / zoom
      const step = state.grid.size || 20
      const lines: fabric.FabricObject[] = []

      for (let x = 0; x <= canvasWidth; x += step) {
        const line = new fabric.Line([x, 0, x, canvasHeight], {
          stroke: 'rgba(0,0,0,0.08)',
          strokeWidth: 1,
          selectable: false,
          evented: false,
          excludeFromExport: true,
        } as any)
        ;(line as any).id = 'grid-overlay'
        lines.push(line)
      }
      for (let y = 0; y <= canvasHeight; y += step) {
        const line = new fabric.Line([0, y, canvasWidth, y], {
          stroke: 'rgba(0,0,0,0.08)',
          strokeWidth: 1,
          selectable: false,
          evented: false,
          excludeFromExport: true,
        } as any)
        ;(line as any).id = 'grid-overlay'
        lines.push(line)
      }
      lines.forEach(l => canvas.add(l))
      lines.forEach(l => canvas.sendObjectToBack(l))

      const bg = canvas.getObjects().find((o: any) => o.id === 'pdf-background')
      if (bg) canvas.sendObjectToBack(bg)

      canvas.requestRenderAll()
    } else {
      canvas.requestRenderAll()
    }
  }, [grid.visible, grid.size, pageSize, zoom])

  // 7. Search Highlighting Implementation
  useEffect(() => {
    const canvas = fabricCanvasRef.current
    if (!canvas || !searchQuery.trim()) return

    const performSearchHighlighting = async () => {
      const existingResults = canvas.getObjects().filter((obj: any) => obj.isSearchResult)
      existingResults.forEach(obj => canvas.remove(obj))

      if (activePage.originalPageNum === -1) return

      try {
        const page = await pdfDoc!.getPage(activePage.originalPageNum)
        const baseViewport = page.getViewport({ scale: 1.0, rotation: (page.rotate + activePage.rotation) % 360 })
        const textContent = await page.getTextContent()
        
        const q = searchQuery.toLowerCase()
        
        textContent.items.forEach((item: any) => {
          if (item.str && item.str.toLowerCase().includes(q)) {
            const transform = item.transform
            const tx = transform[4]
            const ty = transform[5]
            const [vx, vy] = baseViewport.convertToViewportPoint(tx, ty) // base coordinates
            
            const a = transform[0]
            const b = transform[1]
            const fontSize = Math.sqrt(a * a + b * b)
            const fontSizeInViewport = fontSize * baseViewport.scale
            const itemWidth = item.width * baseViewport.scale
            
            const highlightRect = new fabric.Rect({
              left: vx,
              top: vy - fontSizeInViewport,
              width: itemWidth || 50,
              height: fontSizeInViewport || 14,
              fill: 'rgba(255, 235, 59, 0.4)',
              stroke: '#ffeb3b',
              strokeWidth: 1,
              selectable: false,
              evented: false,
            } as any)
            ;(highlightRect as any).isSearchResult = true
            
            canvas.add(highlightRect)
          }
        })
        canvas.requestRenderAll()
      } catch (e) {
        console.warn("Search highlighting failed:", e)
      }
    }

    performSearchHighlighting()
  }, [searchQuery, searchTrigger, activePage?.id, pdfDoc])

  // 8. Keydown listener for shortcuts (Undo, Redo, Copy, Paste, Delete, Space-Pan)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement as HTMLElement | null
      const isInputActive = activeElement && (
        activeElement.tagName === 'INPUT' || 
        activeElement.tagName === 'TEXTAREA' || 
        activeElement.isContentEditable
      )

      const canvas = fabricCanvasRef.current
      if (!canvas) return

      if (e.code === 'Space' && !isInputActive) {
        isSpacePressedRef.current = true
        canvas.defaultCursor = 'grab'
        canvas.requestRenderAll()
        e.preventDefault()
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          // Redo
          const redoState = redoStackRef.current.pop()
          if (redoState) {
            isUndoRedoRef.current = true
            canvas.loadFromJSON(redoState).then(() => {
              // Re-apply correct dimensions and zoom
              canvas.setDimensions({ width: pageSize.width, height: pageSize.height })
              canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]

              const objects = canvas.getObjects()
              redoState.objects?.forEach((obj: any, idx: number) => {
                if (obj.id) (objects[idx] as any).id = obj.id
              })
              historyStackRef.current.push(redoState)
              canvas.requestRenderAll()
              isUndoRedoRef.current = false
              savePageCanvas(activePage.id, redoState)
              captureThumbnail()
            })
          }
        } else {
          // Undo
          if (historyStackRef.current.length > 1) {
            const currentState = historyStackRef.current.pop()
            redoStackRef.current.push(currentState)
            
            const prevState = historyStackRef.current[historyStackRef.current.length - 1]
            isUndoRedoRef.current = true
            canvas.loadFromJSON(prevState).then(() => {
              // Re-apply correct dimensions and zoom
              canvas.setDimensions({ width: pageSize.width, height: pageSize.height })
              canvas.viewportTransform = [zoom, 0, 0, zoom, 0, 0]

              const objects = canvas.getObjects()
              prevState.objects?.forEach((obj: any, idx: number) => {
                if (obj.id) (objects[idx] as any).id = obj.id
              })
              canvas.requestRenderAll()
              isUndoRedoRef.current = false
              savePageCanvas(activePage.id, prevState)
              captureThumbnail()
            })
          }
        }
        e.preventDefault()
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c' && !isInputActive) {
        const activeObj = canvas.getActiveObject()
        if (activeObj && (activeObj as any).id !== 'pdf-background') {
          activeObj.clone().then((cloned) => {
            clipboardRef.current = cloned
          })
          e.preventDefault()
        }
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v' && !isInputActive) {
        if (clipboardRef.current) {
          clipboardRef.current.clone().then((clonedObj: any) => {
            canvas.discardActiveObject()
            clonedObj.set({
              left: clonedObj.left! + 20,
              top: clonedObj.top! + 20,
              evented: true,
            })
            ;(clonedObj as any).id = Date.now().toString()
            if (clonedObj.type === 'activeSelection') {
              clonedObj.canvas = canvas
              clonedObj.forEachObject((obj: any) => {
                canvas.add(obj)
              })
              canvas.setActiveObject(clonedObj)
            } else {
              canvas.add(clonedObj)
              canvas.setActiveObject(clonedObj)
            }
            clipboardRef.current.left! += 20
            clipboardRef.current.top! += 20
            canvas.requestRenderAll()
            pushToHistory(canvas)
            captureThumbnail()
          })
          e.preventDefault()
        }
      }

      if ((e.key === 'Backspace' || e.key === 'Delete') && !isInputActive) {
        const activeObj = canvas.getActiveObject()
        if (activeObj && (activeObj as any).id !== 'pdf-background') {
          if (activeObj.type === 'i-text' && (activeObj as any).isEditing) {
            return
          }
          canvas.remove(activeObj)
          canvas.requestRenderAll()
          setActiveObject(null, null, {})
          pushToHistory(canvas)
          captureThumbnail()
          e.preventDefault()
        }
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePressedRef.current = false
        const canvas = fabricCanvasRef.current
        if (canvas) {
          canvas.defaultCursor = 'default'
          canvas.requestRenderAll()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [activePage?.id, savePageCanvas, setActiveObject, pageSize, zoom])

  return (
    <div 
      className="relative"
      style={{
        width: pageSize.width || 'auto',
        height: pageSize.height || 'auto',
      }}
    >
      <div 
        ref={containerRef} 
        className="bg-white shadow-xl absolute top-0 left-0"
        style={{ 
          width: pageSize.width || 'auto',
          height: pageSize.height || 'auto',
        }}
      >
        <canvas ref={canvasElementRef} />
      </div>
    </div>
  )
}
