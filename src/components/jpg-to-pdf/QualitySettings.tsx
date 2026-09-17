// ============================================================
// JPG to PDF - Quality Settings Panel
// ============================================================

import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import type { QualityPreset } from "@/types/jpgToPdf"

export function QualitySettings() {
  const settings = useJPGToPdfStore((s) => s.settings)
  const actions = useJPGToPdfStore((s) => s.actions)

  const presets: { value: QualityPreset; label: string; desc: string }[] = [
    { value: "original", label: "Original", desc: "No compression applied" },
    { value: "high", label: "High Quality", desc: "92% JPEG quality" },
    { value: "medium", label: "Medium", desc: "75% JPEG quality" },
    { value: "low", label: "Low", desc: "50% JPEG quality — smaller file" },
    { value: "custom", label: "Custom", desc: "Choose your own quality" },
  ]

  return (
    <div className="p-4 space-y-3">
      {presets.map((preset) => (
        <button
          key={preset.value}
          onClick={() =>
            actions.setQuality({
              ...settings.quality,
              preset: preset.value,
              jpegQuality:
                preset.value === "high" ? 0.92
                : preset.value === "medium" ? 0.75
                : preset.value === "low" ? 0.5
                : preset.value === "custom" ? settings.quality.jpegQuality
                : 1,
            })
          }
          className={`w-full text-left p-3 rounded-lg border transition-colors ${
            settings.quality.preset === preset.value
              ? "bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800"
              : "hover:bg-muted border-transparent"
          }`}
        >
          <p className="text-xs font-medium">{preset.label}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{preset.desc}</p>
        </button>
      ))}

      {settings.quality.preset === "custom" && (
        <div className="pt-2">
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-medium">JPEG Quality</label>
            <span className="text-[10px] text-muted-foreground">
              {Math.round(settings.quality.jpegQuality * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.01"
            value={settings.quality.jpegQuality}
            onChange={(e) =>
              actions.setQuality({
                ...settings.quality,
                jpegQuality: Number(e.target.value),
              })
            }
            className="w-full accent-red-600"
          />
        </div>
      )}
    </div>
  )
}
