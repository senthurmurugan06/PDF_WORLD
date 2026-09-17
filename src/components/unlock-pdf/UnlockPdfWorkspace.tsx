// ============================================================
// Unlock PDF - Workspace Component
// ============================================================

import { useEffect, useCallback, useMemo } from "react"
import { useUnlockPdf } from "@/hooks/useUnlockPdf"
import { UnlockPdfToolbar } from "./UnlockPdfToolbar"
import { UnlockPdfSidebar } from "./UnlockPdfSidebar"
import { UnlockPdfPreview } from "./UnlockPdfPreview"
import { UnlockPdfSettings } from "./UnlockPdfSettings"
import { UnlockPdfProgress } from "./UnlockPdfProgress"
import { UnlockPdfPasswordDialog } from "./UnlockPdfPasswordDialog"
import { UnlockPdfSecurityDashboard } from "./UnlockPdfSecurityDashboard"
import { UnlockPdfPermissionViewer } from "./UnlockPdfPermissionViewer"
import { UnlockPdfEncryptionViewer } from "./UnlockPdfEncryptionViewer"
import { UnlockPdfEmptyState } from "./UnlockPdfEmptyState"

interface UnlockPdfWorkspaceProps {
  onCancel: () => void
}

export function UnlockPdfWorkspace({ onCancel }: UnlockPdfWorkspaceProps) {
  const {
    files,
    settings,
    error,
    showSidebar,
    showSettings,
    viewMode,
    hasFiles,
    canUnlock,
    allCompleted,
    completedCount,
    fileInputRef,
    toggleSidebar,
    toggleSettings,
    toggleViewMode,
    handleFileUpload,
    updateSettings,
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileInputChange,
    removeFile,
    selectedFileId,
    selectFile,
    previewFile,
    renderedPages,
    isRendering,
    currentPage,
    zoom,
    pageCount,
    renderedPageEntries,
    goToPage,
    goToNextPage,
    goToPrevPage,
    zoomIn,
    zoomOut,
    zoomReset,
    promptFile,
    currentPassword,
    showPassword,
    isAnimating: passwordAnimating,
    setPassword,
    validateAndUnlock,
    cancel: cancelPassword,
    toggleShowPassword,
    openPrompt,
    permissionFlags,
    restrictedPermissions,
    hasRestrictions,
    algorithm,
    strength,
    securityLevel,
    jobs,
    isProcessing,
    unlockAll,
    cancelAll,
    retryFile,
    downloadFile,
    downloadAll,
  } = useUnlockPdf()

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) || null,
    [files, selectedFileId]
  )

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case "o":
            e.preventDefault()
            handleFileUpload()
            break
          case "u":
            e.preventDefault()
            if (canUnlock) unlockAll()
            break
          case "s":
            e.preventDefault()
            if (allCompleted) downloadAll()
            break
        }
      }
      if (e.key === "Escape" && isProcessing) {
        cancelAll()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [
    handleFileUpload,
    canUnlock,
    unlockAll,
    allCompleted,
    downloadAll,
    isProcessing,
    cancelAll,
  ])

  const handleOpenPassword = useCallback(
    (fileId: string) => {
      openPrompt(fileId)
    },
    [openPrompt]
  )

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/10 border-2 border-dashed border-primary">
          <div className="text-center">
            <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center">
              <svg
                className="h-8 w-8 text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
            </div>
            <p className="text-lg font-semibold text-primary">
              Drop PDF files here
            </p>
            <p className="text-sm text-muted-foreground">
              Release to upload and analyze
            </p>
          </div>
        </div>
      )}

      <UnlockPdfToolbar
        showSidebar={showSidebar}
        onToggleSidebar={toggleSidebar}
        onUpload={handleFileUpload}
        onUnlock={() => unlockAll()}
        onDownload={downloadAll}
        onToggleSettings={toggleSettings}
        onToggleViewMode={toggleViewMode}
        viewMode={viewMode}
        hasFiles={hasFiles}
        canUnlock={canUnlock}
        isProcessing={isProcessing}
        allCompleted={allCompleted}
        onCancel={cancelAll}
      />

      {error && (
        <div className="border-b border-destructive/20 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      {hasFiles ? (
        <div className="flex flex-1 overflow-hidden">
          <UnlockPdfSidebar
            isVisible={showSidebar}
            files={files}
            selectedFileId={selectedFileId}
            onSelectFile={selectFile}
            onRemoveFile={removeFile}
            onOpenPassword={handleOpenPassword}
            securityLevel={securityLevel}
            hasRestrictions={hasRestrictions}
            restrictedPermissions={restrictedPermissions}
            algorithm={algorithm}
            strength={strength}
          />

          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex flex-1 overflow-hidden">
              <UnlockPdfPreview
                previewFile={previewFile || selectedFile}
                renderedPages={renderedPages}
                isRendering={isRendering}
                currentPage={currentPage}
                zoom={zoom}
                pageCount={pageCount}
                viewMode={viewMode}
                renderedPageEntries={renderedPageEntries}
                onGoToPage={goToPage}
                onGoToNextPage={goToNextPage}
                onGoToPrevPage={goToPrevPage}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                onZoomReset={zoomReset}
              />

              {showSettings && (
                <UnlockPdfSettings
                  isVisible={showSettings}
                  onClose={toggleSettings}
                  settings={settings}
                  onUpdateSettings={updateSettings}
                />
              )}
            </div>

            <div className="border-t border-border bg-background p-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <UnlockPdfSecurityDashboard
                  securityInfo={selectedFile?.securityInfo || null}
                  securityLevel={securityLevel}
                />
                <UnlockPdfPermissionViewer
                  permissionFlags={permissionFlags}
                  restrictedPermissions={restrictedPermissions}
                />
                <UnlockPdfEncryptionViewer
                  algorithm={algorithm}
                  strength={strength}
                  pdfVersion={selectedFile?.securityInfo?.pdfVersion || "1.7"}
                  securityHandler={
                    selectedFile?.securityInfo?.securityHandler || "None"
                  }
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <UnlockPdfEmptyState onUpload={handleFileUpload} />
      )}

      <div className="border-t border-border bg-background px-4 py-3 flex items-center justify-between">
        <button
          onClick={onCancel}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          &larr; Back to Tools
        </button>
        <div className="flex items-center gap-2">
          {hasFiles && (
            <span className="text-xs text-muted-foreground">
              {files.length} file{files.length !== 1 ? "s" : ""} &middot;{" "}
              {completedCount} unlocked
            </span>
          )}
        </div>
      </div>

      <UnlockPdfProgress
        jobs={jobs}
        files={files}
        isProcessing={isProcessing}
        completedCount={completedCount}
        onDownloadFile={downloadFile}
        onRetryFile={retryFile}
        onDownloadAll={downloadAll}
      />

      <UnlockPdfPasswordDialog
        isOpen={promptFile !== null}
        fileName={promptFile?.name || null}
        currentPassword={currentPassword}
        onSetPassword={(pw) => {
          if (promptFile) setPassword(promptFile.id, pw)
        }}
        onValidateAndUnlock={() => {
          if (promptFile) validateAndUnlock(promptFile.id)
        }}
        onCancel={cancelPassword}
        onToggleShowPassword={toggleShowPassword}
        showPassword={showPassword}
        isAnimating={passwordAnimating}
        error={promptFile?.error || null}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />
    </div>
  )
}
