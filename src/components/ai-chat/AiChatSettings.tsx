// ============================================================
// AI Chat - Settings Dialog
// ============================================================

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useAiChat } from "@/hooks/useAiChat";
import type { AiProvider } from "@/types/aiSummarizer";

interface AiChatSettingsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PROVIDERS: { value: AiProvider; label: string }[] = [
  { value: "groq", label: "Groq (PDF World AI)" },
  { value: "openai", label: "OpenAI" },
  { value: "gemini", label: "Google Gemini" },
  { value: "claude", label: "Anthropic Claude" },
  { value: "grok", label: "Grok (xAI)" },
  { value: "ollama", label: "Ollama (Local)" },
];

const MODELS: Record<AiProvider, { value: string; label: string }[]> = {
  openai: [
    { value: "gpt-4o", label: "GPT-4o" },
    { value: "gpt-4o-mini", label: "GPT-4o Mini" },
    { value: "gpt-4-turbo", label: "GPT-4 Turbo" },
    { value: "gpt-3.5-turbo", label: "GPT-3.5 Turbo" },
  ],
  gemini: [
    { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
    { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
    { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash" },
  ],
  claude: [
    { value: "claude-3-5-sonnet-20241022", label: "Claude 3.5 Sonnet" },
    { value: "claude-3-haiku-20240307", label: "Claude 3 Haiku" },
  ],
  grok: [
    { value: "grok-4.3", label: "Grok 4.3 (1M context, lower cost)" },
    { value: "grok-4.7", label: "Grok 4.7 (flagship)" },
  ],
  groq: [
    { value: "openai/gpt-oss-120b", label: "GPT-OSS 120B (best quality)" },
    { value: "openai/gpt-oss-20b", label: "GPT-OSS 20B (fast)" },
  ],
  ollama: [
    { value: "llama3.2", label: "Llama 3.2" },
    { value: "llama3.1", label: "Llama 3.1" },
    { value: "mistral", label: "Mistral" },
    { value: "phi3", label: "Phi-3" },
  ],
};

export function AiChatSettings({ open, onOpenChange }: AiChatSettingsProps) {
  const { settings, updateSettings } = useAiChat();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>AI Chat Settings</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Provider */}
          <div className="space-y-2">
            <Label>AI Provider</Label>
            <Select
              value={settings.provider.provider}
              onValueChange={(v) =>
                updateSettings({
                  provider: {
                    ...settings.provider,
                    provider: v as AiProvider,
                    model: MODELS[v as AiProvider]?.[0]?.value || settings.provider.model,
                  },
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROVIDERS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* API Key */}
          {settings.provider.provider === "groq" && (
            <p className="text-xs text-muted-foreground">
              Powered by PDF World — no API key needed.
            </p>
          )}

          {settings.provider.provider !== "ollama" && settings.provider.provider !== "groq" && (
            <div className="space-y-2">
              <Label>API Key</Label>
              <Input
                type="password"
                value={settings.provider.apiKey}
                onChange={(e) =>
                  updateSettings({
                    provider: { ...settings.provider, apiKey: e.target.value },
                  })
                }
                placeholder={
                  settings.provider.provider === "grok"
                    ? "Enter your xAI API key (from console.x.ai)"
                    : `Enter ${settings.provider.provider} API key`
                }
              />
            </div>
          )}

          {/* Base URL for Ollama */}
          {settings.provider.provider === "ollama" && (
            <div className="space-y-2">
              <Label>Base URL</Label>
              <Input
                value={settings.provider.baseUrl || "http://localhost:11434"}
                onChange={(e) =>
                  updateSettings({
                    provider: { ...settings.provider, baseUrl: e.target.value },
                  })
                }
                placeholder="http://localhost:11434"
              />
            </div>
          )}

          {/* Model */}
          <div className="space-y-2">
            <Label>Model</Label>
            <Select
              value={settings.provider.model}
              onValueChange={(v) =>
                updateSettings({
                  provider: { ...settings.provider, model: v },
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODELS[settings.provider.provider]?.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Temperature */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Temperature</Label>
              <span className="text-sm text-muted-foreground">
                {settings.provider.temperature || 0.7}
              </span>
            </div>
            <Slider
              value={[settings.provider.temperature || 0.7]}
              onValueChange={([v]) =>
                updateSettings({
                  provider: { ...settings.provider, temperature: v },
                })
              }
              min={0}
              max={1}
              step={0.1}
            />
          </div>

          {/* Max Tokens */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Max Tokens</Label>
              <span className="text-sm text-muted-foreground">
                {settings.provider.maxTokens || 4096}
              </span>
            </div>
            <Slider
              value={[settings.provider.maxTokens || 4096]}
              onValueChange={([v]) =>
                updateSettings({
                  provider: { ...settings.provider, maxTokens: v },
                })
              }
              min={256}
              max={16384}
              step={256}
            />
          </div>

          {/* Streaming */}
          <div className="flex items-center justify-between">
            <Label>Streaming Responses</Label>
            <Switch
              checked={settings.provider.streaming !== false}
              onCheckedChange={(v) =>
                updateSettings({
                  provider: { ...settings.provider, streaming: v },
                })
              }
            />
          </div>

          {/* Context Chunks */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Context Chunks</Label>
              <span className="text-sm text-muted-foreground">
                {settings.maxContextChunks}
              </span>
            </div>
            <Slider
              value={[settings.maxContextChunks]}
              onValueChange={([v]) =>
                updateSettings({ maxContextChunks: v })
              }
              min={1}
              max={10}
              step={1}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
