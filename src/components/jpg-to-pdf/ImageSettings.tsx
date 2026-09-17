// ============================================================
// JPG to PDF - Image Settings Panel
// ============================================================

import { useImageEditor } from "@/hooks/useImageEditor"

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b p-4">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">{title}</h3>
      {children}
    </div>
  )
}

function SliderControl({
  label,
  value,
  min = -100,
  max = 100,
  onChange,
}: {
  label: string
  value: number
  min?: number
  max?: number
  onChange: (v: number) => void
}) {
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between mb-1">
        <label className="text-xs font-medium">{label}</label>
        <span className="text-[10px] text-muted-foreground">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-red-600 h-1"
      />
    </div>
  )
}

function ToggleButton({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
        active
          ? "bg-red-600 text-white border-red-600"
          : "bg-background hover:bg-muted border-muted"
      }`}
    >
      {label}
    </button>
  )
}

export function ImageSettings() {
  const {
    selectedImage,
    rotateLeft,
    rotateRight,
    flipHorizontal,
    flipVertical,
    updateBrightness,
    updateContrast,
    updateSaturation,
    updateBlur,
    updateSharpen,
    toggleGrayscale,
    toggleSepia,
    toggleInvert,
    resetEdits,
  } = useImageEditor()

  if (!selectedImage) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <p className="text-xs text-muted-foreground">
          Select a single image to edit its properties
        </p>
      </div>
    )
  }

  const s = selectedImage.editorSettings

  return (
    <div>
      {/* Transform */}
      <Section title="Transform">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={rotateLeft}
            className="h-9 rounded-lg border text-xs font-medium hover:bg-muted transition-colors"
          >
            Rotate Left 90
          </button>
          <button
            onClick={rotateRight}
            className="h-9 rounded-lg border text-xs font-medium hover:bg-muted transition-colors"
          >
            Rotate Right 90
          </button>
          <button
            onClick={flipHorizontal}
            className="h-9 rounded-lg border text-xs font-medium hover:bg-muted transition-colors"
          >
            Flip Horizontal
          </button>
          <button
            onClick={flipVertical}
            className="h-9 rounded-lg border text-xs font-medium hover:bg-muted transition-colors"
          >
            Flip Vertical
          </button>
        </div>
      </Section>

      {/* Adjustments */}
      <Section title="Adjustments">
        <SliderControl label="Brightness" value={s.brightness} onChange={updateBrightness} />
        <SliderControl label="Contrast" value={s.contrast} onChange={updateContrast} />
        <SliderControl label="Saturation" value={s.saturation} onChange={updateSaturation} />
        <SliderControl label="Blur" value={s.blur} min={0} max={20} onChange={updateBlur} />
        <SliderControl label="Sharpen" value={s.sharpen} min={0} max={10} onChange={updateSharpen} />
      </Section>

      {/* Filters */}
      <Section title="Filters">
        <div className="flex flex-wrap gap-2">
          <ToggleButton label="Grayscale" active={s.grayscale} onClick={toggleGrayscale} />
          <ToggleButton label="Sepia" active={s.sepia} onClick={toggleSepia} />
          <ToggleButton label="Invert" active={s.invert} onClick={toggleInvert} />
        </div>
      </Section>

      {/* Reset */}
      <div className="p-4">
        <button
          onClick={resetEdits}
          className="w-full h-9 rounded-lg border text-xs font-medium text-muted-foreground hover:bg-muted transition-colors"
        >
          Reset All Edits
        </button>
      </div>
    </div>
  )
}
