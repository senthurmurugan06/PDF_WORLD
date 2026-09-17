// ============================================================
// Scan to PDF - Camera Utilities
// ============================================================

import type { CameraFacingMode, CameraState, ScanCameraSettings } from "@/types/scanToPdf"

export interface CameraStreamConstraints {
  readonly video: MediaTrackConstraints
  readonly audio: false
}

export function buildCameraConstraints(
  facingMode: CameraFacingMode,
  resolution: ScanCameraSettings["resolution"]
): CameraStreamConstraints {
  const resolutionMap: Record<ScanCameraSettings["resolution"], MediaTrackConstraints> = {
    low: { width: { ideal: 640 }, height: { ideal: 480 } },
    medium: { width: { ideal: 1280 }, height: { ideal: 720 } },
    high: { width: { ideal: 1920 }, height: { ideal: 1080 } },
    max: { width: { ideal: 3840 }, height: { ideal: 2160 } },
  }

  return {
    video: {
      facingMode: { ideal: facingMode },
      ...resolutionMap[resolution],
    } as MediaTrackConstraints,
    audio: false,
  }
}

export async function requestCameraPermission(): Promise<CameraState> {
  try {
    const result = await navigator.permissions.query({ name: "camera" as PermissionName })
    if (result.state === "denied") return "permission-denied"
    if (result.state === "prompt") return "requesting"
    return "idle"
  } catch {
    // permissions API not supported, try accessing directly
    return "idle"
  }
}

export async function startCameraStream(
  facingMode: CameraFacingMode,
  resolution: ScanCameraSettings["resolution"]
): Promise<MediaStream> {
  const constraints = buildCameraConstraints(facingMode, resolution)
  try {
    return await navigator.mediaDevices.getUserMedia(constraints)
  } catch {
    // Fallback: try without specific resolution
    const fallback: MediaStreamConstraints = {
      video: { facingMode: { ideal: facingMode } },
      audio: false,
    }
    return await navigator.mediaDevices.getUserMedia(fallback)
  }
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return
  for (const track of stream.getTracks()) {
    track.stop()
  }
}

export function switchFacingMode(current: CameraFacingMode): CameraFacingMode {
  return current === "user" ? "environment" : "user"
}

export function captureFrameFromVideo(
  video: HTMLVideoElement,
  quality: number = 0.92
): string {
  const canvas = document.createElement("canvas")
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext("2d")
  if (!ctx) return ""
  ctx.drawImage(video, 0, 0)
  return canvas.toDataURL("image/jpeg", quality)
}

export function getVideoTracks(stream: MediaStream | null): MediaStreamTrack[] {
  if (!stream) return []
  return stream.getVideoTracks()
}

export function isCameraSupported(): boolean {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
}

export function getDeviceCameras(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return Promise.resolve([])
  }
  return navigator.mediaDevices.enumerateDevices().then((devices) =>
    devices.filter((d) => d.kind === "videoinput")
  )
}
