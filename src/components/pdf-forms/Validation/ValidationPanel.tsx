// ============================================================
// PDF Forms - Validation Panel Component
// ============================================================

import { usePDFFormsStore } from "@/store/pdfFormsStore"
import { Button } from "@/components/ui/button"
import { CheckCircle, XCircle, RefreshCw } from "lucide-react"
import { validateFields, type ValidationError } from "@/lib/validation"

export function ValidationPanel() {
  const { fields, validationErrors, showValidationErrors, actions } =
    usePDFFormsStore()

  const handleValidate = () => {
    const result = validateFields(fields)
    actions.setValidationErrors(result.errors)
    actions.setShowValidationErrors(true)
  }

  const totalRequired = fields.filter((f) => f.required).length
  const filledRequired = fields.filter(
    (f) => f.required && f.value.trim()
  ).length

  return (
    <div className="border-t border-gray-100 pt-3 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          Validation
        </span>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="w-5 h-5"
            onClick={handleValidate}
            title="Validate All"
          >
            <RefreshCw className="w-3 h-3" />
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-2 text-[10px]">
        <div className="flex items-center gap-1">
          <CheckCircle className="w-3 h-3 text-green-500" />
          <span className="text-gray-500">
            {filledRequired}/{totalRequired} required
          </span>
        </div>
      </div>

      {/* Error List */}
      {showValidationErrors && validationErrors.length > 0 && (
        <div className="space-y-1 max-h-40 overflow-auto">
          {validationErrors.map((error: ValidationError, idx: number) => (
            <div
              key={idx}
              className="flex items-start gap-1.5 p-1.5 bg-red-50 rounded-md"
            >
              <XCircle className="w-3 h-3 text-red-500 mt-0.5 shrink-0" />
              <div className="text-[9px] text-red-600">
                <span className="font-semibold">{error.fieldName}:</span>{" "}
                {error.message}
              </div>
            </div>
          ))}
        </div>
      )}

      {showValidationErrors && validationErrors.length === 0 && (
        <div className="flex items-center gap-1.5 p-1.5 bg-green-50 rounded-md">
          <CheckCircle className="w-3 h-3 text-green-500" />
          <span className="text-[9px] text-green-600 font-medium">
            All fields are valid!
          </span>
        </div>
      )}

      <Button
        variant="ghost"
        size="sm"
        className="w-full h-6 text-[9px] text-gray-400"
        onClick={handleValidate}
      >
        Validate All Fields
      </Button>
    </div>
  )
}
