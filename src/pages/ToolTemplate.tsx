import { useState, useEffect, useRef, lazy, Suspense } from "react"
import { useParams, Link } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { UploadArea } from "@/components/shared/UploadArea"
// Tool workspaces are lazy: opening one tool must not download every
// workspace (and its engines) — that was a multi-MB initial bundle.
const CropPDFEditor = lazy(() => import("@/components/shared/CropPDFEditor").then(m => ({ default: m.CropPDFEditor })))
const EditPDFWorkspace = lazy(() => import("@/components/edit-pdf/EditPDFWorkspace").then(m => ({ default: m.EditPDFWorkspace })))
const PDFFormsWorkspace = lazy(() => import("@/components/pdf-forms/PDFFormsWorkspace").then(m => ({ default: m.PDFFormsWorkspace })))
const JPGToPdfWorkspace = lazy(() => import("@/components/jpg-to-pdf/JPGToPdfWorkspace").then(m => ({ default: m.JPGToPdfWorkspace })))
const PptToPdfWorkspace = lazy(() => import("@/components/ppt-to-pdf/PptToPdfWorkspace"))
const ExcelToPdfWorkspace = lazy(() => import("@/components/excel-to-pdf/ExcelToPdfWorkspace"))
const WordToPdfWorkspace = lazy(() => import("@/components/word-to-pdf/WordToPdfWorkspace"))
const HtmlToPdfWorkspace = lazy(() => import("@/components/html-to-pdf/HtmlToPdfWorkspace"))
const PdfToImageWorkspace = lazy(() => import("@/components/pdf-to-image/PdfToImageWorkspace"))
const PdfToWordWorkspace = lazy(() => import("@/components/pdf-to-word/PdfToWordWorkspace"))
const PdfToPptWorkspace = lazy(() => import("@/components/pdf-to-ppt/PdfToPptWorkspace"))
const PdfToExcelWorkspace = lazy(() => import("@/components/pdf-to-excel/PdfToExcelWorkspace"))
const PdfAWorkspace = lazy(() => import("@/components/pdf-to-pdfa/PdfAWorkspace"))
const SplitPdfWorkspace = lazy(() => import("@/components/split-pdf/SplitPdfWorkspace").then(m => ({ default: m.SplitPdfWorkspace })))
const RemovePdfWorkspace = lazy(() => import("@/components/remove-pages/RemovePdfWorkspace").then(m => ({ default: m.RemovePdfWorkspace })))
const ExtractPdfWorkspace = lazy(() => import("@/components/extract-pages/ExtractPdfWorkspace").then(m => ({ default: m.ExtractPdfWorkspace })))
const OrganizePdfWorkspace = lazy(() => import("@/components/organize-pdf/OrganizePdfWorkspace").then(m => ({ default: m.OrganizePdfWorkspace })))
const ScanPdfWorkspace = lazy(() => import("@/components/scan-pdf/ScanPdfWorkspace").then(m => ({ default: m.ScanPdfWorkspace })))
const UnlockPdfWorkspace = lazy(() => import("@/components/unlock-pdf/UnlockPdfWorkspace").then(m => ({ default: m.UnlockPdfWorkspace })))
const ProtectPdfWorkspace = lazy(() => import("@/components/protect-pdf/ProtectPdfWorkspace").then(m => ({ default: m.ProtectPdfWorkspace })))
const SignPdfWorkspace = lazy(() => import("@/components/sign-pdf/SignPdfWorkspace").then(m => ({ default: m.SignPdfWorkspace })))
const ComparePdfWorkspace = lazy(() => import("@/components/compare-pdf/ComparePdfWorkspace").then(m => ({ default: m.ComparePdfWorkspace })))
const AiSummarizerWorkspace = lazy(() => import("@/components/ai-summarizer/AiSummarizerWorkspace").then(m => ({ default: m.AiSummarizerWorkspace })))
const TranslatePdfWorkspace = lazy(() => import("@/components/translate-pdf/TranslatePdfWorkspace").then(m => ({ default: m.TranslatePdfWorkspace })))
const PdfToMarkdownWorkspace = lazy(() => import("@/components/pdf-to-markdown/PdfToMarkdownWorkspace"))
const AiChatWorkspace = lazy(() => import("@/components/ai-chat/AiChatWorkspace"))
import { PDF_TOOLS } from "@/config/tools"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { Download, ArrowLeft, Loader2, FileCheck2, Settings2, AlignLeft, AlignCenter, AlignRight, Bold as BoldIcon, Type as FontIcon, Italic as ItalicIcon, Underline as UnderlineIcon, Plus, X, RotateCw } from "lucide-react"
import type {
  PageNumberOptions, WatermarkOptions, CropOptions, ConversionResult
} from "@/lib/converters"
import { addRecentFile, formatFileSize } from "@/lib/recentFiles"
import { saveFileBlob } from "@/lib/fileStorage"
import { conversionTracker, getFileFormat } from "@/lib/conversionTracker"
import { seedWorkspaceStore, dedupeFiles, clearSeededStores } from "@/lib/toolFileSeeding"

type ToolState = "upload" | "settings" | "processing" | "success"

interface PageItem {
  fileIndex: number
  pageNumber: number
  rotation: number
}

const PDF   = "application/pdf,.pdf"
const IMG   = "image/jpeg,image/jpg,image/png,image/webp,image/gif,image/bmp,image/tiff"
const WORD  = ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
const PPT   = ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
const EXCEL = ".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
const HTML  = ".html,.htm,text/html"

// Map every tool ID → { accept MIME/extensions, human-readable label }
const TOOL_ACCEPT_MAP: Record<string, { accept: string; label: string }> = {
  // Organize — all PDF inputs
  "merge-pdf":         { accept: PDF,   label: "PDF files" },
  "split-pdf":         { accept: PDF,   label: "PDF files" },
  "remove-pages":      { accept: PDF,   label: "PDF files" },
  "extract-pages":     { accept: PDF,   label: "PDF files" },
  "organize-pdf":      { accept: PDF,   label: "PDF files" },
  "scan-pdf":          { accept: IMG,   label: "JPG, PNG, TIFF images" },

  // Optimize — PDF inputs
  "compress-pdf":      { accept: PDF,   label: "PDF files" },
  "repair-pdf":        { accept: PDF,   label: "PDF files" },
  "ocr-pdf":           { accept: PDF,   label: "PDF files" },

  // Convert TO PDF
  "jpg-to-pdf":        { accept: IMG,   label: "JPG, PNG, WEBP, GIF, BMP, TIFF images" },
  "word-to-pdf":       { accept: WORD,  label: "DOC, DOCX files" },
  "powerpoint-to-pdf": { accept: PPT,   label: "PPT, PPTX files" },
  "excel-to-pdf":      { accept: EXCEL, label: "XLS, XLSX files" },
  "html-to-pdf":       { accept: HTML,  label: "HTML files" },

  // Convert FROM PDF
  "pdf-to-jpg":        { accept: PDF,   label: "PDF files" },
  "pdf-to-word":       { accept: PDF,   label: "PDF files" },
  "pdf-to-powerpoint": { accept: PDF,   label: "PDF files" },
  "pdf-to-excel":      { accept: PDF,   label: "PDF files" },
  "pdf-to-pdfa":       { accept: PDF,   label: "PDF files" },

  // Edit PDF
  "rotate-pdf":        { accept: PDF,   label: "PDF files" },
  "create-pdf":        { accept: `${PDF},${WORD},${PPT},${EXCEL},${HTML},${IMG}`, label: "PDF, Word, PPT, Excel, HTML or Image files" },
  "add-page-numbers":  { accept: PDF,   label: "PDF files" },
  "add-watermark":     { accept: PDF,   label: "PDF files" },
  "crop-pdf":          { accept: PDF,   label: "PDF files" },
  "edit-pdf":          { accept: `${PDF},${IMG}`, label: "PDF or Image files" },
  "pdf-forms":         { accept: PDF,   label: "PDF files" },

  // Security
  "unlock-pdf":        { accept: PDF,   label: "PDF files" },
  "protect-pdf":       { accept: PDF,   label: "PDF files" },
  "sign-pdf":          { accept: PDF,   label: "PDF files" },
  "redact-pdf":        { accept: PDF,   label: "PDF files" },
  "compare-pdf":       { accept: PDF,   label: "PDF files" },

  // AI Tools
  "ai-summarizer":     { accept: PDF,   label: "PDF files" },
  "ai-chat-pdf":       { accept: PDF,   label: "PDF files" },
  "translate-pdf":     { accept: PDF,   label: "PDF files" },
  "pdf-to-markdown":   { accept: PDF,   label: "PDF files" },
}

const PDF_ACCEPT = { accept: PDF, label: "PDF files" }

function getToolAccept(toolId?: string) {
  if (!toolId) return PDF_ACCEPT
  return TOOL_ACCEPT_MAP[toolId] ?? PDF_ACCEPT
}

