// ============================================================
// Protect PDF - Workspace Component
// ============================================================

import { useEffect } from "react"
import { useProtectPdfStore } from "@/store/protectPdfStore"
import { useProtectPdf } from "@/hooks/useProtectPdf"
import { ProtectPdfToolbar } from "./ProtectPdfToolbar"
import { ProtectPdfSidebar } from "./ProtectPdfSidebar"
import { ProtectPdfPreview } from "./ProtectPdfPreview"
import { ProtectPdfPasswordPanel } from "./ProtectPdfPasswordPanel"
import { ProtectPdfPermissionPanel } from "./ProtectPdfPermissionPanel"
import { ProtectPdfEncryptionPanel } from "./ProtectPdfEncryptionPanel"
import { ProtectPdfSettings } from "./ProtectPdfSettings"
import { ProtectPdfProgress } from "./ProtectPdfProgress"
import { ProtectPdfEmptyState } from "./ProtectPdfEmptyState"
import { ProtectPdfSourcePasswordDialog } from "./ProtectPdfSourcePasswordDialog"

interface ProtectPdfWorkspaceProps {
  onCancel: () => void
}

export function ProtectPdfWorkspace({ onCancel }: ProtectPdfWorkspaceProps) {
  const {
    files,
    settings,
    error,
    showSidebar,
    showSettings,
    viewMode,
    hasFiles,
    canProtect,
    allCompleted,
    completedCount,
     selectedFileId,
    selectedFile,
    sourcePasswordPromptFileId,
    setSourcePassword,
    clearSourcePasswordPrompt,
    fileInputRef,
    toggleSidebar,
    toggleSettings,
    toggleViewMode,
    handleFileUpload,
    selectFile,
    updateExportSettings,
    isDragging,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
    handleFileInputChange,
    removeFile,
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
    password,
    userStrength,
    ownerStrength,
    hasUserPassword,
    hasOwnerPassword,
    hasAnyPassword,
    userPasswordsMatch,
    ownerPasswordsMatch,
    setUserPassword,
    setConfirmUserPassword,
    setOwnerPassword,
    setConfirmOwnerPassword,
    toggleUserPasswordVisibility,
    toggleOwnerPasswordVisibility,
    generateUserPassword,
    generateOwnerPassword,
    getStrengthColor,
    getStrengthLabel,
    getStrengthBarColor,
    permissions,
    permissionPreset,
    presets,
    enabledCount,
    disabledCount,
    allEnabled,
    allDisabled,
    permissionKeys,
    setPermissionPreset,
    togglePermission,
    selectAll,
    deselectAll,
    setAllPermissions: _setAllPermissions,
    jobs,
    isProcessing,
    protectAll,
    cancelAll,
    retryFile,
    downloadFile,
    downloadAll,
  } = useProtectPdf()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case "o":
            e.preventDefault()
            handleFileUpload()
            break
          case "p":
            e.preventDefault()
            if (canProtect) protectAll()
            break
          case "enter":
            e.preventDefault()
            if (canProtect) protectAll()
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
    canProtect,
    protectAll,
    allCompleted,
    downloadAll,
    isProcessing,
    cancelAll,
  ])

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
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/20">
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
              Release to upload and configure protection
            </p>
          </div>
        </div>
      )}

      <ProtectPdfToolbar
        showSidebar={showSidebar}
        onToggleSidebar={toggleSidebar}
        onUpload={handleFileUpload}
        onProtect={() => protectAll()}
        onDownload={downloadAll}
        onToggleSettings={toggleSettings}
        onToggleViewMode={toggleViewMode}
        viewMode={viewMode}
        hasFiles={hasFiles}
        canProtect={canProtect}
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
          <ProtectPdfSidebar
            isVisible={showSidebar}
            files={files}
            selectedFileId={selectedFileId}
            onSelectFile={selectFile}
            onRemoveFile={removeFile}
          />

          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex flex-1 overflow-hidden">
              <ProtectPdfPreview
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
                <ProtectPdfSettings
                  isVisible={showSettings}
                  onClose={toggleSettings}
                  settings={settings.export}
                  onUpdateSettings={updateExportSettings}
                />
              )}
            </div>

            <div className="border-t border-border bg-background p-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <ProtectPdfPasswordPanel
                  password={password}
                  userStrength={userStrength}
                  ownerStrength={ownerStrength}
                  hasUserPassword={hasUserPassword}
                  hasOwnerPassword={hasOwnerPassword}
                  hasAnyPassword={hasAnyPassword}
                  userPasswordsMatch={userPasswordsMatch}
                  ownerPasswordsMatch={ownerPasswordsMatch}
                  onSetUserPassword={setUserPassword}
                  onSetConfirmUserPassword={setConfirmUserPassword}
                  onSetOwnerPassword={setOwnerPassword}
                  onSetConfirmOwnerPassword={setConfirmOwnerPassword}
                  onToggleUserPasswordVisibility={toggleUserPasswordVisibility}
                  onToggleOwnerPasswordVisibility={toggleOwnerPasswordVisibility}
                  onGenerateUserPassword={generateUserPassword}
                  onGenerateOwnerPassword={generateOwnerPassword}
                  getStrengthColor={getStrengthColor}
                  getStrengthLabel={getStrengthLabel}
                  getStrengthBarColor={getStrengthBarColor}
                />
                <ProtectPdfPermissionPanel
                  permissions={permissions}
                  permissionPreset={permissionPreset}
                  presets={presets}
                  enabledCount={enabledCount}
                  disabledCount={disabledCount}
                  allEnabled={allEnabled}
                  allDisabled={allDisabled}
                  permissionKeys={permissionKeys}
                  onSetPermissionPreset={setPermissionPreset}
                  onTogglePermission={togglePermission}
                  onSelectAll={selectAll}
                  onDeselectAll={deselectAll}
                />
                <ProtectPdfEncryptionPanel
                  algorithm={settings.encryption.algorithm}
                  compatibilityMode={settings.encryption.compatibilityMode}
                  onSetAlgorithm={(algo) =>
                    useProtectPdfStore.getState().actions.setEncryptionAlgorithm(algo)
                  }
                  onSetCompatibilityMode={(enabled) =>
                    useProtectPdfStore.getState().actions.setCompatibilityMode(enabled)
                  }
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <ProtectPdfEmptyState onUpload={handleFileUpload} />
      )}

      <div className="flex items-center justify-between border-t border-border bg-background px-4 py-3">
        <button
          onClick={onCancel}
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          &larr; Back to Tools
        </button>
        <div className="flex items-center gap-2">
          {hasFiles && (
            <span className="text-xs text-muted-foreground">
              {files.length} file{files.length !== 1 ? "s" : ""} &middot;{" "}
              {completedCount} protected
            </span>
          )}
        </div>
      </div>

      <ProtectPdfProgress
        jobs={jobs}
        files={files}
        isProcessing={isProcessing}
        completedCount={completedCount}
        onDownloadFile={downloadFile}
        onRetryFile={retryFile}
        onDownloadAll={downloadAll}
      />

      <ProtectPdfSourcePasswordDialog
        isOpen={sourcePasswordPromptFileId !== null}
        fileName={
          sourcePasswordPromptFileId
            ? files.find((f) => f.id === sourcePasswordPromptFileId)?.name ||
              null
            : null
        }
        onPasswordSubmit={(password) => {
          if (sourcePasswordPromptFileId) {
            setSourcePassword(sourcePasswordPromptFileId, password)
          }
        }}
        onCancel={clearSourcePasswordPrompt}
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
