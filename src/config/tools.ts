import { 
  FileText, Merge, Split, Shrink, Image as ImageIcon,
  Lock, Unlock, FileSpreadsheet, Presentation,
  RotateCw, Trash2, PenTool, LayoutTemplate,
  Brain, Languages, FilePlus, Scan, Wrench,
  FileSearch, FileType2, Globe, Hash, Droplet, Crop,
  FormInput, Signature, Eraser, GitCompare, FileCode2
} from "lucide-react"

export type ToolCategory = "Convert" | "Edit" | "Security" | "Organize" | "AI Tools" | "Optimize"

export interface ToolItem {
  id: string
  name: string
  description: string
  icon: any
  category: ToolCategory
  color: string
}

const premiumColor = "bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary";

export const PDF_TOOLS: ToolItem[] = [
  // Organize
  { id: "merge-pdf", name: "Merge PDF", description: "Combine multiple PDFs into one unified document.", icon: Merge, category: "Organize", color: premiumColor },
  { id: "split-pdf", name: "Split PDF", description: "Separate one page or a whole set for easy conversion into independent PDF files.", icon: Split, category: "Organize", color: premiumColor },
  { id: "remove-pages", name: "Remove pages", description: "Remove pages from a PDF document.", icon: Trash2, category: "Organize", color: premiumColor },
  { id: "extract-pages", name: "Extract pages", description: "Extract pages from your PDF document.", icon: FileText, category: "Organize", color: premiumColor },
  { id: "organize-pdf", name: "Organize PDF", description: "Sort, add and delete PDF pages.", icon: LayoutTemplate, category: "Organize", color: premiumColor },
  { id: "scan-pdf", name: "Scan to PDF", description: "Capture document scans and turn them to PDFs.", icon: Scan, category: "Organize", color: premiumColor },
  
  // Optimize
  { id: "compress-pdf", name: "Compress PDF", description: "Reduce file size while optimizing for maximal PDF quality.", icon: Shrink, category: "Optimize", color: premiumColor },
  { id: "repair-pdf", name: "Repair PDF", description: "Repair a damaged PDF and recover data from corrupt PDF.", icon: Wrench, category: "Optimize", color: premiumColor },
  { id: "ocr-pdf", name: "OCR PDF", description: "Make text in PDF searchable and selectable.", icon: FileSearch, category: "Optimize", color: premiumColor },
  
  // Convert TO
  { id: "jpg-to-pdf", name: "JPG to PDF", description: "Convert JPG images to PDF in seconds.", icon: ImageIcon, category: "Convert", color: premiumColor },
  { id: "word-to-pdf", name: "WORD to PDF", description: "Make DOC and DOCX files easy to read by converting them to PDF.", icon: FileType2, category: "Convert", color: premiumColor },
  { id: "powerpoint-to-pdf", name: "POWERPOINT to PDF", description: "Make PPT and PPTX slideshows easy to view by converting them to PDF.", icon: Presentation, category: "Convert", color: premiumColor },
  { id: "excel-to-pdf", name: "EXCEL to PDF", description: "Make EXCEL spreadsheets easy to read by converting them to PDF.", icon: FileSpreadsheet, category: "Convert", color: premiumColor },
  { id: "html-to-pdf", name: "HTML to PDF", description: "Convert webpages in HTML to PDF.", icon: Globe, category: "Convert", color: premiumColor },
  
  // Convert FROM
  { id: "pdf-to-jpg", name: "PDF to JPG", description: "Extract images or save each page as a separate image.", icon: ImageIcon, category: "Convert", color: premiumColor },
  { id: "pdf-to-word", name: "PDF to Word", description: "Convert your PDF to DOCX with incredible accuracy.", icon: FileType2, category: "Convert", color: premiumColor },
  { id: "pdf-to-powerpoint", name: "PDF to PPT", description: "Turn your PDF files into easy to edit PPT and PPTX slideshows.", icon: Presentation, category: "Convert", color: premiumColor },
  { id: "pdf-to-excel", name: "PDF to Excel", description: "Pull data straight from PDFs into Excel spreadsheets.", icon: FileSpreadsheet, category: "Convert", color: premiumColor },
  { id: "pdf-to-pdfa", name: "PDF to PDF/A", description: "Convert PDF documents to PDF/A for archiving and long-term preservation.", icon: FileText, category: "Convert", color: premiumColor },
  
  // Edit
  { id: "create-pdf", name: "Create PDF", description: "Create a new blank PDF or build one from scratch.", icon: FilePlus, category: "Edit", color: premiumColor },
  { id: "rotate-pdf", name: "Rotate PDF", description: "Rotate your PDFs the way you need them.", icon: RotateCw, category: "Edit", color: premiumColor },
  { id: "add-page-numbers", name: "Add page numbers", description: "Add page numbers into PDFs with ease.", icon: Hash, category: "Edit", color: premiumColor },
  { id: "add-watermark", name: "Add watermark", description: "Stamp an image or text over your PDF in seconds.", icon: Droplet, category: "Edit", color: premiumColor },
  { id: "crop-pdf", name: "Crop PDF", description: "Crop PDF margins, change PDF page size.", icon: Crop, category: "Edit", color: premiumColor },
  { id: "edit-pdf", name: "Edit PDF", description: "Add text, images, shapes or freehand annotations to a PDF document.", icon: PenTool, category: "Edit", color: premiumColor },
  { id: "pdf-forms", name: "PDF Forms", description: "Create fillable PDF forms.", icon: FormInput, category: "Edit", color: premiumColor },
  
  // Security
  { id: "unlock-pdf", name: "Unlock PDF", description: "Remove PDF password security, giving you the freedom to use your PDFs.", icon: Unlock, category: "Security", color: premiumColor },
  { id: "protect-pdf", name: "Protect PDF", description: "Encrypt your PDF with a password to keep sensitive data confidential.", icon: Lock, category: "Security", color: premiumColor },
  { id: "sign-pdf", name: "Sign PDF", description: "Sign yourself or request electronic signatures from others.", icon: Signature, category: "Security", color: premiumColor },
  { id: "redact-pdf", name: "Redact PDF", description: "Permanently remove sensitive text and graphics from your PDFs.", icon: Eraser, category: "Security", color: premiumColor },
  { id: "compare-pdf", name: "Compare PDF", description: "Compare text in two different PDF documents.", icon: GitCompare, category: "Security", color: premiumColor },
  
  // AI Tools
  { id: "ai-summarizer", name: "AI Summarizer", description: "Automatically generate a concise summary of any long document.", icon: Brain, category: "AI Tools", color: premiumColor },
  { id: "translate-pdf", name: "Translate PDF", description: "Translate your PDF into any language instantly.", icon: Languages, category: "AI Tools", color: premiumColor },
  { id: "pdf-to-markdown", name: "PDF to Markdown", description: "Extract text and formatting into markdown.", icon: FileCode2, category: "AI Tools", color: premiumColor },
  
  { id: "ai-chat-pdf", name: "AI Chat PDF", description: "Chat with your PDF. Ask questions, extract data, and summarize instantly.", icon: Brain, category: "AI Tools", color: premiumColor },
]