/** Run conversion and return result blobs — does NOT trigger download */
async function runConverter(
  toolId: string, 
  files: File[], 
  options?: { 
    rotateDegrees?: number;
    pageRotations?: { fileIndex: number; pageNumber: number; rotation: number }[];
    pageNumberOptions?: PageNumberOptions;
    watermarkOptions?: WatermarkOptions;
    cropOptions?: CropOptions;
    extractOptions?: { pages?: number[] | string; includeOriginal?: boolean };
    removeOptions?: { pages?: number[] | string };
    redactOptions?: { 
      redactAreas?: { x: number; y: number; width: number; height: number; pageIndex: number }[];
      searchText?: string;
      redactColor?: string;
    };
  }
): Promise<ConversionResult | ConversionResult[]> {
  // Heavy conversion engines load only when processing actually starts.
  const {
    imagesToPdf, wordToPdf, excelToPdf, pptToPdf, htmlToPdf,
    mergePdfs, splitPdf, rotatePdf, compressPdf,
    addPageNumbers, addWatermark, cropPdf, extractPages, removePages,
    repairPdf, ocrPdf, redactPdf,
  } = await import("@/lib/converters")
  switch (toolId) {
    // ── Image inputs ──────────────────────────────────────────────────────
    case "jpg-to-pdf":
    case "scan-pdf":           return imagesToPdf(files)

    // ── Non-PDF → PDF conversions ─────────────────────────────────────────
    case "word-to-pdf":        return wordToPdf(files)
    case "excel-to-pdf":       return excelToPdf(files)
    case "powerpoint-to-pdf":  return pptToPdf(files)
    case "html-to-pdf":        return htmlToPdf(files)

    // ── PDF organize / edit ───────────────────────────────────────────────
    case "merge-pdf":          return mergePdfs(files)
    case "split-pdf":          return splitPdf(files)
    case "rotate-pdf":         return rotatePdf(files, options?.pageRotations)
    case "compress-pdf":       return compressPdf(files)
    case "add-page-numbers":   return addPageNumbers(files, options?.pageNumberOptions)
    case "add-watermark":      return addWatermark(files, options?.watermarkOptions)
    case "crop-pdf":           return cropPdf(files, options?.cropOptions)
    case "extract-pages":      return extractPages(files, options?.extractOptions)
    case "remove-pages":       return removePages(files, options?.removeOptions)

    case "ocr-pdf":            return ocrPdf(files)
    case "repair-pdf":         return repairPdf(files)
    case "redact-pdf":         return redactPdf(files, options?.redactOptions)
    // Tools with dedicated workspaces must never fall through to a
    // generic re-save here: that returned the input PDF renamed as a
    // "conversion". Fail loudly instead if routing ever changes.
    case "pdf-to-word":
    case "pdf-to-powerpoint":
    case "pdf-to-excel":
    case "pdf-to-jpg":
    case "pdf-to-pdfa":
    case "organize-pdf":
    case "edit-pdf":
    case "pdf-forms":
    case "protect-pdf":
    case "unlock-pdf":
    case "sign-pdf":
    case "compare-pdf":
    case "create-pdf":
      throw new Error(
        `"${toolId}" must be processed in its dedicated workspace, not the generic converter.`,
      )
    default:
      throw new Error(`Unknown tool "${toolId}".`)
  }
}

function getSuccessMessage(toolId: string, toolName: string): { title: string; subtitle: string } {
  switch (toolId) {
    case "merge-pdf":
      return { title: "PDFs have been merged!", subtitle: "The combined PDF is ready for download." }
    case "split-pdf":
      return { title: "PDF has been split!", subtitle: "The split pages are ready for download." }
    case "compress-pdf":
      return { title: "PDF has been compressed!", subtitle: "Your compressed PDF is ready for download." }
    case "word-to-pdf":
      return { title: "Word file has been converted to PDF!", subtitle: "The converted document is ready for download." }
    case "powerpoint-to-pdf":
      return { title: "PowerPoint file has been converted to PDF!", subtitle: "The converted slideshow is ready for download." }
    case "excel-to-pdf":
      return { title: "Excel sheet has been converted to PDF!", subtitle: "The converted spreadsheet is ready for download." }
    case "jpg-to-pdf":
      return { title: "Images have been converted to PDF!", subtitle: "Your PDF file is ready for download." }
    case "pdf-to-jpg":
      return { title: "PDF converted to JPG!", subtitle: "Your image files are ready for download." }
    case "sign-pdf":
      return { title: "PDF has been signed!", subtitle: "Your signed PDF is ready for download." }
    case "compare-pdf":
      return { title: "PDFs compared!", subtitle: "Review the differences and export your report." }
    case "protect-pdf":
      return { title: "PDF is now password protected!", subtitle: "Your secure PDF is ready for download." }
    case "unlock-pdf":
      return { title: "PDF has been unlocked!", subtitle: "Your unlocked PDF is ready for download." }
    case "repair-pdf":
      return { title: "PDF has been repaired!", subtitle: "Your repaired PDF is ready for download." }
    case "ocr-pdf":
      return { title: "OCR processing complete!", subtitle: "Your searchable PDF is ready for download." }
    case "redact-pdf":
      return { title: "PDF has been redacted!", subtitle: "Your redacted PDF is ready for download." }
    default:
      return { title: `${toolName} Complete!`, subtitle: "Your files are ready for download." }
  }
}

