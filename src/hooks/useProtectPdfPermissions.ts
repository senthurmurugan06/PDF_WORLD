// ============================================================
// Protect PDF - Permission Management Hook
// ============================================================

import { useCallback, useMemo } from "react"
import { useProtectPdfStore } from "@/store/protectPdfStore"
import { createProtectPermissionManager } from "@/lib/protectPermissionManager"
import type {
  PermissionFlags,
  PermissionPreset,
} from "@/types/protectPdf"
import { PERMISSION_LABELS } from "@/types/protectPdf"

const permissionManager = createProtectPermissionManager()

export function useProtectPdfPermissions() {
  const settings = useProtectPdfStore((s) => s.settings)
  const setPermissionPreset = useProtectPdfStore(
    (s) => s.actions.setPermissionPreset
  )
  const togglePermission = useProtectPdfStore(
    (s) => s.actions.togglePermission
  )
  const setAllPermissions = useProtectPdfStore(
    (s) => s.actions.setAllPermissions
  )

  const { permissions, permissionPreset } = settings

  const presets = useMemo(() => permissionManager.getPresets(), [])

  const enabledCount = useMemo(
    () => permissionManager.getEnabledCount(permissions),
    [permissions]
  )

  const disabledCount = useMemo(
    () => permissionManager.getDisabledCount(permissions),
    [permissions]
  )

  const allEnabled = useMemo(
    () => permissionManager.areAllEnabled(permissions),
    [permissions]
  )

  const allDisabled = useMemo(
    () => permissionManager.areAllDisabled(permissions),
    [permissions]
  )

  const permissionKeys = useMemo(
    () => permissionManager.getPermissionKeys(),
    []
  )

  const getLabel = useCallback((permission: keyof PermissionFlags) => {
    return PERMISSION_LABELS[permission]
  }, [])

  const handleSetPreset = useCallback(
    (preset: PermissionPreset) => {
      setPermissionPreset(preset)
    },
    [setPermissionPreset]
  )

  const handleToggle = useCallback(
    (permission: keyof PermissionFlags) => {
      togglePermission(permission)
    },
    [togglePermission]
  )

  const handleSelectAll = useCallback(() => {
    setAllPermissions(true)
  }, [setAllPermissions])

  const handleDeselectAll = useCallback(() => {
    setAllPermissions(false)
  }, [setAllPermissions])

  return {
    permissions,
    permissionPreset,
    presets,
    enabledCount,
    disabledCount,
    allEnabled,
    allDisabled,
    permissionKeys,
    getLabel,
    setPermissionPreset: handleSetPreset,
    togglePermission: handleToggle,
    selectAll: handleSelectAll,
    deselectAll: handleDeselectAll,
    setAllPermissions,
  }
}
