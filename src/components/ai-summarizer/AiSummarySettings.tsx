// ============================================================
// AI Summarizer - Settings Dialog
// AI provider configuration and summary options
// ============================================================

import { useCallback } from "react"
import { useShallow } from "zustand/react/shallow"
import { useAiSummarizerStore } from "@/store/aiSummarizerStore"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  PROVIDER_LABELS,
  DEFAULT_MODELS,
  type AiProvider,
  type SummaryOptions,
} from "@/types/aiSummarizer"

interface AiSummarySettingsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AiSummarySettings({ open, onOpenChange }: AiSummarySettingsProps) {
  const {
    providerConfig,
    summaryOptions,
    actions,
  } = useAiSummarizerStore(useShallow((s) => ({
    providerConfig: s.providerConfig,
    summaryOptions: s.summaryOptions,
    actions: s.actions,
  })))

  const handleProviderChange = useCallback(
    (provider: AiProvider) => {
      actions.setProviderConfig({
        provider,
        model: DEFAULT_MODELS[provider][0]?.id || "",
      })
    },
    [actions]
  )

  const handleOptionChange = useCallback(
    (key: keyof SummaryOptions, value: boolean) => {
      actions.setSummaryOptions({ [key]: value })
    },
    [actions]
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>AI Settings</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Provider Settings */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">AI Provider</h3>
            <div className="space-y-2">
              <div>
                <Label className="text-xs">Provider</Label>
                <Select
                  value={providerConfig.provider}
                  onValueChange={(v) => handleProviderChange(v as AiProvider)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PROVIDER_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {providerConfig.provider === "groq" && (
                <p className="text-xs text-muted-foreground">
                  Powered by PDF World — no API key needed.
                </p>
              )}

              {providerConfig.provider !== "ollama" && providerConfig.provider !== "groq" && (
                <div>
                  <Label className="text-xs">API Key</Label>
                  <Input
                    type="password"
                    className="mt-1"
                    placeholder={
                      providerConfig.provider === "grok"
                        ? "Enter your xAI API key (from console.x.ai)"
                        : "Enter your API key"
                    }
                    value={providerConfig.apiKey}
                    onChange={(e) =>
                      actions.setProviderConfig({ apiKey: e.target.value })
                    }
                  />
                </div>
              )}

              <div>
                <Label className="text-xs">Model</Label>
                <Select
                  value={providerConfig.model}
                  onValueChange={(v) => actions.setProviderConfig({ model: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(DEFAULT_MODELS[providerConfig.provider] || []).map((model) => (
                      <SelectItem key={model.id} value={model.id}>
                        {model.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {providerConfig.provider === "ollama" && (
                <div>
                  <Label className="text-xs">Base URL</Label>
                  <Input
                    className="mt-1"
                    placeholder="http://localhost:11434"
                    value={providerConfig.baseUrl || ""}
                    onChange={(e) =>
                      actions.setProviderConfig({ baseUrl: e.target.value })
                    }
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">
                    Temperature: {providerConfig.temperature}
                  </Label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={providerConfig.temperature}
                    onChange={(e) =>
                      actions.setProviderConfig({
                        temperature: parseFloat(e.target.value),
                      })
                    }
                    className="w-full mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Max Tokens</Label>
                  <Input
                    type="number"
                    className="mt-1"
                    value={providerConfig.maxTokens}
                    onChange={(e) =>
                      actions.setProviderConfig({
                        maxTokens: parseInt(e.target.value) || 4096,
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <Label className="text-xs">Streaming</Label>
                <Switch
                  checked={providerConfig.streaming}
                  onCheckedChange={(checked) =>
                    actions.setProviderConfig({ streaming: checked })
                  }
                />
              </div>
            </div>
          </div>

          {/* Summary Options */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Summary Options</h3>
            <div className="space-y-2">
              {[
                { key: "preserveHeadings" as const, label: "Preserve Headings" },
                { key: "keepBulletPoints" as const, label: "Keep Bullet Points" },
                { key: "includeTables" as const, label: "Include Tables" },
                { key: "includeNumbers" as const, label: "Include Numbers" },
                { key: "includeDates" as const, label: "Include Dates" },
                { key: "includeReferences" as const, label: "Include References" },
                { key: "includeEquations" as const, label: "Include Equations" },
                { key: "highlightImportantTopics" as const, label: "Highlight Important Topics" },
                { key: "extractKeyFindings" as const, label: "Extract Key Findings" },
                { key: "extractRecommendations" as const, label: "Extract Recommendations" },
              ].map(({ key, label }) => (
                <div key={key} className="flex items-center justify-between">
                  <Label className="text-xs">{label}</Label>
                  <Switch
                    checked={summaryOptions[key]}
                    onCheckedChange={(checked) => handleOptionChange(key, checked)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-border">
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
