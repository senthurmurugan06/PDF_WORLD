// ============================================================
// PDF Forms - Templates Panel Component
// ============================================================

import { useCallback, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Mail,
  Briefcase,
  UserPlus,
  FileText,
  ClipboardList,
  Heart,
  ChevronRight,
  X,
} from "lucide-react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import {
  FORM_TEMPLATES,
  getTemplateCategories,
} from "./FormTemplates"
import type { FormTemplate } from "@/types/pdfForms"
import { createFormField } from "@/utils/fieldHelpers"

const TEMPLATE_ICONS: Record<string, any> = {
  Mail,
  Briefcase,
  UserPlus,
  FileText,
  ClipboardList,
  Heart,
}

interface TemplatesPanelProps {
  open: boolean
  onClose: () => void
}

export function TemplatesPanel({ open, onClose }: TemplatesPanelProps) {
  const { currentPage, actions } = usePDFFormsStore()
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  const categories = getTemplateCategories()

  const handleApplyTemplate = useCallback(
    (template: FormTemplate) => {
      const fields = template.fields.map((fieldDef) => {
        const field = createFormField(
          fieldDef.type,
          currentPage,
          fieldDef.position,
          fieldDef.name
        )
        return {
          ...field,
          placeholder: fieldDef.placeholder,
          required: fieldDef.required,
          validation: fieldDef.validation,
          options: fieldDef.options,
          appearance: fieldDef.appearance,
        }
      })

      actions.addFields(fields)
      onClose()
    },
    [currentPage, actions, onClose]
  )

  if (!open) return null

  const filteredTemplates = selectedCategory
    ? FORM_TEMPLATES.filter((t) => t.category === selectedCategory)
    : FORM_TEMPLATES

  return (
    <div className="absolute left-[240px] top-0 bottom-0 w-[300px] bg-white border-r border-gray-200 z-30 shadow-lg flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-700">
          Form Templates
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="w-6 h-6"
          onClick={onClose}
        >
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Category Filter */}
      <div className="px-3 py-2 border-b border-gray-100 flex gap-1 flex-wrap">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`px-2 py-1 rounded-md text-[9px] font-medium transition-all ${
            !selectedCategory
              ? "bg-red-50 text-red-600"
              : "bg-gray-100 text-gray-500 hover:bg-gray-200"
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-2 py-1 rounded-md text-[9px] font-medium transition-all ${
              selectedCategory === cat
                ? "bg-red-50 text-red-600"
                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Template List */}
      <div className="flex-1 overflow-auto p-3 space-y-2">
        {filteredTemplates.map((template) => {
          const Icon = TEMPLATE_ICONS[template.icon] || FileText
          return (
            <button
              key={template.id}
              onClick={() => handleApplyTemplate(template)}
              className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-red-300 hover:bg-red-50/50 transition-all text-left group"
            >
              <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center group-hover:bg-red-100 transition-colors">
                <Icon className="w-4 h-4 text-gray-500 group-hover:text-red-500" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-gray-700">
                  {template.name}
                </div>
                <div className="text-[10px] text-gray-400 truncate">
                  {template.description} ({template.fields.length} fields)
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-red-400" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
