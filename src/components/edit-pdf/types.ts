import type * as fabric from "fabric"

export type EditTool =
  | "select"
  | "hand"
  | "text"
  | "editText"
  | "eraser"
  | "image"
  | "draw"
  | "highlighter"
  | "eraserBrush"
  | "rect"
  | "circle"
  | "ellipse"
  | "triangle"
  | "line"
  | "arrow"
  | "polygon"
  | "stickyNote"
  | "textComment"
  | "arrowComment"
  | "callout"
  | "stamp"
  | "signature"
  | "watermark"
  | "link"
  | "crop"

export type AnnotationType =
  | "highlight"
  | "underline"
  | "strikethrough"
  | "stickyNote"
  | "textComment"
  | "arrowComment"
  | "callout"

export type StampType =
  | "approved"
  | "rejected"
  | "confidential"
  | "draft"
  | "paid"
  | "received"
  | "custom"

export type TextAlign = "left" | "center" | "right"
export type ObjectType = "i-text" | "rect" | "circle" | "ellipse" | "triangle" | "line" | "arrow" | "path" | "image" | "group" | "polygon"
export type LayerOrder = "front" | "forward" | "backward" | "back"
export type AlignDirection = "left" | "center" | "right" | "top" | "middle" | "bottom"

export interface PageDescriptor {
  id: string
  originalPageNum: number
  rotation: number
}

export interface TextProperties {
  fontFamily: string
  fontSize: number
  fontWeight: string
  fontStyle: string
  underline: boolean
  linethrough: boolean
  fill: string
  backgroundColor: string
  textAlign: TextAlign
  lineHeight: number
  charSpacing: number
  opacity: number
}

export interface ShapeProperties {
  fill: string
  stroke: string
  strokeWidth: number
  opacity: number
  rx: number
  ry: number
}

export interface ImageProperties {
  borderRadius: number
  opacity: number
  flipX: boolean
  flipY: boolean
  shadow: string | null
}

export interface DrawProperties {
  brushSize: number
  brushColor: string
}

export interface GridSettings {
  visible: boolean
  size: number
  snapToGrid: boolean
}

export interface RulerSettings {
  visible: boolean
}

export interface GuideLine {
  id: string
  position: number
  orientation: "horizontal" | "vertical"
}

export interface ActiveObjectProps {
  fill?: string
  stroke?: string
  strokeWidth?: number
  fontSize?: number
  fontWeight?: string
  fontStyle?: string
  textAlign?: string
  fontFamily?: string
  opacity?: number
  angle?: number
  lineHeight?: number
  charSpacing?: number
  borderRadius?: number
  rx?: number
  ry?: number
  shadow?: string | null
  textBackgroundColor?: string
  underline?: boolean
  linethrough?: boolean
  flipX?: boolean
  flipY?: boolean
  visible?: boolean
  lockMovementX?: boolean
  lockMovementY?: boolean
  lockScalingX?: boolean
  lockScalingY?: boolean
  lockRotation?: boolean
  hasControls?: boolean
  selectable?: boolean
  evented?: boolean
}

export interface FabricObjectWithId extends fabric.FabricObject {
  id?: string
  isSearchResult?: boolean
  pdfTextEdit?: boolean
  pdfOriginalBounds?: { left: number; top: number; width: number; height: number }
  pdfFontInfo?: { category: string; bold: boolean; italic: boolean; originalFontName: string }
  pdfImageEdit?: boolean
  pdfImageBounds?: {
    left: number
    top: number
    width: number
    height: number
    originalTransform: number[]
  }
}

export const FABRIC_SERIALIZE_KEYS = [
  "id",
  "isSearchResult",
  "pdfTextEdit",
  "pdfOriginalBounds",
  "pdfFontInfo",
  "pdfImageEdit",
  "pdfImageBounds",
  "selectable",
  "evented",
  "isStamp",
  "stampType",
  "isAnnotation",
  "annotationType",
  "isLink",
  "linkUrl",
] as const

export const DEFAULT_TEXT_PROPS: TextProperties = {
  fontFamily: "Helvetica",
  fontSize: 20,
  fontWeight: "normal",
  fontStyle: "normal",
  underline: false,
  linethrough: false,
  fill: "#000000",
  backgroundColor: "transparent",
  textAlign: "left",
  lineHeight: 1.16,
  charSpacing: 0,
  opacity: 1,
}

export const DEFAULT_SHAPE_PROPS: ShapeProperties = {
  fill: "transparent",
  stroke: "#000000",
  strokeWidth: 2,
  opacity: 1,
  rx: 0,
  ry: 0,
}

export const DEFAULT_DRAW_PROPS: DrawProperties = {
  brushSize: 3,
  brushColor: "#000000",
}

export const FONT_FAMILIES = [
  "Helvetica",
  "Arial",
  "Times New Roman",
  "Georgia",
  "Courier New",
  "Courier",
  "Verdana",
  "Trebuchet MS",
  "Impact",
  "Comic Sans MS",
]

export const STAMP_PRESETS: Record<StampType, { text: string; color: string; bgColor: string }> = {
  approved: { text: "APPROVED", color: "#16a34a", bgColor: "#dcfce7" },
  rejected: { text: "REJECTED", color: "#dc2626", bgColor: "#fee2e2" },
  confidential: { text: "CONFIDENTIAL", color: "#ca8a04", bgColor: "#fef9c3" },
  draft: { text: "DRAFT", color: "#6b7280", bgColor: "#f3f4f6" },
  paid: { text: "PAID", color: "#2563eb", bgColor: "#dbeafe" },
  received: { text: "RECEIVED", color: "#9333ea", bgColor: "#f3e8ff" },
  custom: { text: "CUSTOM", color: "#000000", bgColor: "#ffffff" },
}

export const ZOOM_LEVELS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.5, 2.0, 2.5, 3.0, 4.0]
