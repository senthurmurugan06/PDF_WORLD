// ============================================================
// Protect PDF - Permission Panel Component
// ============================================================

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Shield, Check, X } from "lucide-react"
import type {
  PermissionFlags,
  PermissionPreset,
  PermissionPresetConfig,
} from "@/types/protectPdf"
import { PERMISSION_LABELS } from "@/types/protectPdf"

interface ProtectPdfPermissionPanelProps {
  permissions: PermissionFlags
  permissionPreset: PermissionPreset
  presets: readonly {
    readonly value: PermissionPreset
    readonly config: PermissionPresetConfig
  }[]
  enabledCount: number
  disabledCount: number
  allEnabled: boolean
  allDisabled: boolean
  permissionKeys: readonly (keyof PermissionFlags)[]
  onSetPermissionPreset: (preset: PermissionPreset) => void
  onTogglePermission: (permission: keyof PermissionFlags) => void
  onSelectAll: () => void
  onDeselectAll: () => void
}

export function ProtectPdfPermissionPanel({
  permissions,
  permissionPreset,
  presets,
  enabledCount,
  disabledCount,
  allEnabled,
  allDisabled,
  permissionKeys,
  onSetPermissionPreset,
  onTogglePermission,
  onSelectAll,
  onDeselectAll,
}: ProtectPdfPermissionPanelProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Shield className="h-4 w-4" />
          Permission Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              Preset Profiles
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {presets.map(({ value, config }) => (
                <Button
                  key={value}
                  variant={permissionPreset === value ? "default" : "outline"}
                  size="sm"
                  className="h-auto justify-start text-left"
                  onClick={() => onSetPermissionPreset(value)}
                >
                  <div className="flex flex-col items-start">
                    <p className="text-xs font-medium">{config.label}</p>
                    <p className="text-[10px] text-muted-foreground/70">
                      {config.description}
                    </p>
                  </div>
                </Button>
              ))}
            </div>
          </div>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              Individual Permissions
            </Label>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[10px]"
                onClick={onSelectAll}
                disabled={allEnabled}
              >
                <Check className="mr-1 h-2.5 w-2.5" />
                All
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[10px]"
                onClick={onDeselectAll}
                disabled={allDisabled}
              >
                <X className="mr-1 h-2.5 w-2.5" />
                None
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-6 text-[10px]"
                onClick={() => onSetPermissionPreset("custom")}
              >
                Reset to Custom
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            {permissionKeys.map((key) => (
              <div
                key={key}
                className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted/50"
              >
                <Label className="text-xs cursor-pointer" htmlFor={`perm-${key}`}>
                  {PERMISSION_LABELS[key]}
                </Label>
                <Switch
                  id={`perm-${key}`}
                  checked={permissions[key]}
                  onCheckedChange={() => onTogglePermission(key)}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="text-[10px]">
            {enabledCount} allowed
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            {disabledCount} restricted
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}
