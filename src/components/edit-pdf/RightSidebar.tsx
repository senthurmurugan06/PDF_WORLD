import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Download,
  Loader2,
  Sliders,
  RotateCw,
  Layers,
  Palette,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { useEditPDFStore } from "./store"
import type { ActiveObjectProps } from "./types"

interface RightSidebarProps {
  isProcessing: boolean
  onSave: () => void
}

export function RightSidebar({ isProcessing, onSave }: RightSidebarProps) {
  const {
    activeObjectType,
    activeObjectProps,
    actions: { updateActiveObjectProps, deleteActiveObject },
  } = useEditPDFStore()

  return (
    <div className="w-64 border-l bg-white flex flex-col shrink-0">
      <div className="px-4 py-3 border-b border-gray-100">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5" /> Properties
        </span>
      </div>

      {!activeObjectType ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center">
          <div className="space-y-2">
            <Layers className="w-8 h-8 mx-auto text-gray-200 stroke-[1.5]" />
            <p className="font-medium text-xs text-gray-400">No Element Selected</p>
            <p className="text-[10px] leading-normal text-gray-300 max-w-[180px]">
              Select any text, drawing, or shape on the canvas to customize its
              properties.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {activeObjectType === "i-text" && (
            <TextPropertiesPanel
              props={activeObjectProps}
              onUpdate={updateActiveObjectProps}
            />
          )}

          {(activeObjectType === "rect" ||
            activeObjectType === "circle" ||
            activeObjectType === "ellipse" ||
            activeObjectType === "triangle" ||
            activeObjectType === "line" ||
            activeObjectType === "arrow" ||
            activeObjectType === "path") && (
            <ShapePropertiesPanel
              type={activeObjectType}
              props={activeObjectProps}
              onUpdate={updateActiveObjectProps}
            />
          )}

          {activeObjectType === "image" && (
            <ImagePropertiesPanel
              props={activeObjectProps}
              onUpdate={updateActiveObjectProps}
            />
          )}

          <LayoutPanel props={activeObjectProps} onUpdate={updateActiveObjectProps} />
          <LayerPanel onUpdate={updateActiveObjectProps} />

          <div className="pt-3 border-t border-gray-100">
            <Button
              variant="destructive"
              className="w-full flex items-center justify-center gap-2 h-8 font-semibold text-xs"
              onClick={deleteActiveObject}
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </Button>
          </div>
        </div>
      )}

      <div className="p-3 border-t border-gray-100 mt-auto">
        <Button
          className="w-full text-sm h-10 font-semibold bg-red-500 hover:bg-red-600 flex items-center justify-center gap-2 text-white shadow-sm rounded-lg"
          disabled={isProcessing}
          onClick={onSave}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Saving...
            </>
          ) : (
            <>
              <Download className="w-4 h-4" /> Download PDF
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

function TextPropertiesPanel({
  props,
  onUpdate,
}: {
  props: ActiveObjectProps
  onUpdate: (p: Partial<ActiveObjectProps>) => void
}) {
  return (
    <div className="space-y-3">
      <SectionLabel icon={Palette} label="Text" />

      <div className="space-y-2">
        <Label className="text-[10px] font-semibold text-gray-500">Font & Size</Label>
        <div className="flex gap-1.5">
          <select
            className="flex-1 border border-gray-200 rounded-lg p-1.5 text-xs bg-white text-gray-700"
            value={props.fontFamily || "Helvetica"}
            onChange={(e) => onUpdate({ fontFamily: e.target.value })}
          >
            <option value="Helvetica">Helvetica</option>
            <option value="Arial">Arial</option>
            <option value="Times New Roman">Times New Roman</option>
            <option value="Georgia">Georgia</option>
            <option value="Courier New">Courier New</option>
            <option value="Courier">Courier</option>
            <option value="Verdana">Verdana</option>
            <option value="Trebuchet MS">Trebuchet MS</option>
            <option value="Impact">Impact</option>
            <option value="Comic Sans MS">Comic Sans MS</option>
          </select>
          <Input
            type="number"
            className="w-14 border border-gray-200 rounded-lg p-1.5 text-xs h-8 text-gray-700"
            value={props.fontSize || 20}
            onChange={(e) =>
              onUpdate({ fontSize: parseInt(e.target.value) || 12 })
            }
          />
        </div>
      </div>

      <div className="flex gap-1">
        <SmallToggle
          active={props.fontWeight === "bold"}
          onClick={() =>
            onUpdate({
              fontWeight: props.fontWeight === "bold" ? "normal" : "bold",
            })
          }
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </SmallToggle>
        <SmallToggle
          active={props.fontStyle === "italic"}
          onClick={() =>
            onUpdate({
              fontStyle: props.fontStyle === "italic" ? "normal" : "italic",
            })
          }
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </SmallToggle>
        <SmallToggle
          active={!!props.underline}
          onClick={() => onUpdate({ underline: !props.underline })}
          title="Underline"
        >
          <Underline className="w-3.5 h-3.5" />
        </SmallToggle>
        <SmallToggle
          active={!!props.linethrough}
          onClick={() => onUpdate({ linethrough: !props.linethrough })}
          title="Strikethrough"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </SmallToggle>
        <div className="h-5 w-px bg-gray-200 mx-0.5 my-auto" />
        <SmallToggle
          active={props.textAlign === "left"}
          onClick={() => onUpdate({ textAlign: "left" })}
          title="Align Left"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </SmallToggle>
        <SmallToggle
          active={props.textAlign === "center"}
          onClick={() => onUpdate({ textAlign: "center" })}
          title="Align Center"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </SmallToggle>
        <SmallToggle
          active={props.textAlign === "right"}
          onClick={() => onUpdate({ textAlign: "right" })}
          title="Align Right"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </SmallToggle>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <ColorField
          label="Color"
          value={props.fill || "#000000"}
          onChange={(v) => onUpdate({ fill: v })}
        />
        <ColorField
          label="Background"
          value={props.textBackgroundColor || "#ffffff"}
          onChange={(v) => onUpdate({ textBackgroundColor: v })}
        />
      </div>

      <SliderField
        label="Line Height"
        value={props.lineHeight || 1.16}
        min={0.8}
        max={2.5}
        step={0.1}
        onChange={(v) => onUpdate({ lineHeight: v })}
      />

      <SliderField
        label="Letter Spacing"
        value={props.charSpacing || 0}
        min={-20}
        max={150}
        step={5}
        onChange={(v) => onUpdate({ charSpacing: v })}
      />
    </div>
  )
}

function ShapePropertiesPanel({
  type,
  props,
  onUpdate,
}: {
  type: string
  props: ActiveObjectProps
  onUpdate: (p: Partial<ActiveObjectProps>) => void
}) {
  return (
    <div className="space-y-3">
      <SectionLabel icon={Sliders} label="Shape" />

      {type !== "line" && type !== "arrow" && (
        <div className="space-y-1.5">
          <Label className="text-[10px] font-semibold text-gray-500">Fill</Label>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={
                props.fill && props.fill !== "transparent"
                  ? props.fill
                  : "#ffffff"
              }
              onChange={(e) => onUpdate({ fill: e.target.value })}
              className="w-6 h-6 rounded border border-gray-200 p-0 cursor-pointer"
            />
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[9px] text-gray-500"
              onClick={() => onUpdate({ fill: "transparent" })}
            >
              None
            </Button>
          </div>
        </div>
      )}

      <ColorField
        label="Stroke"
        value={props.stroke || "#000000"}
        onChange={(v) => onUpdate({ stroke: v })}
      />

      <SliderField
        label="Stroke Width"
        value={props.strokeWidth || 0}
        min={0}
        max={20}
        step={1}
        unit="px"
        onChange={(v) => onUpdate({ strokeWidth: v })}
      />

      {type === "rect" && (
        <SliderField
          label="Corner Radius"
          value={props.rx || 0}
          min={0}
          max={50}
          step={1}
          unit="px"
          onChange={(v) => onUpdate({ rx: v, ry: v })}
        />
      )}
    </div>
  )
}

function ImagePropertiesPanel({
  props,
  onUpdate,
}: {
  props: ActiveObjectProps
  onUpdate: (p: Partial<ActiveObjectProps>) => void
}) {
  return (
    <div className="space-y-3">
      <SectionLabel icon={Layers} label="Image" />

      <SliderField
        label="Border Radius"
        value={props.borderRadius || 0}
        min={0}
        max={100}
        step={5}
        unit="px"
        onChange={(v) => onUpdate({ borderRadius: v })}
      />

      <div className="space-y-1.5">
        <Label className="text-[10px] font-semibold text-gray-500">Transform</Label>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[9px] gap-1 border-gray-200"
            onClick={() => onUpdate({ flipX: !props.flipX })}
          >
            <FlipHorizontal className="w-3 h-3" /> Flip H
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[9px] gap-1 border-gray-200"
            onClick={() => onUpdate({ flipY: !props.flipY })}
          >
            <FlipVertical className="w-3 h-3" /> Flip V
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[10px] font-semibold text-gray-500">Shadow</Label>
        <div className="grid grid-cols-2 gap-1">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[9px] border-gray-200"
            onClick={() =>
              onUpdate({ shadow: "rgba(0,0,0,0.15) 8px 8px 10px" })
            }
          >
            Soft
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[9px] border-gray-200"
            onClick={() => onUpdate({ shadow: null })}
          >
            None
          </Button>
        </div>
      </div>
    </div>
  )
}

function LayoutPanel({
  props,
  onUpdate,
}: {
  props: ActiveObjectProps
  onUpdate: (p: Partial<ActiveObjectProps>) => void
}) {
  return (
    <div className="border-t border-gray-100 pt-3 space-y-3">
      <SectionLabel icon={RotateCw} label="Layout" />

      <SliderField
        label="Opacity"
        value={Math.round((props.opacity ?? 1) * 100)}
        min={5}
        max={100}
        step={5}
        unit="%"
        onChange={(v) => onUpdate({ opacity: v / 100 })}
      />

      <SliderField
        label="Rotation"
        value={props.angle || 0}
        min={-180}
        max={180}
        step={5}
        unit="°"
        onChange={(v) => onUpdate({ angle: v })}
      />
    </div>
  )
}

function LayerPanel({
  onUpdate,
}: {
  onUpdate: (p: Partial<ActiveObjectProps>) => void
}) {
  return (
    <div className="border-t border-gray-100 pt-3 space-y-2">
      <SectionLabel icon={Layers} label="Layer" />
      <div className="grid grid-cols-2 gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-[9px] gap-1 border-gray-200"
          onClick={() =>
            onUpdate({
              lockMovementX: false,
              lockMovementY: false,
              lockScalingX: false,
              lockScalingY: false,
              lockRotation: false,
              hasControls: true,
              selectable: true,
              evented: true,
            })
          }
        >
          <Unlock className="w-3 h-3" /> Unlock
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-[9px] gap-1 border-gray-200"
          onClick={() =>
            onUpdate({
              lockMovementX: true,
              lockMovementY: true,
              lockScalingX: true,
              lockScalingY: true,
              lockRotation: true,
              hasControls: false,
            })
          }
        >
          <Lock className="w-3 h-3" /> Lock
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-[9px] gap-1 border-gray-200"
          onClick={() => onUpdate({ visible: false })}
        >
          <EyeOff className="w-3 h-3" /> Hide
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-[9px] gap-1 border-gray-200"
          onClick={() => onUpdate({ visible: true })}
        >
          <Eye className="w-3 h-3" /> Show
        </Button>
      </div>
    </div>
  )
}

function SectionLabel({ icon: Icon, label }: { icon: any; label: string }) {
  return (
    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
      <Icon className="w-3 h-3" /> {label}
    </span>
  )
}

function SmallToggle({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean
  onClick: () => void
  title: string
  children: React.ReactNode
}) {
  return (
    <Button
      variant={active ? "secondary" : "ghost"}
      size="icon"
      onClick={onClick}
      className={`h-7 w-7 ${active ? "bg-gray-100 text-gray-900" : "text-gray-400 hover:text-gray-600"}`}
      title={title}
    >
      {children}
    </Button>
  )
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] font-semibold text-gray-500">{label}</Label>
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-6 h-6 rounded border border-gray-200 p-0 cursor-pointer"
        />
        <span className="text-[9px] font-mono text-gray-400 uppercase">
          {value}
        </span>
      </div>
    </div>
  )
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onChange: (v: number) => void
}) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] font-semibold text-gray-500">
        {label} ({value}
        {unit || ""})
      </Label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-red-500 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer"
      />
    </div>
  )
}