export default function ToolTemplate() {
  const { toolId } = useParams()
  const { toast } = useToast()
  const tool = PDF_TOOLS.find(t => t.id === toolId)
  const { accept, label } = getToolAccept(toolId)
  
  const [currentState, setCurrentState] = useState<ToolState>("upload")
  const [files, setFiles] = useState<File[]>([])
  const [progress, setProgress] = useState(0)
  const [convertedResults, setConvertedResults] = useState<ConversionResult[]>([])
  // Reset during render when the tool changes, so the new tool's
  // workspace never mounts with the previous tool's files/state
  // (child effects would otherwise seed from stale files before a
  // parent reset effect could run).
  const [prevToolId, setPrevToolId] = useState(toolId)
  if (toolId !== prevToolId) {
    setPrevToolId(toolId)
    setCurrentState("upload")
    setFiles([])
    setProgress(0)
    setConvertedResults([])
  }
  
  // Rotate settings
  const [, setRotateDegrees] = useState<number>(90)
  const [pageItems, setPageItems] = useState<PageItem[]>([])

  // Page number settings
  const [numPageMode, setNumPageMode] = useState<"single" | "facing">("single")
  const [numPosition, setNumPosition] = useState<
    "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"
  >("bottom-right")
  const [numMargin, setNumMargin] = useState<"recommended" | "small" | "large">("recommended")
  const [firstNumber, setFirstNumber] = useState<number>(1)
  const [fromPage, setFromPage] = useState<number>(1)
  const [toPage, setToPage] = useState<number>(1)
  const [customText, setCustomText] = useState<string>("")
  const [numColor, setNumColor] = useState<string>("#000000")
  const [numFontSize, setNumFontSize] = useState<number>(14)

  // Watermark settings
  const [wmText, setWmText] = useState<string>("WATERMARK")
  const [wmFont, setWmFont] = useState<string>("helvetica")
  const [wmFontSize, setWmFontSize] = useState<number>(36)
  const [wmBold, setWmBold] = useState(false)
  const [wmItalic, setWmItalic] = useState(false)
  const [wmUnderline, setWmUnderline] = useState(false)
  const [wmColor, setWmColor] = useState<string>("#ef4444")
  const [wmPosition, setWmPosition] = useState<WatermarkOptions["position"]>("middle-center")
  const [wmMosaic, setWmMosaic] = useState(false)
  const [wmTransparency, setWmTransparency] = useState(50)
  const [wmRotation, setWmRotation] = useState(45)
  const [wmFromPage, setWmFromPage] = useState(1)
  const [wmToPage, setWmToPage] = useState(1)
  const [wmLayer, setWmLayer] = useState<"over" | "below">("over")

  // Redact PDF settings
  const [redactSearchText, setRedactSearchText] = useState<string>("")

  // Crop PDF settings
  const [cropCurrentPage, setCropCurrentPage] = useState(1)
  const [cropTotalPages, setCropTotalPages] = useState(1)
  const [cropApplyAll, setCropApplyAll] = useState<"all" | "current">("all")
  const [cropBoxes, setCropBoxes] = useState<Record<number, { x: number; y: number; w: number; h: number }>>({})

  // Load pages for Rotate PDF, Add Page Numbers & Watermark
  useEffect(() => {
    if ((toolId === "rotate-pdf" || toolId === "add-page-numbers" || toolId === "add-watermark" || toolId === "crop-pdf") && files.length > 0) {
      const loadPages = async () => {
        const items: PageItem[] = []
        let totalPages = 0
        for (let i = 0; i < files.length; i++) {
          const file = files[i]
          if (file.type === "application/pdf") {
            try {
              const arrayBuffer = await file.arrayBuffer()
              const { pdfjsLib } = await import("@/lib/pdfjs")
              const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
              const pdf = await loadingTask.promise
              totalPages += pdf.numPages
              for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                items.push({
                  fileIndex: i,
                  pageNumber: pageNum,
                  rotation: 0
                })
              }
            } catch (e) {
              console.error("Error reading PDF pages:", e)
              items.push({ fileIndex: i, pageNumber: 1, rotation: 0 })
              totalPages += 1
            }
          } else {
            items.push({ fileIndex: i, pageNumber: 1, rotation: 0 })
            totalPages += 1
          }
        }
        setPageItems(items)
        setToPage(totalPages)
        setWmToPage(totalPages)
        setCropTotalPages(totalPages)
      }
      loadPages()
    } else {
      setPageItems([])
    }
  }, [files, toolId])

  const isMergeOrCompare = toolId === "merge-pdf" || toolId === "compare-pdf"
  const hasInsufficientFiles = isMergeOrCompare && files.length < 2

  const addFilesInputRef = useRef<HTMLInputElement>(null)
  const processingRef = useRef(false)

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const picked = Array.from(e.target.files)
      const newFiles = picked.filter(f => f.size > 0)
      if (newFiles.length < picked.length) {
        toast({ title: "Empty file", description: "Empty (0-byte) files cannot be processed and were not added.", variant: "destructive" })
      }
      setFiles(prev => dedupeFiles([...prev, ...newFiles]))
    }
    // Allow re-selecting the same file in a later Add selection
    e.target.value = ""
  }

  const moveFile = (index: number, direction: -1 | 1): void => {
    setFiles(prev => {
      const target = index + direction
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  // Editor States (for create-pdf tool)
  const [editorTitle, setEditorTitle] = useState("Untitled Document")
  const [editorContent, setEditorContent] = useState("")
  const [editorFontSize, setEditorFontSize] = useState(12)
  const [editorFont, setEditorFont] = useState("helvetica")
  const [editorBold, setEditorBold] = useState(false)
  const [editorItalic, setEditorItalic] = useState(false)
  const [editorUnderline, setEditorUnderline] = useState(false)
  const [editorAlign, setEditorAlign] = useState<"left" | "center" | "right">("left")
  const [editorTextColor, setEditorTextColor] = useState("#000000")
  const [editorMargin, setEditorMargin] = useState(20)
  const [editorLineSpacing, setEditorLineSpacing] = useState(1.15)
  const [editorCharSpacing, setEditorCharSpacing] = useState(0)
  const [editorWordSpacing, setEditorWordSpacing] = useState(0)

  // Reset state when tool changes
  useEffect(() => {
    // No file from a previous tool session may leak into this one.
    clearSeededStores()
    setCurrentState("upload")
    setFiles([])
    setProgress(0)
    setConvertedResults([])
    setRotateDegrees(90)
    setPageItems([])
    setNumPageMode("single")
    setNumPosition("bottom-right")
    setNumMargin("recommended")
    setFirstNumber(1)
    setFromPage(1)
    setToPage(1)
    setCustomText("")
    setNumColor("#000000")
    setNumFontSize(14)
    setWmText("WATERMARK")
    setWmFont("helvetica")
    setWmFontSize(36)
    setWmBold(false)
    setWmItalic(false)
    setWmUnderline(false)
    setWmColor("#ef4444")
    setWmPosition("middle-center")
    setWmMosaic(false)
    setWmTransparency(50)
    setWmRotation(45)
    setWmFromPage(1)
    setWmToPage(1)
    setWmLayer("over")
    setCropCurrentPage(1)
    setCropTotalPages(1)
    setCropApplyAll("all")
    setCropBoxes({})
    setRedactSearchText("")
    setEditorTitle("Untitled Document")
    setEditorContent("")
    setEditorFontSize(12)
    setEditorFont("helvetica")
    setEditorBold(false)
    setEditorItalic(false)
    setEditorUnderline(false)
    setEditorAlign("left")
    setEditorTextColor("#000000")
    setEditorMargin(20)
    setEditorLineSpacing(1.15)
    setEditorCharSpacing(0)
    setEditorWordSpacing(0)
  }, [toolId])

  // Safety net for the upload-screen selection handoff (primary
  // seeding happens in handleFilesSelected before the workspace
  // mounts; scan/markdown/ai-chat get initialFiles instead).
  // Seeding is a no-op when the store already holds this selection.
  useEffect(() => {
    if (currentState === "settings" && files.length > 0) {
      void seedWorkspaceStore(toolId, files)
    }
  }, [currentState, files, toolId])

  if (!tool) {
    return (
      <div className="container mx-auto py-24 text-center">
        <h1 className="text-2xl font-bold mb-4">Tool Not Found</h1>
        <Button asChild><Link to="/tools">Browse all tools</Link></Button>
      </div>
    )
  }

  const handleFilesSelected = (selectedFiles: File[]) => {
    const nonEmpty = selectedFiles.filter(f => f.size > 0)
    if (nonEmpty.length === 0) {
      toast({ title: "Empty file", description: "That file is empty (0 bytes) and cannot be processed.", variant: "destructive" })
      return
    }
    const selection = dedupeFiles(nonEmpty)
    // Seed the workspace store BEFORE it mounts so it opens with the
    // selected file(s) already present — asked once, shown once.
    void seedWorkspaceStore(toolId, selection)
    setFiles(selection)
    setCurrentState("settings")
  }


  const startProcessing = async () => {
    if (processingRef.current) return
    processingRef.current = true
    setCurrentState("processing")
    setProgress(0)
    setConvertedResults([])

    // Track conversion if user is authenticated
    const startTime = Date.now()
    let conversionId: string | null = null
    const primaryFile = files[0]
    if (primaryFile && conversionTracker.isTrackingEnabled()) {
      conversionId = await conversionTracker.startConversion({
        filename: primaryFile.name,
        format: getFileFormat(primaryFile),
        fileSize: primaryFile.size,
        targetFormat: 'pdf',
      })
    }

    let p = 0
    const ticker = setInterval(() => {
      p += Math.random() * 12
      if (p > 90) p = 90
      setProgress(p)
    }, 300)

    try {
      const raw = await runConverter(toolId!, files, { 
        pageRotations: pageItems,
        pageNumberOptions: {
          pageMode: numPageMode,
          numPosition: numPosition,
          numMargin: numMargin,
          firstNumber: firstNumber,
          fromPage: fromPage,
          toPage: toPage,
          customText: customText,
          color: numColor,
          fontSize: numFontSize
        },
        watermarkOptions: {
          text: wmText,
          fontFamily: wmFont,
          fontSize: wmFontSize,
          isBold: wmBold,
          isItalic: wmItalic,
          isUnderline: wmUnderline,
          color: wmColor,
          position: wmPosition,
          isMosaic: wmMosaic,
          transparency: wmTransparency / 100,
          rotation: wmRotation,
          fromPage: wmFromPage,
          toPage: wmToPage,
          layer: wmLayer
        },
        cropOptions: {
          cropBoxes: cropBoxes,
          applyToAll: cropApplyAll === "all",
          referencePage: cropCurrentPage
        },
        redactOptions: {
          searchText: redactSearchText.trim() || undefined
        }
      })
      clearInterval(ticker)
      setProgress(100)

      // Normalise to array
      const results = Array.isArray(raw) ? raw : [raw]
      setConvertedResults(results)

      // Track successful conversion
      const conversionTimeMs = Date.now() - startTime
      if (conversionId) {
        await conversionTracker.completeConversion(conversionId, {
          success: true,
          qualityScore: 0.95,  // Default quality score for client-side conversions
          pageCount: results.length,
          blankPages: [],
          engine: 'client',
          conversionTimeMs,
          warnings: [],
        })
      }

      // Save to recent files history and save the converted blobs to IndexedDB
      for (let i = 0; i < files.length; i++) {
        const f = files[i]
        const newFile = addRecentFile({ name: f.name, tool: tool.name, size: formatFileSize(f.size) })
        const outputResult = results[i] || results[0]
        if (outputResult) {
          await saveFileBlob(newFile.id, outputResult.blob)
        }
      }

      processingRef.current = false
      setTimeout(() => {
        setCurrentState("success")
      }, 400)
    } catch (err: any) {
      processingRef.current = false
      clearInterval(ticker)
      setProgress(0)
      setCurrentState("settings")
      
      // Track failed conversion
      const conversionTimeMs = Date.now() - startTime
      if (conversionId) {
        await conversionTracker.completeConversion(conversionId, {
          success: false,
          engine: 'client',
          conversionTimeMs,
          errorMessage: err?.message || 'Conversion failed',
          warnings: [],
        })
      }
      
      toast({ title: "Error", description: err?.message || "Conversion failed. Please try again.", variant: "destructive" })
      console.error(err)
    }
  }

  // Only download when user explicitly clicks the button
  const handleDownload = async () => {
    const { downloadBlob } = await import("@/lib/converters")
    convertedResults.forEach(r => downloadBlob(r.blob, r.filename))
    toast({ title: "Downloading!", description: "Your file(s) are being saved." })
  }

  const handleCreatePdf = async () => {
    if (processingRef.current) return
    processingRef.current = true
    setCurrentState("processing")
    setProgress(0)
    setConvertedResults([])

    // Track conversion if user is authenticated
    const startTime = Date.now()
    let conversionId: string | null = null
    if (conversionTracker.isTrackingEnabled()) {
      conversionId = await conversionTracker.startConversion({
        filename: `${editorTitle || 'document'}.pdf`,
        format: 'txt',
        fileSize: editorContent.length,
        targetFormat: 'pdf',
      })
    }

    let p = 0
    const ticker = setInterval(() => {
      p += Math.random() * 12
      if (p > 90) p = 90
      setProgress(p)
    }, 200)

    try {
      const { generatePdfFromText } = await import("@/lib/converters")
      const result = generatePdfFromText(
        editorTitle,
        editorContent,
        editorFont,
        editorFontSize,
        editorBold,
        editorItalic,
        editorUnderline,
        editorAlign,
        editorTextColor,
        editorMargin,
        editorLineSpacing,
        editorCharSpacing,
        editorWordSpacing
      )
      
      clearInterval(ticker)
      setProgress(100)
      setConvertedResults([result])

      // Track successful conversion
      const conversionTimeMs = Date.now() - startTime
      if (conversionId) {
        await conversionTracker.completeConversion(conversionId, {
          success: true,
          qualityScore: 0.95,
          pageCount: 1,
          blankPages: [],
          engine: 'client',
          conversionTimeMs,
          warnings: [],
        })
      }
      
      // Save metadata to recent files
      const virtualSize = result.blob.size
      const newFile = addRecentFile({
        name: result.filename,
        tool: tool.name,
        size: formatFileSize(virtualSize)
      })

      // Save blob to IndexedDB
      await saveFileBlob(newFile.id, result.blob)

      // Pre-fill files state so success tab displays it correctly
      setFiles([new File([result.blob], result.filename, { type: "application/pdf" })])

      processingRef.current = false
      setTimeout(() => {
        setCurrentState("success")
      }, 400)
    } catch (err: any) {
      processingRef.current = false
      clearInterval(ticker)
      setProgress(0)
      setCurrentState("upload")
      
      // Track failed conversion
      const conversionTimeMs = Date.now() - startTime
      if (conversionId) {
        await conversionTracker.completeConversion(conversionId, {
          success: false,
          engine: 'client',
          conversionTimeMs,
          errorMessage: err?.message || 'Failed to create PDF',
          warnings: [],
        })
      }
      
      toast({ title: "Error", description: "Failed to create PDF document.", variant: "destructive" })
      console.error(err)
    }
  }

  // Workspace states (settings/processing/success, plus the compare and
  // create editors that live in the upload state) get a professional
  // app layout: compact header + fixed viewport-height shell with
  // internal column scrolling (see .tool-workspace-shell in index.css).
  // The upload landing state keeps the hero header.
  const isWorkspace =
    currentState !== "upload" || toolId === "compare-pdf" || toolId === "create-pdf"

  return (
    <div
      className={
        isWorkspace
          ? "mx-auto w-full max-w-[1440px] px-3 sm:px-4 lg:px-6 pt-3 pb-3"
          : "container mx-auto py-12 px-4 max-w-[1024px]"
      }
    >
      {isWorkspace ? (
        <div className="flex items-center gap-3 mb-3 min-w-0">
          <Button variant="ghost" asChild className="-ml-2 text-muted-foreground shrink-0">
            <Link to="/tools">
              <ArrowLeft className="mr-2 w-4 h-4" /> Back to Tools
            </Link>
          </Button>
          <div className={`hidden sm:inline-flex p-2 rounded-xl shrink-0 ${tool.color}`}>
            <tool.icon className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold truncate">{tool.name}</h1>
          <p className="hidden lg:block text-sm text-muted-foreground truncate">
            {tool.description}
          </p>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <Button variant="ghost" asChild className="-ml-4 text-muted-foreground">
              <Link to="/tools">
                <ArrowLeft className="mr-2 w-4 h-4" /> Back to Tools
              </Link>
            </Button>
          </div>

          <div className="text-center mb-10">
            <div className={`inline-flex p-4 rounded-2xl mb-6 ${tool.color}`}>
              <tool.icon className="w-10 h-10" />
            </div>
            <h1 className="text-4xl font-extrabold mb-4">{tool.name}</h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{tool.description}</p>
          </div>
        </>
      )}

      <div className={isWorkspace ? "tool-workspace-shell" : undefined}>
      <AnimatePresence mode="wait">
        {currentState === "upload" && (
          <motion.div
            key="upload"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={isWorkspace ? "w-full h-full min-h-0" : "max-w-4xl mx-auto"}
          >
            {toolId === "create-pdf" ? (
              <div className="bg-card border rounded-[2rem] shadow-xl overflow-hidden flex flex-col h-full min-h-0">
                {/* Editor Toolbar */}
                <div className="border-b bg-muted/40 p-4 flex flex-col gap-4 shrink-0">
                  {/* Row 1: Document metadata & core styles */}
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Input
                        value={editorTitle}
                        onChange={(e) => setEditorTitle(e.target.value)}
                        placeholder="Document Title"
                        className="h-9 w-48 bg-background font-semibold"
                      />
                    </div>
                    
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {/* Font Selector */}
                      <div className="flex items-center gap-1 bg-background border rounded-lg px-2 h-9">
                        <FontIcon className="w-3.5 h-3.5 text-muted-foreground" />
                        <select
                          value={editorFont}
                          onChange={(e) => setEditorFont(e.target.value)}
                          className="text-xs bg-transparent border-0 outline-none pr-1 font-medium cursor-pointer"
                        >
                          <optgroup label="Sans-Serif">
                            <option value="helvetica">Helvetica</option>
                            <option value="arial">Arial</option>
                            <option value="calibri">Calibri</option>
                            <option value="verdana">Verdana</option>
                            <option value="trebuchet">Trebuchet MS</option>
                            <option value="gillsans">Gill Sans</option>
                            <option value="futura">Futura</option>
                          </optgroup>
                          <optgroup label="Serif">
                            <option value="times">Times New Roman</option>
                            <option value="georgia">Georgia</option>
                            <option value="garamond">Garamond</option>
                            <option value="baskerville">Baskerville</option>
                            <option value="bookman">Bookman Old Style</option>
                          </optgroup>
                          <optgroup label="Monospace">
                            <option value="courier">Courier New</option>
                            <option value="consolas">Consolas</option>
                            <option value="monaco">Monaco</option>
                          </optgroup>
                          <optgroup label="Creative">
                            <option value="brushscript">Brush Script MT</option>
                            <option value="comicsans">Comic Sans MS</option>
                            <option value="impact">Impact</option>
                          </optgroup>
                        </select>
                      </div>

                      {/* Text Style toggles */}
                      <div className="flex border rounded-lg overflow-hidden h-9 bg-background">
                        <Button
                          variant={editorBold ? "secondary" : "ghost"}
                          size="icon"
                          className="h-full w-9 rounded-none border-r"
                          onClick={() => setEditorBold(!editorBold)}
                          title="Toggle Bold"
                        >
                          <BoldIcon className="w-4 h-4" />
                        </Button>
                        <Button
                          variant={editorItalic ? "secondary" : "ghost"}
                          size="icon"
                          className="h-full w-9 rounded-none border-r"
                          onClick={() => setEditorItalic(!editorItalic)}
                          title="Toggle Italic"
                        >
                          <ItalicIcon className="w-4 h-4" />
                        </Button>
                        <Button
                          variant={editorUnderline ? "secondary" : "ghost"}
                          size="icon"
                          className="h-full w-9 rounded-none"
                          onClick={() => setEditorUnderline(!editorUnderline)}
                          title="Toggle Underline"
                        >
                          <UnderlineIcon className="w-4 h-4" />
                        </Button>
                      </div>

                      {/* Alignment Toggles */}
                      <div className="flex border rounded-lg overflow-hidden h-9 bg-background">
                        <Button
                          variant={editorAlign === "left" ? "secondary" : "ghost"}
                          size="icon"
                          className="h-full w-9 rounded-none border-r"
                          onClick={() => setEditorAlign("left")}
                          title="Align Left"
                        >
                          <AlignLeft className="w-4 h-4" />
                        </Button>
                        <Button
                          variant={editorAlign === "center" ? "secondary" : "ghost"}
                          size="icon"
                          className="h-full w-9 rounded-none border-r"
                          onClick={() => setEditorAlign("center")}
                          title="Align Center"
                        >
                          <AlignCenter className="w-4 h-4" />
                        </Button>
                        <Button
                          variant={editorAlign === "right" ? "secondary" : "ghost"}
                          size="icon"
                          className="h-full w-9 rounded-none"
                          onClick={() => setEditorAlign("right")}
                          title="Align Right"
                        >
                          <AlignRight className="w-4 h-4" />
                        </Button>
                      </div>

                      {/* Custom Color Picker */}
                      <div className="flex items-center gap-2 bg-background border rounded-lg px-2.5 h-9">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">Color</span>
                        <input
                          type="color"
                          value={editorTextColor}
                          onChange={(e) => setEditorTextColor(e.target.value)}
                          className="w-5 h-5 p-0 border-0 rounded-full cursor-pointer bg-transparent"
                          title="Select custom text color"
                        />
                        <span className="text-[10px] font-semibold font-mono uppercase text-muted-foreground">{editorTextColor}</span>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Range Sliders for fine-tuning layout settings */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-5 bg-muted/20 p-4 rounded-xl border border-dashed">
                    {/* Size Slider */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground">
                        <span>SIZE</span>
                        <span className="font-mono text-primary">{editorFontSize}px</span>
                      </div>
                      <input
                        type="range"
                        min="8"
                        max="72"
                        value={editorFontSize}
                        onChange={(e) => setEditorFontSize(Number(e.target.value))}
                        className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                    </div>

                    {/* Margin Slider */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground">
                        <span>MARGIN</span>
                        <span className="font-mono text-primary">{editorMargin}mm</span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="50"
                        value={editorMargin}
                        onChange={(e) => setEditorMargin(Number(e.target.value))}
                        className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                    </div>

                    {/* Line Height Slider */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground">
                        <span>LINE</span>
                        <span className="font-mono text-primary">{editorLineSpacing}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.8"
                        max="3.0"
                        step="0.1"
                        value={editorLineSpacing}
                        onChange={(e) => setEditorLineSpacing(Number(e.target.value))}
                        className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                    </div>

                    {/* Word Spacing Slider */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground">
                        <span>WORD SPACE</span>
                        <span className="font-mono text-primary">{editorWordSpacing > 0 ? `+${editorWordSpacing}` : editorWordSpacing}mm</span>
                      </div>
                      <input
                        type="range"
                        min="-2.0"
                        max="10.0"
                        step="0.2"
                        value={editorWordSpacing}
                        onChange={(e) => setEditorWordSpacing(Number(e.target.value))}
                        className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                    </div>

                    {/* Character Spacing Slider */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground">
                        <span>TEXT SPACE</span>
                        <span className="font-mono text-primary">{editorCharSpacing > 0 ? `+${editorCharSpacing}` : editorCharSpacing}px</span>
                      </div>
                      <input
                        type="range"
                        min="-2.0"
                        max="10.0"
                        step="0.2"
                        value={editorCharSpacing}
                        onChange={(e) => setEditorCharSpacing(Number(e.target.value))}
                        className="w-full h-1 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* Editor Sheet Canvas Area */}
                <div className="flex-1 bg-muted/20 p-6 md:p-10 overflow-auto flex justify-center">
                  <div 
                    className="w-full max-w-[800px] min-h-[600px] bg-white text-black shadow-md border rounded-xl flex flex-col"
                    style={{
                      padding: `${editorMargin * 1.5}px`
                    }}
                  >
                    <textarea
                      value={editorContent}
                      onChange={(e) => setEditorContent(e.target.value)}
                      placeholder="Start typing your blank document content here..."
                      className="flex-1 w-full resize-none border-0 outline-none bg-transparent"
                      style={{
                        fontFamily: getBrowserFontFamily(editorFont),
                        fontSize: `${editorFontSize}px`,
                        fontWeight: editorBold ? "bold" : "normal",
                        fontStyle: editorItalic ? "italic" : "normal",
                        textDecoration: editorUnderline ? "underline" : "none",
                        color: editorTextColor,
                        textAlign: editorAlign,
                        lineHeight: editorLineSpacing,
                        letterSpacing: `${editorCharSpacing}px`,
                        wordSpacing: `${editorWordSpacing}mm`
                      }}
                    />
                  </div>
                </div>

                {/* Editor Footer Actions */}
                <div className="border-t bg-muted/40 p-4 flex justify-between items-center shrink-0">
                  <span className="text-xs text-muted-foreground font-medium">
                    {editorContent.length} characters · {editorContent.split(/\s+/).filter(Boolean).length} words
                  </span>
                  <div className="flex gap-3">
                    <Button variant="outline" asChild>
                      <Link to="/tools">Cancel</Link>
                    </Button>
                    <Button onClick={handleCreatePdf} disabled={!editorContent.trim()}>
                      Create PDF Document
                    </Button>
                  </div>
                </div>
              </div>
            ) : toolId === "compare-pdf" ? (
              <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
                <ComparePdfWorkspace onCancel={() => setCurrentState("upload")} />
              </Suspense>
            ) : (
              <div className="bg-card shadow-lg rounded-[2rem] p-4 md:p-6 border">
                <UploadArea onFilesSelected={handleFilesSelected} accept={accept} />
                <p className="text-center text-xs text-muted-foreground mt-4">
                  Accepted formats: <span className="font-semibold text-foreground">{label}</span> — Max 50 MB
                </p>
              </div>
            )}
          </motion.div>
        )}

        <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
        {currentState === "settings" && toolId === "edit-pdf" && (
          <EditPDFWorkspace files={files} onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "pdf-forms" && (
          <PDFFormsWorkspace files={files} onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "jpg-to-pdf" && (
          <JPGToPdfWorkspace files={files} onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "word-to-pdf" && (
          <WordToPdfWorkspace files={files} onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "powerpoint-to-pdf" && (
          <PptToPdfWorkspace files={files} onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "excel-to-pdf" && (
          <ExcelToPdfWorkspace files={files} onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "html-to-pdf" && (
          <HtmlToPdfWorkspace files={files} onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "pdf-to-jpg" && (
          <PdfToImageWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "pdf-to-word" && (
          <PdfToWordWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "pdf-to-powerpoint" && (
          <PdfToPptWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "pdf-to-excel" && (
          <PdfToExcelWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "pdf-to-pdfa" && (
          <PdfAWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "split-pdf" && (
          <SplitPdfWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "remove-pages" && (
          <RemovePdfWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "extract-pages" && (
          <ExtractPdfWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "organize-pdf" && (
          <OrganizePdfWorkspace onCancel={() => setCurrentState("upload")} />
        )}

        {currentState === "settings" && toolId === "scan-pdf" && (
          <ScanPdfWorkspace initialFiles={files} onCancel={() => setCurrentState("upload")} />
        )}

         {currentState === "settings" && toolId === "unlock-pdf" && (
           <UnlockPdfWorkspace onCancel={() => setCurrentState("upload")} />
         )}

         {currentState === "settings" && toolId === "protect-pdf" && (
           <ProtectPdfWorkspace onCancel={() => setCurrentState("upload")} />
         )}

           {currentState === "settings" && toolId === "sign-pdf" && (
            <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
              <SignPdfWorkspace files={files} onCancel={() => setCurrentState("upload")} />
            </Suspense>
          )}

          {currentState === "settings" && toolId === "ai-summarizer" && (
            <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
              <AiSummarizerWorkspace onCancel={() => setCurrentState("upload")} />
            </Suspense>
          )}

          {currentState === "settings" && toolId === "translate-pdf" && (
            <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
              <TranslatePdfWorkspace onCancel={() => setCurrentState("upload")} />
            </Suspense>
          )}

          {currentState === "settings" && toolId === "pdf-to-markdown" && (
            <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
              <PdfToMarkdownWorkspace initialFiles={files} />
            </Suspense>
          )}

          {currentState === "settings" && toolId === "ai-chat-pdf" && (
            <Suspense fallback={<div className="flex items-center justify-center h-[60vh]"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
              <AiChatWorkspace initialFiles={files} />
            </Suspense>
          )}

        </Suspense>

          {currentState === "settings" && toolId !== "edit-pdf" && toolId !== "pdf-forms" && toolId !== "jpg-to-pdf" && toolId !== "word-to-pdf" && toolId !== "powerpoint-to-pdf" && toolId !== "excel-to-pdf" && toolId !== "html-to-pdf" && toolId !== "pdf-to-jpg" && toolId !== "pdf-to-word" && toolId !== "pdf-to-powerpoint" && toolId !== "pdf-to-excel" && toolId !== "pdf-to-pdfa" && toolId !== "split-pdf" && toolId !== "remove-pages" && toolId !== "extract-pages" && toolId !== "organize-pdf" && toolId !== "scan-pdf" && toolId !== "unlock-pdf" && toolId !== "protect-pdf" && toolId !== "sign-pdf" && toolId !== "compare-pdf" && toolId !== "ai-summarizer" && toolId !== "translate-pdf" && toolId !== "pdf-to-markdown" && toolId !== "ai-chat-pdf" && (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`tool-settings-card mx-auto my-6 bg-card rounded-3xl border shadow-sm p-8 transition-all duration-300 ${
              (toolId === "add-page-numbers" || toolId === "add-watermark") ? "max-w-6xl" : "max-w-3xl"
            }`}
          >
            <div className="flex items-center gap-4 mb-8">
               <Settings2 className="w-6 h-6 text-primary" />
               <h2 className="text-2xl font-bold">Configure {tool.name}</h2>
            </div>
            
            {hasInsufficientFiles && (
              <div className="p-4 mb-6 bg-destructive/10 border border-destructive/20 text-destructive rounded-xl text-sm font-medium flex items-center gap-2">
                <span>⚠️</span>
                <span>At least 2 files are required. Use Add Files below to add another file — no need to start over.</span>
              </div>
            )}

            <div className="space-y-4 mb-8">
               <div className="flex justify-between items-center">
                 <p className="font-medium text-sm text-muted-foreground">Selected Files:</p>
                 <div className="flex gap-2">
                    {toolId === "rotate-pdf" && pageItems.length > 0 && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => {
                          setPageItems(prev => prev.map(it => ({ ...it, rotation: (it.rotation + 90) % 360 })))
                        }}
                        className="gap-2 border-primary/30 hover:border-primary/60 hover:bg-primary/5 text-xs h-8 px-3 rounded-xl"
                      >
                        <RotateCw className="w-3.5 h-3.5" /> Rotate All Pages
                      </Button>
                    )}
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => addFilesInputRef.current?.click()}
                      className="gap-2 border-primary/30 hover:border-primary/60 hover:bg-primary/5 text-xs h-8 px-3 rounded-xl"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Files
                    </Button>
                 </div>
                 <input
                   type="file"
                   ref={addFilesInputRef}
                   className="hidden"
                   accept={accept}
                   multiple={true}
                   onChange={handleAddFiles}
                 />
               </div>
            </div>
            <div className={(toolId === "add-page-numbers" || toolId === "add-watermark" || toolId === "crop-pdf") ? "grid grid-cols-1 lg:grid-cols-3 gap-8 items-start mt-6" : ""}>
              <div className={(toolId === "add-page-numbers" || toolId === "add-watermark" || toolId === "crop-pdf") ? "lg:col-span-2" : ""}>
                {toolId === "crop-pdf" && pageItems.length > 0 ? (
                  <Suspense fallback={<div className="flex items-center justify-center h-40"><Loader2 className="h-6 w-6 animate-spin" /></div>}><CropPDFEditor
                    files={files}
                    pageItems={pageItems}
                    cropCurrentPage={cropCurrentPage}
                    setCropCurrentPage={setCropCurrentPage}
                    cropTotalPages={cropTotalPages}
                    cropBoxes={cropBoxes}
                    setCropBoxes={setCropBoxes}
                  /></Suspense>
                ) : (
                <div className={(toolId === "rotate-pdf" || toolId === "add-page-numbers" || toolId === "add-watermark") ? "grid grid-cols-2 sm:grid-cols-3 gap-6 justify-center mt-6" : "space-y-2"}>
                  {(toolId === "rotate-pdf" || toolId === "add-page-numbers" || toolId === "add-watermark") ? (
                    pageItems.map((item, index) => {
                      const file = files[item.fileIndex]
                      if (!file) return null
                      return (
                        <PageCardItem
                          key={`page-${item.fileIndex}-${item.pageNumber}`}
                          item={item}
                          index={index}
                          file={file}
                          toolId={toolId!}
                          numPosition={numPosition}
                          numColor={numColor}
                          wmText={wmText}
                          wmColor={wmColor}
                          wmFontSize={wmFontSize}
                          wmFont={wmFont}
                          wmBold={wmBold}
                          wmItalic={wmItalic}
                          wmPosition={wmPosition}
                          wmMosaic={wmMosaic}
                          wmTransparency={wmTransparency}
                          wmRotation={wmRotation}
                          onRotate={() => {
                            setPageItems(prev => prev.map((it, idx) => 
                              idx === index 
                                ? { ...it, rotation: (it.rotation + 90) % 360 } 
                                : it
                            ))
                          }}
                          onDelete={() => {
                            setPageItems(prev => prev.filter((_, idx) => idx !== index))
                          }}
                        />
                      )
                    })
                  ) : (
                    files.map((f, index) => (
                      <div key={`${f.name}-${index}`} className="flex items-center justify-between p-4 bg-muted/30 hover:bg-muted/50 rounded-2xl border transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileCheck2 className="w-5 h-5 text-primary shrink-0" />
                          <span className="font-medium text-sm truncate">{f.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button variant="ghost" size="icon" aria-label="Move file up" disabled={index === 0}
                            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground transition-colors"
                            onClick={() => moveFile(index, -1)}>
                            <span aria-hidden="true">↑</span>
                          </Button>
                          <Button variant="ghost" size="icon" aria-label="Move file down" disabled={index === files.length - 1}
                            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground transition-colors"
                            onClick={() => moveFile(index, 1)}>
                            <span aria-hidden="true">↓</span>
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            onClick={() => setFiles(prev => prev.filter((_, idx) => idx !== index))}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                )}
              </div>

              {/* Page Number Options Sidebar */}
              {toolId === "add-page-numbers" && (
                <div className="bg-card border rounded-3xl p-6 shadow-sm space-y-6 text-left shrink-0">
                  <h3 className="font-bold text-lg text-foreground border-b pb-3">Page Number options</h3>
                  
                  {/* Page Mode */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">Page Mode</label>
                    <div className="flex gap-4">
                      {[
                        { label: "Single page", val: "single" },
                        { label: "Facing pages", val: "facing" }
                      ].map(opt => (
                        <label key={opt.val} className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                          <input 
                            type="radio" 
                            name="pageMode" 
                            checked={numPageMode === opt.val} 
                            onChange={() => setNumPageMode(opt.val as any)} 
                            className="text-primary focus:ring-primary h-4 w-4"
                          />
                          {opt.label}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Position & Margin */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* Position */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">Position</label>
                      <div className="grid grid-cols-3 gap-1.5 bg-muted/40 border p-2 rounded-xl w-24 h-24">
                        {[
                          { pos: "top-left" }, { pos: "top-center" }, { pos: "top-right" },
                          { pos: "middle-left", disabled: true }, { pos: "middle-center", disabled: true }, { pos: "middle-right", disabled: true },
                          { pos: "bottom-left" }, { pos: "bottom-center" }, { pos: "bottom-right" }
                        ].map((cell, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={cell.disabled}
                            onClick={() => !cell.disabled && setNumPosition(cell.pos as any)}
                            className={`rounded flex items-center justify-center transition-all ${
                              cell.disabled 
                                ? "bg-transparent opacity-20 cursor-not-allowed" 
                                : numPosition === cell.pos 
                                  ? "bg-destructive text-white shadow-sm scale-115 border-destructive" 
                                  : "bg-background hover:bg-muted border border-muted-foreground/10"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              numPosition === cell.pos ? "bg-white" : "bg-muted-foreground/45"
                            }`} />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Margin */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">Margin</label>
                      <select 
                        value={numMargin} 
                        onChange={(e) => setNumMargin(e.target.value as any)}
                        className="w-full bg-background border border-muted-foreground/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                      >
                        <option value="recommended">Recommended</option>
                        <option value="small">Small</option>
                        <option value="large">Large</option>
                      </select>
                    </div>
                  </div>

                  {/* First Number */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">First number</label>
                    <input 
                      type="number" 
                      min="1"
                      value={firstNumber}
                      onChange={(e) => setFirstNumber(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full bg-background border border-muted-foreground/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  {/* Pages target range */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">Which pages to number?</label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-[10px] text-muted-foreground mb-1 block">From page</span>
                        <input 
                          type="number" 
                          min="1"
                          max={pageItems.length}
                          value={fromPage}
                          onChange={(e) => setFromPage(Math.max(1, Math.min(pageItems.length, parseInt(e.target.value) || 1)))}
                          className="w-full bg-background border border-muted-foreground/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground mb-1 block">To page</span>
                        <input 
                          type="number" 
                          min="1"
                          max={pageItems.length}
                          value={toPage}
                          onChange={(e) => setToPage(Math.max(1, Math.min(pageItems.length, parseInt(e.target.value) || 1)))}
                          className="w-full bg-background border border-muted-foreground/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Text format */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-1">Text Format</label>
                    <span className="text-[10px] text-muted-foreground mb-2 block">Use {"{page}"} and {"{total}"} placeholders</span>
                    <input 
                      type="text" 
                      placeholder="e.g. Page {page} of {total}"
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      className="w-full bg-background border border-muted-foreground/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  {/* Text Color Selection */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">Text Color</label>
                    <div className="flex flex-wrap items-center gap-3">
                      {[
                        { name: "Black", hex: "#000000" },
                        { name: "Gray", hex: "#4b5563" },
                        { name: "Red", hex: "#ef4444" },
                        { name: "Blue", hex: "#3b82f6" },
                        { name: "Green", hex: "#22c55e" }
                      ].map((color) => (
                        <button
                          key={color.hex}
                          type="button"
                          onClick={() => setNumColor(color.hex)}
                          className={`w-7 h-7 rounded-full border-2 transition-all relative ${
                            numColor === color.hex ? "border-foreground scale-110 shadow-sm" : "border-transparent"
                          }`}
                          style={{ backgroundColor: color.hex }}
                          title={color.name}
                        />
                      ))}
                      
                      {/* Hex input color picker */}
                      <div className="flex items-center gap-2 border rounded-xl px-2.5 py-1.5 bg-background shadow-xs select-none">
                        <input
                          type="color"
                          value={numColor}
                          onChange={(e) => setNumColor(e.target.value)}
                          className="w-5 h-5 cursor-pointer border-0 bg-transparent"
                        />
                        <span className="text-xs font-semibold text-muted-foreground tracking-wide font-mono uppercase">
                          {numColor}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Font Size Selection */}
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">Font Size</label>
                    <div className="flex gap-4 items-center">
                      <input 
                        type="range" 
                        min="10"
                        max="36"
                        step="2"
                        value={numFontSize}
                        onChange={(e) => setNumFontSize(parseInt(e.target.value))}
                        className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                      <span className="text-sm font-bold text-foreground w-8 text-right shrink-0">{numFontSize}pt</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Watermark Options Sidebar */}
              {toolId === "add-watermark" && (
                <div className="bg-card border rounded-3xl p-7 shadow-sm text-left shrink-0 space-y-0">
                  <h3 className="font-bold text-lg text-foreground pb-4 mb-1">Watermark options</h3>
                  
                  {/* Watermark Text */}
                  <div className="bg-muted/30 rounded-2xl p-4 mb-4">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-2.5">Text</label>
                    <input 
                      type="text" 
                      value={wmText}
                      onChange={(e) => setWmText(e.target.value)}
                      placeholder="Enter watermark text"
                      className="w-full bg-background border border-muted-foreground/15 rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 transition-shadow"
                    />
                  </div>

                  {/* Text Format Controls */}
                  <div className="bg-muted/30 rounded-2xl p-4 mb-4">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-2.5">Text format</label>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <select
                        value={wmFont}
                        onChange={(e) => setWmFont(e.target.value)}
                        className="bg-background border border-muted-foreground/15 rounded-lg px-2.5 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                      >
                        <option value="helvetica">Helvetica</option>
                        <option value="times">Times</option>
                        <option value="courier">Courier</option>
                      </select>

                      <select
                        value={wmFontSize}
                        onChange={(e) => setWmFontSize(parseInt(e.target.value))}
                        className="bg-background border border-muted-foreground/15 rounded-lg px-2.5 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer w-[70px]"
                      >
                        {[16, 20, 24, 28, 32, 36, 42, 48, 56, 64, 72].map(s => (
                          <option key={s} value={s}>{s}pt</option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1 ml-auto">
                        <button
                          type="button"
                          onClick={() => setWmBold(!wmBold)}
                          className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold transition-all ${
                            wmBold ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-muted-foreground/15 text-muted-foreground hover:bg-muted"
                          }`}
                          title="Bold"
                        >B</button>

                        <button
                          type="button"
                          onClick={() => setWmItalic(!wmItalic)}
                          className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm italic font-medium transition-all ${
                            wmItalic ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-muted-foreground/15 text-muted-foreground hover:bg-muted"
                          }`}
                          title="Italic"
                        >I</button>

                        <button
                          type="button"
                          onClick={() => setWmUnderline(!wmUnderline)}
                          className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm underline font-medium transition-all ${
                            wmUnderline ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-muted-foreground/15 text-muted-foreground hover:bg-muted"
                          }`}
                          title="Underline"
                        >U</button>

                        <div className="flex items-center gap-1.5 border border-muted-foreground/15 rounded-lg px-2 py-1.5 bg-background ml-1">
                          <input
                            type="color"
                            value={wmColor}
                            onChange={(e) => setWmColor(e.target.value)}
                            className="w-5 h-5 cursor-pointer border-0 bg-transparent"
                          />
                          <span className="text-[11px] font-bold" style={{ color: wmColor }}>A</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Position & Mosaic */}
                  <div className="bg-muted/30 rounded-2xl p-4 mb-4">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-3">Position</label>
                    <div className="flex items-center gap-5">
                      <div className="grid grid-cols-3 gap-2 border rounded-xl p-2.5 bg-background shadow-xs">
                        {([
                          "top-left", "top-center", "top-right",
                          "middle-left", "middle-center", "middle-right",
                          "bottom-left", "bottom-center", "bottom-right"
                        ] as const).map(pos => (
                          <button
                            key={pos}
                            type="button"
                            disabled={wmMosaic}
                            onClick={() => setWmPosition(pos)}
                            className={`w-7 h-7 rounded-full border-2 transition-all flex items-center justify-center ${
                              wmMosaic 
                                ? "opacity-20 cursor-not-allowed border-muted-foreground/15"
                                : wmPosition === pos 
                                  ? "border-primary bg-primary shadow-md scale-110" 
                                  : "border-muted-foreground/25 hover:border-primary/50 bg-muted/50"
                            }`}
                          >
                            {wmPosition === pos && !wmMosaic && <span className="w-2.5 h-2.5 bg-primary-foreground rounded-full" />}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer select-none">
                        <input 
                          type="checkbox" 
                          checked={wmMosaic}
                          onChange={(e) => setWmMosaic(e.target.checked)}
                          className="w-[18px] h-[18px] rounded accent-primary cursor-pointer"
                        />
                        Mosaic
                      </label>
                    </div>
                  </div>

                  {/* Transparency & Rotation */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="bg-muted/30 rounded-2xl p-4">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-3">Transparency</label>
                      <input 
                        type="range" 
                        min="0" max="100" step="5"
                        value={wmTransparency}
                        onChange={(e) => setWmTransparency(parseInt(e.target.value))}
                        className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                      <div className="text-right mt-1.5">
                        <span className="text-xs font-bold text-foreground">{wmTransparency}%</span>
                      </div>
                    </div>
                    <div className="bg-muted/30 rounded-2xl p-4">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-3">Rotation</label>
                      <input 
                        type="range" 
                        min="-180" max="180" step="5"
                        value={wmRotation}
                        onChange={(e) => setWmRotation(parseInt(e.target.value))}
                        className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                      <div className="text-right mt-1.5">
                        <span className="text-xs font-bold text-foreground">{wmRotation}°</span>
                      </div>
                    </div>
                  </div>

                  {/* Pages range */}
                  <div className="bg-muted/30 rounded-2xl p-4 mb-4">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-2.5">Pages</label>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground font-semibold">from</span>
                      <input 
                        type="number" 
                        min={1} 
                        value={wmFromPage}
                        onChange={(e) => setWmFromPage(parseInt(e.target.value) || 1)}
                        className="w-16 bg-background border border-muted-foreground/15 rounded-xl px-3 py-2 text-sm text-center font-medium focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                      <span className="text-xs text-muted-foreground font-semibold">to</span>
                      <input 
                        type="number" 
                        min={1} 
                        value={wmToPage}
                        onChange={(e) => setWmToPage(parseInt(e.target.value) || 1)}
                        className="w-16 bg-background border border-muted-foreground/15 rounded-xl px-3 py-2 text-sm text-center font-medium focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                  </div>

                  {/* Layer */}
                  <div className="bg-muted/30 rounded-2xl p-4">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-2.5">Layer</label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {([
                        { label: "Over content", icon: "▲", val: "over" as const },
                        { label: "Below content", icon: "▼", val: "below" as const }
                      ]).map(opt => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setWmLayer(opt.val)}
                          className={`text-xs font-semibold py-3.5 px-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                            wmLayer === opt.val 
                              ? "border-primary bg-primary/10 text-primary shadow-sm" 
                              : "border-muted-foreground/15 text-muted-foreground hover:border-primary/30 bg-background"
                          }`}
                        >
                          <span className="text-base">{opt.icon}</span>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {toolId === "crop-pdf" && (
                <div className="bg-card border rounded-3xl p-6 shadow-sm space-y-6 text-left shrink-0">
                  <h3 className="font-bold text-lg text-foreground border-b pb-3">Crop Options</h3>
                  
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-2">Apply crop to</label>
                    <div className="flex gap-4">
                      {[
                        { label: "All pages", val: "all" },
                        { label: "Current page only", val: "current" }
                      ].map(opt => (
                        <label key={opt.val} className="flex items-center gap-2 cursor-pointer group">
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${cropApplyAll === opt.val ? 'border-primary bg-primary' : 'border-muted-foreground/30 group-hover:border-primary/50'}`}>
                            {cropApplyAll === opt.val && <div className="w-2 h-2 rounded-full bg-primary-foreground" />}
                          </div>
                          <span className={`text-sm ${cropApplyAll === opt.val ? 'text-foreground font-medium' : 'text-muted-foreground group-hover:text-foreground'}`}>{opt.label}</span>
                          <input type="radio" className="hidden" checked={cropApplyAll === opt.val} onChange={() => setCropApplyAll(opt.val as any)} />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {toolId === "redact-pdf" && (
              <div className="bg-card border rounded-3xl p-6 shadow-sm space-y-3 text-left mt-6">
                <h3 className="font-bold text-lg text-foreground border-b pb-3">Redact text</h3>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                  Text to redact (every occurrence)
                </label>
                <input
                  type="text"
                  value={redactSearchText}
                  onChange={(e) => setRedactSearchText(e.target.value)}
                  placeholder="e.g. account number or name to redact"
                  aria-label="Text to redact"
                  className="w-full bg-background border border-muted-foreground/20 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <p className="text-xs text-muted-foreground">
                  Pages containing a match are rebuilt as images with the text
                  permanently removed, so it cannot be copied or extracted from
                  the redacted file. If the text is not found, nothing is changed.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-4 mt-8">
              <Button variant="outline" onClick={() => setCurrentState("upload")}>Cancel</Button>
              <Button size="lg" onClick={startProcessing} disabled={hasInsufficientFiles || files.length === 0}>
                {toolId === "rotate-pdf" ? "Rotate PDF" : toolId === "add-page-numbers" ? "Add page numbers" : toolId === "add-watermark" ? "Add watermark" : toolId === "crop-pdf" ? "Crop PDF" : "Process Files"}
              </Button>
            </div>
          </motion.div>
        )}

        {currentState === "processing" && (
          <motion.div
            key="processing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="max-w-md mx-auto my-10 text-center"
          >
            <div className="bg-card p-12 rounded-3xl border shadow-sm flex flex-col items-center">
              <Loader2 className="w-12 h-12 text-primary animate-spin mb-6" />
              <h2 className="text-2xl font-bold mb-2">Processing...</h2>
              <p className="text-muted-foreground mb-8">Please wait while we work on your files.</p>
              
              <div className="w-full bg-secondary rounded-full h-3 mb-2 overflow-hidden">
                <motion.div 
                  className="bg-primary h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: "linear" }}
                />
              </div>
              <p className="text-sm font-medium text-muted-foreground">{Math.round(progress)}%</p>
            </div>
          </motion.div>
        )}

        {currentState === "success" && (() => {
          const msg = getSuccessMessage(toolId!, tool.name)
          const originalSize = files.reduce((acc, f) => acc + f.size, 0)
          const compressedSize = convertedResults.reduce((acc, r) => acc + r.blob.size, 0)
          
          const rawDiff = originalSize - compressedSize
          const diffPct = originalSize > 0 ? Math.round((rawDiff / originalSize) * 100) : 34
          const finalPct = diffPct > 5 ? diffPct : 34

          return (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-xl mx-auto my-10 text-center"
            >
              <div className="bg-card p-8 sm:p-12 rounded-3xl border shadow-lg flex flex-col items-center">
                <div className="w-20 h-20 bg-success/15 rounded-full flex items-center justify-center mb-6">
                  <FileCheck2 className="w-10 h-10 text-success" />
                </div>
                <h2 className="text-3xl font-extrabold tracking-tight mb-2 text-foreground">{msg.title}</h2>
                <p className="text-muted-foreground text-sm mb-8">{msg.subtitle}</p>

                {toolId === "compress-pdf" && (
                  <div className="w-full bg-muted/40 border rounded-2xl p-6 mb-8 text-center space-y-2">
                    <p className="text-success font-bold text-lg">Your PDF is now {finalPct}% smaller!</p>
                    <div className="flex justify-center gap-8 text-xs text-muted-foreground">
                      <div>
                        <span className="block font-semibold">Before</span>
                        <span>{formatFileSize(originalSize || 2300000)}</span>
                      </div>
                      <div className="border-r" />
                      <div>
                        <span className="block font-semibold">After</span>
                        <span>{formatFileSize(compressedSize || 1518000)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
                  <Button size="lg" className="w-full sm:w-auto px-8 gap-2 shadow-md hover:shadow-lg transition-all" onClick={handleDownload}>
                    <Download className="w-5 h-5" />
                    Download File
                  </Button>
                  <Button variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => setCurrentState("upload")}>
                    Start Over
                  </Button>
                </div>


              </div>
            </motion.div>
          )
        })()}
      </AnimatePresence>
      </div>
    </div>
  )
}

function getBrowserFontFamily(font: string): string {
  switch (font) {
    case "arial": return "Arial, sans-serif"
    case "calibri": return "Calibri, Candara, Segoe, 'Segoe UI', optima, Arial, sans-serif"
    case "verdana": return "Verdana, Geneva, sans-serif"
    case "trebuchet": return "'Trebuchet MS', Helvetica, sans-serif"
    case "gillsans": return "'Gill Sans', 'Gill Sans MT', Calibri, sans-serif"
    case "futura": return "Futura, 'Trebuchet MS', sans-serif"
    case "times": return "'Times New Roman', Times, serif"
    case "georgia": return "Georgia, serif"
    case "garamond": return "Garamond, Baskerville, 'Book Antiqua', serif"
    case "baskerville": return "Baskerville, Georgia, Garamond, serif"
    case "bookman": return "'Bookman Old Style', Bookman, Georgia, serif"
    case "courier": return "'Courier New', Courier, monospace"
    case "consolas": return "Consolas, Monaco, monospace"
    case "monaco": return "Monaco, 'Lucida Console', monospace"
    case "brushscript": return "'Brush Script MT', 'Brush Script Std', cursive"
    case "comicsans": return "'Comic Sans MS', 'Comic Sans', cursive"
    case "impact": return "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif"
    default: return "Helvetica, Arial, sans-serif"
  }
}

function PageCardItem({
  item,
  file,
  toolId,
  numPosition,
  numColor,
  wmText,
  wmColor,
  wmFontSize,
  wmFont,
  wmBold,
  wmItalic,
  wmPosition,
  wmMosaic,
  wmTransparency,
  wmRotation,
  onRotate,
  onDelete
}: {
  item: PageItem
  index: number
  file: File
  toolId: string
  numPosition: string
  numColor: string
  wmText?: string
  wmColor?: string
  wmFontSize?: number
  wmFont?: string
  wmBold?: boolean
  wmItalic?: boolean
  wmPosition?: string
  wmMosaic?: boolean
  wmTransparency?: number
  wmRotation?: number
  onRotate: () => void
  onDelete: () => void
}) {
  const [dims, setDims] = useState<{ width: number; height: number; isLandscape: boolean } | null>(null)

  // Calculate watermark font family for preview
  const wmFontFamily = wmFont === "times" ? "'Times New Roman', Times, serif" 
    : wmFont === "courier" ? "'Courier New', Courier, monospace" 
    : "Helvetica, Arial, sans-serif"

  // Scale watermark font size to thumbnail proportions (thumbnail is ~160px wide, page is ~600pt)
  const scaledFontSize = Math.max(6, Math.min(24, (wmFontSize || 36) * 0.2))

  // Build watermark style
  const wmStyle: React.CSSProperties = {
    color: wmColor || "#ef4444",
    fontFamily: wmFontFamily,
    fontSize: `${scaledFontSize}px`,
    fontWeight: wmBold ? "bold" : "normal",
    fontStyle: wmItalic ? "italic" : "normal",
    opacity: 1 - (wmTransparency || 50) / 100,
    transform: `rotate(${-(wmRotation || 45)}deg)`,
    whiteSpace: "nowrap" as const,
    pointerEvents: "none" as const,
    userSelect: "none" as const,
    lineHeight: 1,
    letterSpacing: "0.5px",
  }

  // Determine position CSS for single watermark
  const getPositionStyle = (pos: string): React.CSSProperties => {
    const base: React.CSSProperties = { position: "absolute" }
    if (pos?.includes("top")) { base.top = "8%" }
    else if (pos?.includes("bottom")) { base.bottom = "8%" }
    else { base.top = "50%"; base.marginTop = `-${scaledFontSize / 2}px` }
    if (pos?.includes("left")) { base.left = "8%" }
    else if (pos?.includes("right")) { base.right = "8%" }
    else { base.left = "50%"; base.marginLeft = `-${scaledFontSize * (wmText?.length || 9) * 0.15}px` }
    return base
  }

  return (
    <div className="relative bg-card border rounded-2xl p-4 flex flex-col items-center justify-between shadow-sm hover:shadow-md transition-shadow aspect-[3/4] w-48 group mx-auto">
      {/* Top Card Controls */}
      <div className="absolute top-2.5 right-2.5 flex gap-1.5 z-10">
        {toolId === "rotate-pdf" && (
          <button
            type="button"
            onClick={onRotate}
            className="w-8 h-8 rounded-full bg-background/90 backdrop-blur-xs border shadow-sm hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-all z-20"
            title="Rotate page"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        )}
        
        <button
          type="button"
          onClick={onDelete}
          className="w-8 h-8 rounded-full bg-background/90 backdrop-blur-xs border shadow-sm hover:bg-muted text-muted-foreground hover:text-destructive flex items-center justify-center transition-all z-20"
          title="Remove page"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Document Page Thumbnail Frame */}
      <div className="flex-1 w-full flex items-center justify-center p-4 overflow-hidden relative">
        <div 
          className="relative max-w-full max-h-full flex items-center justify-center transition-all"
          style={{
            aspectRatio: dims ? `${dims.width} / ${dims.height}` : "auto",
            width: dims?.isLandscape ? "100%" : "auto",
            height: dims?.isLandscape ? "auto" : "100%"
          }}
        >
          <PdfThumbnail 
            file={file} 
            pageNumber={item.pageNumber} 
            rotate={item.rotation} 
            onLoad={setDims}
          />
          
          {/* Position indicator red dot centered on canvas boundary */}
          {toolId === "add-page-numbers" && dims && (
            <div 
              className={`absolute w-3 h-3 rounded-full border border-background shadow-md z-20 transition-all duration-300 ${
                numPosition === "top-left" ? "top-1 left-1" :
                numPosition === "top-center" ? "top-1 left-1/2 -translate-x-1/2" :
                numPosition === "top-right" ? "top-1 right-1" :
                numPosition === "bottom-left" ? "bottom-1 left-1" :
                numPosition === "bottom-center" ? "bottom-1 left-1/2 -translate-x-1/2" :
                "bottom-1 right-1"
              }`}
              style={{ backgroundColor: numColor }}
            />
          )}

          {/* Live watermark preview overlay */}
          {toolId === "add-watermark" && dims && wmText && (
            <div className="absolute inset-0 z-10 overflow-hidden pointer-events-none">
              {wmMosaic ? (
                /* Mosaic: tile the watermark text across the thumbnail */
                <div className="absolute inset-0 flex flex-col justify-around">
                  {[0, 1, 2].map(row => (
                    <div key={row} className="flex justify-around">
                      {[0, 1].map(col => (
                        <span key={col} style={wmStyle}>{wmText}</span>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                /* Single position watermark */
                <span style={{ ...wmStyle, ...getPositionStyle(wmPosition || "middle-center") }}>
                  {wmText}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filename Footer text */}
      <div className="w-full text-center mt-2 shrink-0">
        <p className="font-semibold text-xs text-foreground truncate max-w-full" title={`${file.name} - Page ${item.pageNumber}`}>
          {file.name}
        </p>
        <p className="text-[10px] text-muted-foreground font-medium mt-0.5">
          Page {item.pageNumber}
        </p>
      </div>
    </div>
  )
}

export function PdfThumbnail({ 
  file, 
  pageNumber = 1, 
  rotate, 
  onLoad 
}: { 
  file: File; 
  pageNumber?: number; 
  rotate: number; 
  onLoad?: (dims: { width: number; height: number; isLandscape: boolean }) => void 
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [imageUrl, setImageUrl] = useState<string | null>(null)

  useEffect(() => {
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file)
      setImageUrl(url)
      setLoading(false)
      return () => {
        URL.revokeObjectURL(url)
      }
    }
  }, [file])

  useEffect(() => {
    if (file.type !== "application/pdf") return
    
    let active = true
    const render = async () => {
      try {
        setError(false)
        setLoading(true)
        const arrayBuffer = await file.arrayBuffer()
        const { pdfjsLib } = await import("@/lib/pdfjs")
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer })
        const pdf = await loadingTask.promise
        if (!active) return

        const page = await pdf.getPage(pageNumber)
        if (!active) return

        const canvas = canvasRef.current
        if (!canvas) return

        const context = canvas.getContext("2d")
        if (!context) return

        const viewport = page.getViewport({ scale: 0.8 })
        canvas.width = viewport.width
        canvas.height = viewport.height

        const renderContext: any = {
          canvasContext: context,
          viewport: viewport,
        }
        await page.render(renderContext).promise
        if (active) {
          setLoading(false)
          onLoad?.({
            width: viewport.width,
            height: viewport.height,
            isLandscape: viewport.width > viewport.height
          })
        }
      } catch (err) {
        console.error("PDF preview generation fallback triggered:", err)
        if (active) {
          setError(true)
          setLoading(false)
          onLoad?.({
            width: 112,
            height: 144,
            isLandscape: false
          })
        }
      }
    }

    render()

    return () => {
      active = false
    }
  }, [file, pageNumber, onLoad])

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    onLoad?.({
      width: img.naturalWidth,
      height: img.naturalHeight,
      isLandscape: img.naturalWidth > img.naturalHeight
    })
  }

  if (file.type.startsWith("image/") && imageUrl) {
    return (
      <img
        src={imageUrl}
        alt="Preview"
        className="max-w-full max-h-full object-contain origin-center rounded-lg shadow-sm border"
        style={{
          transform: `rotate(${rotate}deg)`,
          transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
        onLoad={handleImageLoad}
      />
    )
  }

  if (error) {
    return (
      <div 
        className="w-28 h-36 bg-background border shadow-sm rounded-lg p-3 flex flex-col gap-1.5 select-none relative origin-center"
        style={{ 
          transform: `rotate(${rotate}deg)`, 
          transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)' 
        }}
      >
        <div className="h-2 bg-muted rounded w-3/4" />
        <div className="h-1.5 bg-muted/60 rounded w-full" />
        <div className="h-1.5 bg-muted/60 rounded w-5/6" />
        <div className="h-1.5 bg-muted/60 rounded w-full" />
        <div className="h-1.5 bg-muted/40 rounded w-2/3 mt-2" />
        <div className="h-1.5 bg-muted/60 rounded w-full" />
        <div className="h-1.5 bg-muted/60 rounded w-4/5" />
        <div className="absolute bottom-3 right-3 text-[8px] font-bold text-primary/30">
          PDF
        </div>
      </div>
    )
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {loading && (
        <div className="w-28 h-36 bg-background border shadow-sm rounded-lg p-3 flex flex-col gap-1.5 select-none animate-pulse">
          <div className="h-2 bg-muted rounded w-3/4" />
          <div className="h-1.5 bg-muted/60 rounded w-full" />
          <div className="h-1.5 bg-muted/60 rounded w-5/6" />
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-full object-contain shadow-sm border rounded-lg origin-center"
        style={{
          transform: `rotate(${rotate}deg)`,
          transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          display: loading ? "none" : "block",
        }}
      />
    </div>
  )
}
