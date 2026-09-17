// ============================================================
// Scan to PDF - Camera Component
// ============================================================

import { useEffect, useRef, useCallback, useState } from "react"
import {
  CameraOff,
  RefreshCw,
  Zap,
  ZapOff,
  Circle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useCamera } from "@/hooks/useCamera"
import { useCapture } from "@/hooks/useCapture"
import { useScanPdfStore } from "@/store/scanPdfStore"

interface ScanPdfCameraProps {
  isVisible: boolean
}

export function ScanPdfCamera({ isVisible }: ScanPdfCameraProps) {
  const {
    cameraState,
    facingMode,
    cameraError,
    startCamera,
    stopCamera,
    switchCamera,
    captureFrame,
    setVideoRef,
  } = useCamera()

  const { captureFromCamera } = useCapture()
  const showCamera = useScanPdfStore((s) => s.showCamera)
  const videoContainerRef = useRef<HTMLDivElement>(null)
  const videoElRef = useRef<HTMLVideoElement>(null)
  const [_isFullscreen, _setIsFullscreen] = useState(false)
  const [autoCaptureActive, setAutoCaptureActive] = useState(false)

  // Connect video element to camera
  useEffect(() => {
    if (!showCamera || !isVisible) return

    const videoEl = videoElRef.current
    if (!videoEl) return

    setVideoRef(videoEl)

    const start = async () => {
      try {
        await startCamera()
      } catch {
        // Camera initialization failed
      }
    }

    start()

    return () => {
      stopCamera()
      setVideoRef(null)
    }
  }, [showCamera, isVisible, startCamera, stopCamera, setVideoRef])

  // Handle capture button click
  const handleCapture = useCallback(() => {
    const videoEl = videoElRef.current
    if (!videoEl || cameraState !== "active") return

    const frame = captureFrame()
    if (frame) {
      captureFromCamera(frame)
    }
  }, [cameraState, captureFrame, captureFromCamera])

  // Handle auto capture toggle
  const toggleAutoCapture = useCallback(() => {
    setAutoCaptureActive((prev) => !prev)
  }, [])

  // Keyboard shortcut for capture
  useEffect(() => {
    if (!showCamera || !isVisible) return

    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault()
        handleCapture()
      }
    }

    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [showCamera, isVisible, handleCapture])

  if (!showCamera || !isVisible) return null

  return (
    <div
      ref={videoContainerRef}
      className="relative bg-black rounded-lg overflow-hidden flex items-center justify-center"
      style={{ minHeight: "300px" }}
    >
      {/* Camera Permission / Error State */}
      {cameraState === "permission-denied" && (
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <CameraOff className="w-12 h-12 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Camera permission denied. Please allow camera access in your browser settings.
          </p>
          <Button variant="outline" size="sm" onClick={startCamera}>
            Retry
          </Button>
        </div>
      )}

      {cameraState === "no-camera" && (
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <CameraOff className="w-12 h-12 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No camera detected. Please connect a camera and try again.
          </p>
        </div>
      )}

      {cameraState === "requesting" && (
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Requesting camera access...</p>
        </div>
      )}

      {cameraError && cameraState === "error" && (
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <CameraOff className="w-12 h-12 text-destructive" />
          <p className="text-sm text-destructive">{cameraError}</p>
          <Button variant="outline" size="sm" onClick={startCamera}>
            Retry
          </Button>
        </div>
      )}

      {/* Video Element */}
      <video
        ref={videoElRef}
        autoPlay
        playsInline
        muted
        className={`w-full h-full object-contain ${
          cameraState === "active" ? "block" : "hidden"
        }`}
        style={{ transform: facingMode === "user" ? "scaleX(-1)" : "none" }}
      />

      {/* Camera Controls Overlay */}
      {cameraState === "active" && (
        <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-3">
          {/* Switch Camera */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={switchCamera}
                  className="rounded-full bg-black/50 hover:bg-black/70 text-white border-0"
                >
                  <RefreshCw className="w-5 h-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Switch Camera</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Capture Button */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={handleCapture}
                  className="w-16 h-16 rounded-full bg-white hover:bg-white/90 text-black border-4 border-white/50"
                >
                  <Circle className="w-8 h-8 fill-current" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Capture (Space)</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Auto Capture Toggle */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={toggleAutoCapture}
                  className={`rounded-full bg-black/50 hover:bg-black/70 text-white border-0 ${
                    autoCaptureActive ? "ring-2 ring-white" : ""
                  }`}
                >
                  {autoCaptureActive ? (
                    <ZapOff className="w-5 h-5" />
                  ) : (
                    <Zap className="w-5 h-5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Auto Capture</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}

      {/* Camera State Indicator */}
      {cameraState === "active" && (
        <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/50 rounded-full px-3 py-1">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs text-white font-medium">LIVE</span>
        </div>
      )}
    </div>
  )
}
