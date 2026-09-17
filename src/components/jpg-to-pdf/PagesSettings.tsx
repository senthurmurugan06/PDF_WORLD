// ============================================================
// JPG to PDF - Page Settings Panel
// ============================================================

import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { PAGE_SIZES, MARGIN_PRESETS } from "@/types/jpgToPdf"
import type { PageSizeKey, MarginPresetKey, Orientation, ImageFit } from "@/types/jpgToPdf"
import { MetadataSettings } from "./MetadataSettings"

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b p-4">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">{title}</h3>
      {children}
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-xs font-medium mb-1.5 block">{children}</label>
}

export function PagesSettings() {
  const settings = useJPGToPdfStore((s) => s.settings)
  const actions = useJPGToPdfStore((s) => s.actions)

  return (
    <div>
      {/* Page Size */}
      <Section title="Page Size">
        <Label>Size</Label>
        <select
          value={settings.pageSize}
          onChange={(e) => actions.setPageSize(e.target.value as PageSizeKey)}
          className="w-full h-9 rounded-lg border bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
        >
          {Object.entries(PAGE_SIZES).map(([key, val]) => (
            <option key={key} value={key}>
              {val.label}
            </option>
          ))}
        </select>
      </Section>

      {/* Orientation */}
      <Section title="Orientation">
        <div className="flex gap-2">
          {(["auto", "portrait", "landscape"] as Orientation[]).map((o) => (
            <button
              key={o}
              onClick={() => actions.setOrientation(o)}
              className={cn(
                "flex-1 h-9 rounded-lg border text-xs font-medium capitalize transition-colors",
                settings.orientation === o
                  ? "bg-red-600 text-white border-red-600"
                  : "bg-background hover:bg-muted"
              )}
            >
              {o}
            </button>
          ))}
        </div>
      </Section>

      {/* Margins */}
      <Section title="Margins">
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(MARGIN_PRESETS) as MarginPresetKey[]).map((key) => (
            <button
              key={key}
              onClick={() =>
                actions.setMargins({
                  ...settings.margins,
                  preset: key,
                })
              }
              className={cn(
                "h-8 rounded-lg border text-xs font-medium capitalize transition-colors",
                settings.margins.preset === key
                  ? "bg-red-600 text-white border-red-600"
                  : "bg-background hover:bg-muted"
              )}
            >
              {MARGIN_PRESETS[key].label}
            </button>
          ))}
        </div>
        {settings.margins.preset === "custom" && (
          <div className="grid grid-cols-2 gap-2 mt-3">
            {(["customTop", "customRight", "customBottom", "customLeft"] as const).map((key) => (
              <div key={key}>
                <Label>{key.replace("custom", "")}</Label>
                <input
                  type="number"
                  value={settings.margins[key]}
                  onChange={(e) =>
                    actions.setMargins({
                      ...settings.margins,
                      [key]: Number(e.target.value),
                    })
                  }
                  className="w-full h-8 rounded border bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Image Fit */}
      <Section title="Image Fit">
        <div className="space-y-1.5">
          {([
            { value: "fitPage", label: "Fit to Page" },
            { value: "fillPage", label: "Fill Page" },
            { value: "stretch", label: "Stretch" },
            { value: "originalSize", label: "Original Size" },
            { value: "center", label: "Center" },
          ] as { value: ImageFit; label: string }[]).map((opt) => (
            <button
              key={opt.value}
              onClick={() => actions.setImageFit(opt.value)}
              className={cn(
                "w-full h-9 rounded-lg border text-xs font-medium text-left px-3 transition-colors",
                settings.imageFit === opt.value
                  ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-300"
                  : "bg-background hover:bg-muted"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Section>

      {/* Background */}
      <Section title="Background">
        <div className="flex gap-2">
          {(["white", "black"] as const).map((bg) => (
            <button
              key={bg}
              onClick={() => actions.setBackground({ ...settings.background, type: bg })}
              className={cn(
                "w-10 h-10 rounded-lg border-2 transition-colors",
                settings.background.type === bg ? "border-red-600" : "border-muted",
                bg === "white" ? "bg-white" : "bg-black"
              )}
            />
          ))}
          <div className="relative">
            <input
              type="color"
              value={settings.background.customColor}
              onChange={(e) =>
                actions.setBackground({ type: "custom", customColor: e.target.value })
              }
              className="w-10 h-10 rounded-lg border-2 border-muted cursor-pointer"
            />
            {settings.background.type === "custom" && (
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full border-2 border-white" />
            )}
          </div>
        </div>
      </Section>

      {/* Quality */}
      <Section title="Quality">
        <div className="space-y-1.5">
          {(["original", "high", "medium", "low"] as const).map((q) => (
            <button
              key={q}
              onClick={() =>
                actions.setQuality({
                  ...settings.quality,
                  preset: q,
                  jpegQuality: q === "high" ? 0.92 : q === "medium" ? 0.75 : q === "low" ? 0.5 : 1,
                })
              }
              className={cn(
                "w-full h-9 rounded-lg border text-xs font-medium text-left px-3 capitalize transition-colors",
                settings.quality.preset === q
                  ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-300"
                  : "bg-background hover:bg-muted"
              )}
            >
              {q}
            </button>
          ))}
        </div>
        {settings.quality.preset === "custom" && (
          <div className="mt-3">
            <Label>JPEG Quality: {Math.round(settings.quality.jpegQuality * 100)}%</Label>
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
      </Section>

      {/* Metadata */}
      <MetadataSettings />
    </div>
  )
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ")
}
