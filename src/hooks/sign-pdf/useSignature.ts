import { useCallback, useState } from "react"
import { useSignPdfStore } from "@/store/signPdfStore"
import type { SavedSignature } from "@/types/signPdf"

export function useSignature() {
  const {
    savedSignatures,
    signatureAppearance,
    actions,
  } = useSignPdfStore((s) => ({
    savedSignatures: s.savedSignatures,
    signatureAppearance: s.signatureAppearance,
    actions: s.actions,
  }))

  const [activeSignature, setActiveSignature] = useState<string | null>(null)

  const selectSignature = useCallback(
    (signature: SavedSignature) => {
      setActiveSignature(signature.imageDataUrl)
    },
    []
  )

  const removeSignature = useCallback(
    (id: string) => {
      actions.deleteSignature(id)
      if (activeSignature) setActiveSignature(null)
    },
    [actions, activeSignature]
  )

  return {
    signatures: savedSignatures,
    activeSignature,
    signatureAppearance,
    selectSignature,
    removeSignature,
    setAppearance: actions.setSignatureAppearance,
    addSignature: actions.saveSignature,
  }
}
