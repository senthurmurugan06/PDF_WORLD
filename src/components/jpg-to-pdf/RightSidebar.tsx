// ============================================================
// JPG to PDF - Right Sidebar (Settings Panels)
// ============================================================

import { Settings, Image as ImageIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useJPGToPdfStore } from "@/store/jpgToPdfStore"
import { PagesSettings } from "./PagesSettings"
import { ImageSettings } from "./ImageSettings"


export function RightSidebar() {
  const rightPanelTab = useJPGToPdfStore((s) => s.rightPanelTab)
  const actions = useJPGToPdfStore((s) => s.actions)

  const tabs = [
    { id: "settings" as const, label: "Page Settings", icon: Settings },
    { id: "image" as const, label: "Image Settings", icon: ImageIcon },
  ]

  return (
    <div className="w-72 border-l bg-background flex flex-col shrink-0">
      {/* Tab Selector */}
      <div className="flex border-b">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => actions.setRightPanelTab(tab.id)}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors",
              rightPanelTab === tab.id
                ? "text-red-600 border-b-2 border-red-600"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {rightPanelTab === "settings" && <PagesSettings />}
        {rightPanelTab === "image" && <ImageSettings />}
      </div>
    </div>
  )
}
