// ============================================================
// Scan to PDF - Camera Manager
// ============================================================
//
// Manages camera lifecycle, permissions, stream handling,
// and provides a clean API for camera operations.
// ============================================================

import type { CameraFacingMode, CameraState, ScanCameraSettings } from "@/types/scanToPdf"
import {
  startCameraStream,
  stopCameraStream,
  captureFrameFromVideo,
  isCameraSupported,
  getDeviceCameras,
  switchFacingMode,
} from "@/utils/cameraUtils"

export interface CameraManagerState {
  readonly state: CameraState
  readonly facingMode: CameraFacingMode
  readonly stream: MediaStream | null
  readonly devices: readonly CameraDeviceInfo[]
  readonly error: string | null
}

export interface CameraDeviceInfo {
  readonly deviceId: string
  readonly label: string
  readonly facing: CameraFacingMode | "unknown"
}

export interface CameraManagerCallbacks {
  readonly onStateChange?: (state: CameraManagerState) => void
  readonly onError?: (error: string) => void
}

export class CameraManager {
  private _stream: MediaStream | null = null
  private _state: CameraState = "idle"
  private _facingMode: CameraFacingMode = "environment"
  private _devices: CameraDeviceInfo[] = []
  private _callbacks: CameraManagerCallbacks
  private _autoCaptureInterval: ReturnType<typeof setInterval> | null = null
  private _onFrameCapture: ((dataUrl: string) => void) | null = null

  constructor(callbacks: CameraManagerCallbacks = {}) {
    this._callbacks = callbacks
  }

  get state(): CameraState {
    return this._state
  }

  get facingMode(): CameraFacingMode {
    return this._facingMode
  }

  get stream(): MediaStream | null {
    return this._stream
  }

  get isSupported(): boolean {
    return isCameraSupported()
  }

  get devices(): readonly CameraDeviceInfo[] {
    return this._devices
  }

  async initialize(
    facingMode: CameraFacingMode = "environment",
    resolution: ScanCameraSettings["resolution"] = "high"
  ): Promise<void> {
    if (!isCameraSupported()) {
      this.updateState("no-camera")
      return
    }

    this.updateState("requesting")
    this._facingMode = facingMode

    try {
      // Enumerate devices
      this._devices = await this.enumerateDevices()

      // Start stream
      const stream = await startCameraStream(facingMode, resolution)
      this._stream = stream
      this.updateState("active")

      // Listen for track end (e.g., camera disconnect)
      for (const track of stream.getTracks()) {
        track.onended = () => {
          this.updateState("idle")
          this._stream = null
        }
      }
    } catch (err) {
      const message =
        err instanceof DOMException
          ? err.name === "NotAllowedError"
            ? "Camera permission denied"
            : err.name === "NotFoundError"
              ? "No camera found"
              : `Camera error: ${err.message}`
          : "Failed to access camera"

      this._callbacks.onError?.(message)
      this.updateState(
        err instanceof DOMException
          ? err.name === "NotAllowedError"
            ? "permission-denied"
            : "no-camera"
          : "error"
      )
    }
  }

  async switchCamera(): Promise<void> {
    const newFacing = switchFacingMode(this._facingMode)
    const resolution: ScanCameraSettings["resolution"] = "high"

    if (this._stream) {
      stopCameraStream(this._stream)
    }

    await this.initialize(newFacing, resolution)
  }

  captureFrame(video: HTMLVideoElement): string {
    return captureFrameFromVideo(video)
  }

  startAutoCapture(
    video: HTMLVideoElement,
    intervalMs: number = 1500,
    callback: (dataUrl: string) => void
  ): void {
    this.stopAutoCapture()
    this._onFrameCapture = callback
    this._autoCaptureInterval = setInterval(() => {
      if (video.readyState >= 2) {
        const frame = this.captureFrame(video)
        if (frame) {
          this._onFrameCapture?.(frame)
        }
      }
    }, intervalMs)
  }

  stopAutoCapture(): void {
    if (this._autoCaptureInterval) {
      clearInterval(this._autoCaptureInterval)
      this._autoCaptureInterval = null
    }
    this._onFrameCapture = null
  }

  stop(): void {
    this.stopAutoCapture()
    if (this._stream) {
      stopCameraStream(this._stream)
      this._stream = null
    }
    this.updateState("idle")
  }

  dispose(): void {
    this.stop()
    this._devices = []
  }

  private updateState(state: CameraState): void {
    this._state = state
    this._callbacks.onStateChange?.({
      state: this._state,
      facingMode: this._facingMode,
      stream: this._stream,
      devices: this._devices,
      error: null,
    })
  }

  private async enumerateDevices(): Promise<CameraDeviceInfo[]> {
    const devices = await getDeviceCameras()
    return devices.map((d) => ({
      deviceId: d.deviceId,
      label: d.label || `Camera ${d.deviceId.slice(0, 8)}`,
      facing:
        d.kind === "videoinput"
          ? ((d as any).getCapabilities?.().facingMode as CameraFacingMode | undefined) ?? "unknown"
          : "unknown",
    }))
  }
}

// --- Singleton for shared camera access ---

let sharedManager: CameraManager | null = null

export function getSharedCameraManager(
  callbacks?: CameraManagerCallbacks
): CameraManager {
  if (!sharedManager) {
    sharedManager = new CameraManager(callbacks)
  }
  return sharedManager
}

export function resetSharedCameraManager(): void {
  if (sharedManager) {
    sharedManager.dispose()
    sharedManager = null
  }
}
