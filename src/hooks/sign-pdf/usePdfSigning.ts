import { useCallback, useEffect, useRef } from "react"
import { useShallow } from "zustand/react/shallow"
import { useSignPdfStore } from "@/store/signPdfStore"

export function usePdfSigning() {
  const {
    files,
    selectedFileId,
    exportSettings,
    isProcessing,
    currentMessage,
    currentSignerName,
    actions,
  } = useSignPdfStore(useShallow((s) => ({
    files: s.files,
    selectedFileId: s.selectedFileId,
    exportSettings: s.exportSettings,
    isProcessing: s.isProcessing,
    currentMessage: s.currentMessage,
    currentSignerName: s.currentSignerName,
    actions: s.actions,
  })))

  const renderQueueRef = useRef<Map<string, HTMLCanvasElement>>(new Map())

  useEffect(() => {
    return () => {
      renderQueueRef.current.clear()
    }
  }, [])

  const addFiles = useCallback(
    async (newFiles: File[]) => {
      for (const file of newFiles) {
        await actions.addFile(file)
      }
    },
    [actions]
  )

  const selectedFile = files.find((f) => f.id === selectedFileId) ?? null

  const startSigning = useCallback(async () => {
    await actions.signAll()
  }, [actions])

  const signOne = useCallback(
    async (fileId: string) => {
      await actions.signFile(fileId)
    },
    [actions]
  )

  const cancelSigning = useCallback(() => {
    actions.cancelAll()
  }, [actions])

  const downloadFile = useCallback(
    (fileId: string) => {
      actions.downloadFile(fileId)
    },
    [actions]
  )

  const downloadAll = useCallback(() => {
    actions.downloadAll()
  }, [actions])

  return {
    files,
    selectedFileId,
    selectedFile,
    exportSettings,
    isProcessing,
    currentMessage,
    currentSignerName,
    setCurrentSignerName: actions.setCurrentSignerName,
    setExportSettings: actions.setExportSettings,
    addFiles,
    removeFile: actions.removeFile,
    selectFile: actions.selectFile,
    startSigning,
    signOne,
    cancelSigning,
    downloadFile,
    downloadAll,
  }
}
