// ============================================================
// Translate PDF - Language Selector Component
// ============================================================

import { useShallow } from "zustand/react/shallow"
import { useTranslatePdfStore } from "@/store/translatePdfStore"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { ArrowLeftRight } from "lucide-react"
import {
  TRANSLATION_LANGUAGE_LABELS,
  AUTO_DETECT_VALUE,
  type TranslationLanguage,
} from "@/types/translatePdf"

interface LanguageSelectorProps {
  disabled?: boolean
}

const LANGUAGE_ENTRIES = Object.entries(TRANSLATION_LANGUAGE_LABELS) as [
  TranslationLanguage,
  string
][]

export function LanguageSelector({ disabled }: LanguageSelectorProps) {
  const { sourceLanguage, targetLanguage, actions } = useTranslatePdfStore(
    useShallow((s) => ({
      sourceLanguage: s.sourceLanguage,
      targetLanguage: s.targetLanguage,
      actions: s.actions,
    }))
  )

  return (
    <div className="flex items-center gap-1">
      <Select
        value={sourceLanguage}
        onValueChange={(v) => actions.setSourceLanguage(v as TranslationLanguage)}
        disabled={disabled}
      >
        <SelectTrigger className="w-[130px] h-8 text-xs">
          <SelectValue placeholder="Source" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTO_DETECT_VALUE}>Auto Detect</SelectItem>
          {LANGUAGE_ENTRIES.map(([code, name]) => (
            <SelectItem key={code} value={code}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        variant="ghost"
        size="sm"
        className="h-8 w-8 p-0 shrink-0"
        onClick={() => actions.swapLanguages()}
        disabled={disabled || sourceLanguage === "auto"}
      >
        <ArrowLeftRight className="h-3.5 w-3.5" />
      </Button>

      <Select
        value={targetLanguage}
        onValueChange={(v) => actions.setTargetLanguage(v as TranslationLanguage)}
        disabled={disabled}
      >
        <SelectTrigger className="w-[130px] h-8 text-xs">
          <SelectValue placeholder="Target" />
        </SelectTrigger>
        <SelectContent>
          {LANGUAGE_ENTRIES.map(([code, name]) => (
            <SelectItem key={code} value={code}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
