// ============================================================
// Scan to PDF - Document Capture Engine
// ============================================================
//
// Interface: DocumentCaptureEngine
// Implementation: ClientDocumentCaptureEngine
//
// Handles camera initialization, frame capture, file upload,
// and document border detection.
// ============================================================

import type { CameraFacingMode, DocumentCorners, ScanCameraSettings } from "@/types/scanToPdf"
import {
  startCameraStream,
  stopCameraStream,
  captureFrameFromVideo,
  switchFacingMode,
} from "@/utils/cameraUtils"
import {
  fileToDataUrl,
  detectDocumentCorners,
  createThumbnail,
} from "@/utils/imageUtils"

// --- Engine Interface ---

export interface DocumentCaptureEngine {
  /** Initialize camera with given settings */
  initializeCamera(
    facingMode: CameraFacingMode,
    resolution: ScanCameraSettings["resolution"]
  ): Promise<MediaStream>

  /** Capture a single frame from the video element */
  captureFrame(video: HTMLVideoElement): string

  /** Switch between front/rear camera */
  switchCamera(): CameraFacingMode

  /** Stop the camera stream */
  stopCamera(): void

  /** Upload images from file input */
  uploadImages(files: readonly File[]): Promise<readonly CapturedImage[]>

  /** Process a single file into a CapturedImage */
  processFile(file: File): Promise<CapturedImage>

  /** Detect document borders in an image */
  detectDocument(dataUrl: string): Promise<DocumentCorners | null>

  /** Create thumbnail from data URL */
  createThumbnail(dataUrl: string): Promise<string>

  /** Cancel any in-progress operation */
  cancel(): void

  /** Release all resources */
  dispose(): void

  /** Current camera stream */
  readonly stream: MediaStream | null

  /** Current facing mode */
  readonly facingMode: CameraFacingMode
}

// --- Captured Image ---

export interface CapturedImage {
  readonly id: string
  readonly originalDataUrl: string
  readonly thumbnail: string
  readonly width: number
  readonly height: number
  readonly fileName: string
  readonly fileSize: number
  readonly capturedAt: number
}

// --- Client Implementation ---

let captureIdCounter = 0

export class ClientDocumentCaptureEngine implements DocumentCaptureEngine {
  private _stream: MediaStream | null = null
  private _facingMode: CameraFacingMode = "environment"
  private _abortController: AbortController | null = null

  get stream(): MediaStream | null {
    return this._stream
  }

  get facingMode(): CameraFacingMode {
    return this._facingMode
  }

  async initializeCamera(
    facingMode: CameraFacingMode,
    resolution: ScanCameraSettings["resolution"]
  ): Promise<MediaStream> {
    this.stopCamera()
    this._facingMode = facingMode
    this._abortController = new AbortController()

    const stream = await startCameraStream(facingMode, resolution)
    this._stream = stream
    return stream
  }

  captureFrame(video: HTMLVideoElement): string {
    return captureFrameFromVideo(video)
  }

  switchCamera(): CameraFacingMode {
    this._facingMode = switchFacingMode(this._facingMode)
    return this._facingMode
  }

  stopCamera(): void {
    if (this._stream) {
      stopCameraStream(this._stream)
      this._stream = null
    }
    if (this._abortController) {
      this._abortController.abort()
      this._abortController = null
    }
  }

  async uploadImages(files: readonly File[]): Promise<readonly CapturedImage[]> {
    const results: CapturedImage[] = []

    for (const file of files) {
      try {
        const image = await this.processFile(file)
        results.push(image)
      } catch {
        // Skip failed files
      }
    }

    return results
  }

  async processFile(file: File): Promise<CapturedImage> {
    const dataUrl = await fileToDataUrl(file)
    const thumbnail = await createThumbnail(dataUrl, 200, 200)

    // Get image dimensions
    const dims = await new Promise<{ width: number; height: number }>(
      (resolve) => {
        const img = new Image()
        img.onload = () =>
          resolve({ width: img.naturalWidth, height: img.naturalHeight })
        img.onerror = () => resolve({ width: 0, height: 0 })
        img.src = dataUrl
      }
    )

    return {
      id: `capture-${Date.now()}-${++captureIdCounter}`,
      originalDataUrl: dataUrl,
      thumbnail,
      width: dims.width,
      height: dims.height,
      fileName: file.name,
      fileSize: file.size,
      capturedAt: Date.now(),
    }
  }

  async detectDocument(dataUrl: string): Promise<DocumentCorners | null> {
    return detectDocumentCorners(dataUrl)
  }

  async createThumbnail(dataUrl: string): Promise<string> {
    return createThumbnail(dataUrl, 200, 200)
  }

  cancel(): void {
    if (this._abortController) {
      this._abortController.abort()
      this._abortController = null
    }
  }

  dispose(): void {
    this.cancel()
    this.stopCamera()
  }
}
