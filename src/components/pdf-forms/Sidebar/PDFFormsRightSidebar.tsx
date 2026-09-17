// ============================================================
// PDF Forms - Right Sidebar (Field Properties)
// ============================================================

import { useCallback } from "react"
import { usePDFFormsStore } from "@/store/pdfFormsStore"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Sliders,
  Type,
  Palette,
  Shield,
  Trash2,
  Copy,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
} from "lucide-react"
import type {
  FormField,
  FieldAppearance,
  ValidationRule,
} from "@/types/pdfForms"
import { FIELD_TYPE_LABELS } from "@/types/pdfForms"
import { createFieldOption } from "@/utils/fieldHelpers"

export function PDFFormsRightSidebar() {
  const { fields, selectedFieldId, actions } = usePDFFormsStore()

  const selectedField = selectedFieldId
    ? fields.find((f) => f.id === selectedFieldId) || null
    : null

  const handleUpdate = useCallback(
    (updates: Partial<FormField>) => {
      if (selectedFieldId) {
        actions.updateField(selectedFieldId, updates)
      }
    },
    [selectedFieldId, actions]
  )

  const handleAppearanceChange = useCallback(
    (appearance: Partial<FieldAppearance>) => {
      if (selectedFieldId) {
        actions.updateFieldAppearance(selectedFieldId, appearance)
      }
    },
    [selectedFieldId, actions]
  )

  return (
    <div className="w-72 border-l bg-white flex flex-col shrink-0">
      <div className="px-4 py-3 border-b border-gray-100">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5" /> Properties
        </span>
      </div>

      {!selectedField ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center">
          <div className="space-y-2">
            <Type className="w-8 h-8 mx-auto text-gray-200 stroke-[1.5]" />
            <p className="font-medium text-xs text-gray-400">No Field Selected</p>
            <p className="text-[10px] leading-normal text-gray-300 max-w-[180px]">
              {selectedFieldId
                ? "Field properties will appear here"
                : "Click on a field to view its properties"}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {/* General Section */}
          <Section icon={Type} label="General">
            <div className="space-y-2">
              <FieldRow label="Type">
                <span className="text-xs font-medium text-gray-600">
                  {FIELD_TYPE_LABELS[selectedField.type]}
                </span>
              </FieldRow>
              <FieldRow label="Name">
                <Input
                  value={selectedField.name}
                  onChange={(e) => handleUpdate({ name: e.target.value })}
                  className="h-7 text-xs"
                />
              </FieldRow>
              <FieldRow label="Placeholder">
                <Input
                  value={selectedField.placeholder}
                  onChange={(e) =>
                    handleUpdate({ placeholder: e.target.value })
                  }
                  className="h-7 text-xs"
                  placeholder="Enter placeholder..."
                />
              </FieldRow>
              <FieldRow label="Tooltip">
                <Input
                  value={selectedField.tooltip}
                  onChange={(e) => handleUpdate({ tooltip: e.target.value })}
                  className="h-7 text-xs"
                  placeholder="Enter tooltip..."
                />
              </FieldRow>
              <FieldRow label="Default Value">
                <Input
                  value={selectedField.defaultValue}
                  onChange={(e) =>
                    handleUpdate({ defaultValue: e.target.value })
                  }
                  className="h-7 text-xs"
                />
              </FieldRow>
              <FieldRow label="Tab Index">
                <Input
                  type="number"
                  value={selectedField.tabIndex}
                  onChange={(e) =>
                    handleUpdate({ tabIndex: parseInt(e.target.value) || 0 })
                  }
                  className="h-7 text-xs w-20"
                />
              </FieldRow>
            </div>
          </Section>

          {/* Flags */}
          <Section icon={Shield} label="Flags">
            <div className="grid grid-cols-2 gap-2">
              <ToggleField
                label="Required"
                checked={selectedField.required}
                onChange={(v) => handleUpdate({ required: v })}
              />
              <ToggleField
                label="Read Only"
                checked={selectedField.readOnly}
                onChange={(v) => handleUpdate({ readOnly: v })}
              />
              <ToggleField
                label="Hidden"
                checked={selectedField.hidden}
                onChange={(v) => handleUpdate({ hidden: v })}
              />
              <ToggleField
                label="Disabled"
                checked={selectedField.disabled}
                onChange={(v) => handleUpdate({ disabled: v })}
              />
            </div>
          </Section>

          {/* Appearance */}
          <Section icon={Palette} label="Appearance">
            <div className="space-y-2">
              <FieldRow label="Font">
                <select
                  value={selectedField.appearance.fontFamily}
                  onChange={(e) =>
                    handleAppearanceChange({
                      fontFamily: e.target.value as any,
                    })
                  }
                  className="flex-1 border border-gray-200 rounded-lg p-1.5 text-xs bg-white"
                >
                  <option value="Helvetica">Helvetica</option>
                  <option value="Arial">Arial</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Georgia">Georgia</option>
                  <option value="Courier New">Courier New</option>
                </select>
              </FieldRow>
              <FieldRow label="Size">
                <Input
                  type="number"
                  value={selectedField.appearance.fontSize}
                  onChange={(e) =>
                    handleAppearanceChange({
                      fontSize: parseInt(e.target.value) || 12,
                    })
                  }
                  className="h-7 text-xs w-16"
                  min={8}
                  max={72}
                />
              </FieldRow>
              <FieldRow label="Color">
                <input
                  type="color"
                  value={selectedField.appearance.textColor}
                  onChange={(e) =>
                    handleAppearanceChange({ textColor: e.target.value })
                  }
                  className="w-6 h-6 rounded border border-gray-200 p-0 cursor-pointer"
                />
              </FieldRow>
              <FieldRow label="Background">
                <input
                  type="color"
                  value={
                    selectedField.appearance.backgroundColor === "transparent"
                      ? "#ffffff"
                      : selectedField.appearance.backgroundColor
                  }
                  onChange={(e) =>
                    handleAppearanceChange({
                      backgroundColor: e.target.value,
                    })
                  }
                  className="w-6 h-6 rounded border border-gray-200 p-0 cursor-pointer"
                />
              </FieldRow>
              <FieldRow label="Border">
                <input
                  type="color"
                  value={selectedField.appearance.borderColor}
                  onChange={(e) =>
                    handleAppearanceChange({ borderColor: e.target.value })
                  }
                  className="w-6 h-6 rounded border border-gray-200 p-0 cursor-pointer"
                />
              </FieldRow>
              <FieldRow label="Border Width">
                <Input
                  type="number"
                  value={selectedField.appearance.borderWidth}
                  onChange={(e) =>
                    handleAppearanceChange({
                      borderWidth: parseInt(e.target.value) || 1,
                    })
                  }
                  className="h-7 text-xs w-16"
                  min={0}
                  max={10}
                />
              </FieldRow>
              <FieldRow label="Corner Radius">
                <Input
                  type="number"
                  value={selectedField.appearance.cornerRadius}
                  onChange={(e) =>
                    handleAppearanceChange({
                      cornerRadius: parseInt(e.target.value) || 0,
                    })
                  }
                  className="h-7 text-xs w-16"
                  min={0}
                  max={20}
                />
              </FieldRow>
              <FieldRow label="Alignment">
                <div className="flex gap-1">
                  {(["left", "center", "right"] as const).map((align) => (
                    <Button
                      key={align}
                      variant={
                        selectedField.appearance.alignment === align
                          ? "secondary"
                          : "ghost"
                      }
                      size="sm"
                      className="h-7 text-[9px] px-2"
                      onClick={() => handleAppearanceChange({ alignment: align })}
                    >
                      {align.charAt(0).toUpperCase() + align.slice(1)}
                    </Button>
                  ))}
                </div>
              </FieldRow>
            </div>
          </Section>

          {/* Options (for dropdown, listbox, radio) */}
          {(selectedField.type === "dropdown" ||
            selectedField.type === "listBox" ||
            selectedField.type === "radio") && (
            <Section icon={Type} label="Options">
              <div className="space-y-1.5">
                {selectedField.options.map((opt, idx) => (
                  <div key={opt.id} className="flex items-center gap-1">
                    <span className="text-[9px] text-gray-400 w-4">
                      {idx + 1}.
                    </span>
                    <Input
                      value={opt.label}
                      onChange={(e) => {
                        const newOptions = [...selectedField.options]
                        newOptions[idx] = {
                          ...opt,
                          label: e.target.value,
                          value: e.target.value.toLowerCase().replace(/\s+/g, "_"),
                        }
                        actions.updateFieldOptions(selectedField.id, newOptions)
                      }}
                      className="h-6 text-[10px] flex-1"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-5 h-5"
                      onClick={() => {
                        const newOptions = selectedField.options.filter(
                          (_, i) => i !== idx
                        )
                        actions.updateFieldOptions(selectedField.id, newOptions)
                      }}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full h-6 text-[9px] text-gray-400"
                  onClick={() => {
                    const newOpt = createFieldOption(
                      `Option ${selectedField.options.length + 1}`
                    )
                    actions.updateFieldOptions(selectedField.id, [
                      ...selectedField.options,
                      newOpt,
                    ])
                  }}
                >
                  + Add Option
                </Button>
              </div>
            </Section>
          )}

          {/* Validation */}
          <Section icon={Shield} label="Validation">
            <div className="space-y-1.5">
              {selectedField.validation.map((rule, idx) => (
                <div key={idx} className="flex items-center gap-1 text-[10px]">
                  <span className="text-gray-500 flex-1">{rule.type}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-4 h-4"
                    onClick={() => {
                      const newRules = selectedField.validation.filter(
                        (_, i) => i !== idx
                      )
                      actions.updateFieldValidation(
                        selectedField.id,
                        newRules
                      )
                    }}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </Button>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                className="w-full h-6 text-[9px] text-gray-400"
                onClick={() => {
                  const newRules: ValidationRule[] = [
                    ...selectedField.validation,
                    {
                      type: "required",
                      message: "This field is required",
                    },
                  ]
                  actions.updateFieldValidation(selectedField.id, newRules)
                }}
              >
                + Add Rule
              </Button>
            </div>
          </Section>

          {/* Position */}
          <Section icon={Sliders} label="Position">
            <div className="grid grid-cols-2 gap-2">
              <FieldRow label="X">
                <Input
                  type="number"
                  value={Math.round(selectedField.position.x)}
                  onChange={(e) =>
                    actions.updateFieldPosition(selectedField.id, {
                      x: parseInt(e.target.value) || 0,
                    })
                  }
                  className="h-7 text-xs"
                />
              </FieldRow>
              <FieldRow label="Y">
                <Input
                  type="number"
                  value={Math.round(selectedField.position.y)}
                  onChange={(e) =>
                    actions.updateFieldPosition(selectedField.id, {
                      y: parseInt(e.target.value) || 0,
                    })
                  }
                  className="h-7 text-xs"
                />
              </FieldRow>
              <FieldRow label="W">
                <Input
                  type="number"
                  value={Math.round(selectedField.position.width)}
                  onChange={(e) =>
                    actions.updateFieldPosition(selectedField.id, {
                      width: parseInt(e.target.value) || 20,
                    })
                  }
                  className="h-7 text-xs"
                />
              </FieldRow>
              <FieldRow label="H">
                <Input
                  type="number"
                  value={Math.round(selectedField.position.height)}
                  onChange={(e) =>
                    actions.updateFieldPosition(selectedField.id, {
                      height: parseInt(e.target.value) || 20,
                    })
                  }
                  className="h-7 text-xs"
                />
              </FieldRow>
            </div>
          </Section>

          {/* Actions */}
          <div className="pt-3 border-t border-gray-100 space-y-2">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-7 text-[9px] gap-1 border-gray-200"
                onClick={() => actions.duplicateField(selectedField.id)}
              >
                <Copy className="w-3 h-3" /> Duplicate
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-7 text-[9px] gap-1 border-gray-200"
                onClick={() =>
                  selectedField.disabled
                    ? actions.unlockField(selectedField.id)
                    : actions.lockField(selectedField.id)
                }
              >
                {selectedField.disabled ? (
                  <Unlock className="w-3 h-3" />
                ) : (
                  <Lock className="w-3 h-3" />
                )}
                {selectedField.disabled ? "Unlock" : "Lock"}
              </Button>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-7 text-[9px] gap-1 border-gray-200"
                onClick={() => actions.bringForward(selectedField.id)}
              >
                <ArrowUp className="w-3 h-3" /> Forward
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-7 text-[9px] gap-1 border-gray-200"
                onClick={() => actions.sendBackward(selectedField.id)}
              >
                <ArrowDown className="w-3 h-3" /> Backward
              </Button>
            </div>
            <Button
              variant="destructive"
              className="w-full flex items-center justify-center gap-2 h-8 font-semibold text-xs"
              onClick={() => actions.removeField(selectedField.id)}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Field
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// --- Helper Components ---
function Section({
  icon: Icon,
  label,
  children,
}: {
  icon: any
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="border-t border-gray-100 pt-3 space-y-2">
      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
        <Icon className="w-3 h-3" /> {label}
      </span>
      {children}
    </div>
  )
}

function FieldRow({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-2">
      <Label className="text-[10px] font-semibold text-gray-500 w-16 shrink-0">
        {label}
      </Label>
      <div className="flex-1">{children}</div>
    </div>
  )
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-center gap-1.5 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-3.5 h-3.5 rounded border-gray-300 text-red-500 focus:ring-red-500"
      />
      <span className="text-[10px] font-medium text-gray-600">{label}</span>
    </label>
  )
}
