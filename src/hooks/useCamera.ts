// ============================================================
// Scan to PDF - Camera Hook
// ============================================================

import { useCallback, useEffect, useRef, useState } from "react"
import { useScanPdfStore } from "@/store/scanPdfStore"
import { CameraManager, type CameraManagerState } from "@/lib/cameraManager"

export function useCamera() {
  const cameraState = useScanPdfStore((s) => s.cameraState)
  const facingMode = useScanPdfStore((s) => s.facingMode)
  const cameraError = useScanPdfStore((s) => s.cameraError)
  const setCameraState = useScanPdfStore((s) => s.actions.setCameraState)
  const setFacingMode = useScanPdfStore((s) => s.actions.setFacingMode)
  const setCameraError = useScanPdfStore((s) => s.actions.setCameraError)
  const cameraSettings = useScanPdfStore((s) => s.settings.camera)

  const managerRef = useRef<CameraManager | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [devices, setDevices] = useState<readonly CameraDeviceInfo[]>([])

  interface CameraDeviceInfo {
    readonly deviceId: string
    readonly label: string
  }

  // Initialize camera manager
  useEffect(() => {
    const manager = new CameraManager({
      onStateChange: (state: CameraManagerState) => {
        setCameraState(state.state)
        setFacingMode(state.facingMode)
        setDevices([...state.devices])
      },
      onError: (error: string) => {
        setCameraError(error)
      },
    })
    managerRef.current = manager

    return () => {
      manager.dispose()
      managerRef.current = null
    }
  }, [setCameraState, setFacingMode, setCameraError])

  // Start camera
  const startCamera = useCallback(async () => {
    if (!managerRef.current) return
    try {
      await managerRef.current.initialize(
        cameraSettings.facingMode,
        cameraSettings.resolution
      )
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : "Failed to start camera"
      )
    }
  }, [cameraSettings.facingMode, cameraSettings.resolution, setCameraError])

  // Stop camera
  const stopCamera = useCallback(() => {
    managerRef.current?.stop()
  }, [])

  // Switch camera
  const switchCamera = useCallback(async () => {
    if (!managerRef.current) return
    await managerRef.current.switchCamera()
  }, [])

  // Capture frame from video
  const captureFrame = useCallback(() => {
    if (!videoRef.current || !managerRef.current) return ""
    return managerRef.current.captureFrame(videoRef.current)
  }, [])

  // Start auto capture
  const startAutoCapture = useCallback(
    (callback: (dataUrl: string) => void) => {
      if (!videoRef.current || !managerRef.current) return
      managerRef.current.startAutoCapture(videoRef.current, 1500, callback)
    },
    []
  )

  // Stop auto capture
  const stopAutoCapture = useCallback(() => {
    managerRef.current?.stopAutoCapture()
  }, [])

  // Set video element ref
  const setVideoRef = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el
  }, [])

  return {
    cameraState,
    facingMode,
    cameraError,
    devices,
    videoRef: videoRef.current,
    startCamera,
    stopCamera,
    switchCamera,
    captureFrame,
    startAutoCapture,
    stopAutoCapture,
    setVideoRef,
  }
}
