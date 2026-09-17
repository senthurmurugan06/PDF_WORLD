// ============================================================
// PDF Forms - Floating Field Toolbar (Create Mode)
// ============================================================

import { Button } from "@/components/ui/button"
import {
  Type,
  AlignLeft,
  CheckSquare,
  CircleDot,
  ChevronDown,
  List,
  PenTool,
  Calendar,
  Mail,
  Phone,
  Hash,
  Lock,
  Link,
  DollarSign,
  Clock,
  Upload,
  Image,
  Square,
  Send,
  RotateCcw,
} from "lucide-react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import type { FormFieldType } from "@/types/pdfForms"

interface FieldTool {
  readonly type: FormFieldType
  readonly icon: any
  readonly label: string
}

const FIELD_TOOLS: readonly FieldTool[] = [
  { type: "text", icon: Type, label: "Text" },
  { type: "multilineText", icon: AlignLeft, label: "Multi-line" },
  { type: "checkbox", icon: CheckSquare, label: "Checkbox" },
  { type: "radio", icon: CircleDot, label: "Radio" },
  { type: "dropdown", icon: ChevronDown, label: "Dropdown" },
  { type: "listBox", icon: List, label: "List Box" },
  { type: "signature", icon: PenTool, label: "Signature" },
  { type: "date", icon: Calendar, label: "Date" },
  { type: "email", icon: Mail, label: "Email" },
  { type: "phone", icon: Phone, label: "Phone" },
  { type: "number", icon: Hash, label: "Number" },
  { type: "password", icon: Lock, label: "Password" },
  { type: "url", icon: Link, label: "URL" },
  { type: "currency", icon: DollarSign, label: "Currency" },
  { type: "time", icon: Clock, label: "Time" },
  { type: "fileUpload", icon: Upload, label: "File Upload" },
  { type: "image", icon: Image, label: "Image" },
  { type: "button", icon: Square, label: "Button" },
  { type: "submitButton", icon: Send, label: "Submit" },
  { type: "resetButton", icon: RotateCcw, label: "Reset" },
]

export function PDFFormsFieldToolbar() {
  const { pendingFieldType, actions } = usePDFFormsStore()

  return (
    <div className="absolute left-4 top-1/2 -translate-y-1/2 z-30">
      <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-2 flex flex-col gap-1">
        <div className="px-2 py-1 text-[9px] font-bold text-gray-400 uppercase tracking-wider">
          Fields
        </div>
        {FIELD_TOOLS.map((tool) => {
          const Icon = tool.icon
          const isActive = pendingFieldType === tool.type
          return (
            <Button
              key={tool.type}
              variant="ghost"
              size="icon"
              onClick={() =>
                actions.setPendingFieldType(isActive ? null : tool.type)
              }
              className={`w-9 h-9 rounded-lg transition-all ${
                isActive
                  ? "bg-red-50 text-red-500 border border-red-200"
                  : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
              }`}
              title={tool.label}
            >
              <Icon className="w-4 h-4" />
            </Button>
          )
        })}
      </div>
    </div>
  )
}
