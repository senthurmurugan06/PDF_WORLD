// ============================================================
// PDF -> Office conversion API client (Phase 52, Tasks 21-45)
//
// PDF->Word / PDF->PowerPoint / PDF->Excel conversion runs on the
// conversion server, NOT in the browser. The previous in-browser
// heuristic engines (documentAnalyzer -> wordExporter /
// presentationExporter / spreadsheet heuristics) produced
// text-only, mis-ordered output -- and for PPT a corrupt file
// (pptxgenjs writeFile() filename string wrapped in a Blob).
// There is deliberately NO silent fallback to those engines here:
// if the server cannot convert, the caller gets a structured
// error and must show it to the user.
//
// Contract (implemented by the server service):
//   POST {base}/api/convert
//     { file: base64, fileName, mimeType,
//       targetFormat: 'docx' | 'pptx-visual' | 'pptx-editable' | 'xlsx' }
//     -> 200 { success: true, file: base64, fileName, mimeType,
//              pageCount, qualityScore, validationStatus,
//              warnings: [], errors: [], duration, engine,
//              fallback: false }
//     -> 400/422/503 { success: false, errors: [...], errorCode }
//   GET {base}/api/health
//     -> { status, engines: { [name]: { available, licence,
//              gated, detail } }, warnings: [] }
//
// Base URL: VITE_CONVERSION_API_URL, else the existing
// VITE_LIBREOFFICE_SERVER_URL, else http://localhost:8000.
// (Office->PDF keeps its own SERVER_URL logic in
// conversionPipeline/ConversionPipeline.ts.)
// ============================================================

export type ConversionTargetFormat =
  | "docx"
  | "pptx-visual"
  | "pptx-editable"
  | "xlsx"

export type ConversionErrorCode =
  | "ENGINE_DISABLED_LICENCE"
  | "ENGINE_UNAVAILABLE"
  | "SCANNED_PDF_OCR_UNAVAILABLE"
  | "INVALID_FILE"
  | "UNSUPPORTED_CONVERSION"
  | "CONVERSION_TIMEOUT"
  | "OUTPUT_VALIDATION_FAILED"
  | "SERVER_UNREACHABLE"
  | "CANCELLED"
  | "UNKNOWN"

export interface ConversionApiResult {
  readonly blob: Blob
  readonly fileName: string
  readonly mimeType: string
  readonly pageCount: number | null
  readonly qualityScore: number | null
  readonly validationStatus: string | null
  readonly warnings: readonly string[]
  readonly errors: readonly string[]
  readonly durationMs: number | null
  readonly engine: string | null
  /** Always false: the server never silently degrades, and neither do we. */
  readonly fallback: false
}

export class ConversionApiError extends Error {
  readonly errorCode: ConversionErrorCode
  readonly serverErrors: readonly string[]
  readonly httpStatus: number | null
  /** Message safe to show to the user as-is. */
  readonly userMessage: string

  constructor(
    errorCode: ConversionErrorCode,
    userMessage: string,
    serverErrors: readonly string[] = [],
    httpStatus: number | null = null,
  ) {
    super(userMessage)
    this.name = "ConversionApiError"
    this.errorCode = errorCode
    this.userMessage = userMessage
    this.serverErrors = serverErrors
    this.httpStatus = httpStatus
  }
}

export interface ConversionEngineHealth {
  readonly available: boolean
  readonly licence: string | null
  readonly gated: boolean
  readonly detail: string | null
}

export interface ConversionHealth {
  readonly reachable: boolean
  readonly status: string | null
  readonly engines: Readonly<Record<string, ConversionEngineHealth>>
  readonly warnings: readonly string[]
}

const DEFAULT_TIMEOUT_MS = 180_000
const HEALTH_TIMEOUT_MS = 5_000

export function getConversionApiBaseUrl(): string {
  const base =
    import.meta.env.VITE_CONVERSION_API_URL ||
    import.meta.env.VITE_LIBREOFFICE_SERVER_URL ||
    "http://localhost:8000"
  return base.replace(/\/+$/, "")
}

const ERROR_MESSAGES: Record<ConversionErrorCode, string> = {
  ENGINE_DISABLED_LICENCE:
    "This conversion is currently disabled on the server pending a software licence decision. No file was produced. Please try again later or contact the administrator.",
  ENGINE_UNAVAILABLE:
    "The conversion engine for this format is unavailable on the server right now. No file was produced. Please try again later.",
  SCANNED_PDF_OCR_UNAVAILABLE:
    "This looks like a scanned PDF (no selectable text), and OCR is not available on the conversion server, so it cannot be converted yet. Try a text-based (born-digital) PDF instead.",
  INVALID_FILE:
    "The server could not read this file as a valid PDF. It may be corrupt or password-protected. No file was produced.",
  UNSUPPORTED_CONVERSION:
    "This conversion is not supported by the server. No file was produced.",
  CONVERSION_TIMEOUT:
    "The conversion took too long and timed out on the server. No file was produced. Try a smaller PDF or try again.",
  OUTPUT_VALIDATION_FAILED:
    "The server produced a file that failed validation, so it was discarded instead of giving you a broken download. Please try again.",
  SERVER_UNREACHABLE:
    "The conversion server is unreachable. PDF-to-Office conversion runs on the server, so it cannot continue offline. Check that the conversion service is running, then try again.",
  CANCELLED: "Conversion cancelled.",
  UNKNOWN:
    "The conversion failed on the server. No file was produced. Please try again.",
}

export function userMessageForErrorCode(
  errorCode: string | null | undefined,
  serverErrors: readonly string[] = [],
): string {
  const known = (Object.keys(ERROR_MESSAGES) as ConversionErrorCode[]).find(
    (code) => code === errorCode,
  )
  const base = known ? ERROR_MESSAGES[known] : ERROR_MESSAGES.UNKNOWN
  // Append the server's own detail when it adds information.
  const detail = serverErrors.find((e) => e && !base.includes(e))
  return detail ? `${base} (${detail})` : base
}

// --- base64 helpers (chunked: String.fromCharCode on a whole
// multi-MB buffer would overflow the call stack) ---

export async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  const CHUNK = 0x8000
  let binary = ""
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mimeType })
}

// --- wire types (untrusted JSON: every field optional) ---

interface ConvertResponseJson {
  success?: boolean
  file?: string
  fileName?: string
  mimeType?: string
  pageCount?: number
  qualityScore?: number
  validationStatus?: string
  warnings?: string[]
  errors?: string[]
  duration?: number
  engine?: string
  fallback?: boolean
  errorCode?: string
}

interface HealthResponseJson {
  status?: string
  engines?: Record<
    string,
    { available?: boolean; licence?: string; gated?: boolean; detail?: string }
  >
  warnings?: string[]
}

export interface ConvertOnServerOptions {
  readonly timeoutMs?: number
  /** External cancellation (e.g. the store's Cancel button). */
  readonly signal?: AbortSignal
}

/**
 * Convert one PDF on the server. Throws ConversionApiError with a
 * user-readable message on any failure -- callers must surface it,
 * never fall back to a lower-quality local conversion silently.
 */
export async function convertPdfOnServer(
  file: File,
  fileName: string,
  targetFormat: ConversionTargetFormat,
  options: ConvertOnServerOptions = {},
): Promise<ConversionApiResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onExternalAbort = () => controller.abort()
  options.signal?.addEventListener("abort", onExternalAbort)

  try {
    const base64 = await fileToBase64(file)
    let response: Response
    try {
      response = await fetch(`${getConversionApiBaseUrl()}/api/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file: base64,
          fileName,
          mimeType: file.type || "application/pdf",
          targetFormat,
        }),
        signal: controller.signal,
      })
    } catch (err) {
      if (options.signal?.aborted) {
        throw new ConversionApiError("CANCELLED", ERROR_MESSAGES.CANCELLED)
      }
      if (timedOut) {
        throw new ConversionApiError(
          "CONVERSION_TIMEOUT",
          ERROR_MESSAGES.CONVERSION_TIMEOUT,
        )
      }
      throw new ConversionApiError(
        "SERVER_UNREACHABLE",
        ERROR_MESSAGES.SERVER_UNREACHABLE,
        [err instanceof Error ? err.message : String(err)],
      )
    }

    let json: ConvertResponseJson | null = null
    try {
      json = (await response.json()) as ConvertResponseJson
    } catch {
      json = null
    }

    if (!response.ok || !json || json.success !== true || !json.file) {
      const serverErrors = json?.errors ?? []
      const errorCode = (json?.errorCode ?? "UNKNOWN") as ConversionErrorCode
      throw new ConversionApiError(
        errorCode,
        userMessageForErrorCode(json?.errorCode, serverErrors),
        serverErrors,
        response.status,
      )
    }

    const mimeType = json.mimeType || "application/octet-stream"
    return {
      blob: base64ToBlob(json.file, mimeType),
      fileName: json.fileName || fileName.replace(/\.pdf$/i, ""),
      mimeType,
      pageCount: typeof json.pageCount === "number" ? json.pageCount : null,
      qualityScore:
        typeof json.qualityScore === "number" ? json.qualityScore : null,
      validationStatus: json.validationStatus ?? null,
      warnings: json.warnings ?? [],
      errors: json.errors ?? [],
      durationMs: typeof json.duration === "number" ? json.duration : null,
      engine: json.engine ?? null,
      fallback: false,
    }
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener("abort", onExternalAbort)
  }
}

/**
 * Health probe. Never throws: an unreachable server is reported as
 * { reachable: false } so the UI can show an honest notice without
 * blocking the rest of the app.
 */
export async function checkConversionHealth(
  timeoutMs: number = HEALTH_TIMEOUT_MS,
): Promise<ConversionHealth> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`${getConversionApiBaseUrl()}/api/health`, {
      signal: controller.signal,
    })
    if (!response.ok) {
      return { reachable: false, status: null, engines: {}, warnings: [] }
    }
    const json = (await response.json()) as HealthResponseJson
    const engines: Record<string, ConversionEngineHealth> = {}
    for (const [name, info] of Object.entries(json.engines ?? {})) {
      engines[name] = {
        available: info?.available === true,
        licence: info?.licence ?? null,
        gated: info?.gated === true,
        detail: info?.detail ?? null,
      }
    }
    return {
      reachable: true,
      status: json.status ?? null,
      engines,
      warnings: json.warnings ?? [],
    }
  } catch {
    return { reachable: false, status: null, engines: {}, warnings: [] }
  } finally {
    clearTimeout(timer)
  }
}

// Engine registry keys are server-chosen; match on the format hints
// a key would naturally contain (e.g. "pdf2docx", "pptx-visual",
// "pdfplumber-excel"). If nothing matches we say nothing rather
// than guess -- the convert call itself returns the real error.
const TARGET_ENGINE_HINTS: Record<ConversionTargetFormat, readonly string[]> = {
  docx: ["docx", "word", "pdf2docx"],
  "pptx-visual": ["pptx-visual", "visual", "pptx"],
  "pptx-editable": ["pptx-editable", "editable", "pptx"],
  xlsx: ["xlsx", "excel", "pdfplumber", "spreadsheet"],
}

/**
 * User-facing notice for a target format given a health result, or
 * null when conversion looks available. Licence-gated engines are
 * called out explicitly instead of failing only at convert time.
 */
export function serverNoticeForTarget(
  health: ConversionHealth,
  targetFormat: ConversionTargetFormat,
): string | null {
  if (!health.reachable) {
    return "Conversion server unreachable. This tool converts on the server, so conversion will fail until the service is running."
  }
  const hints = TARGET_ENGINE_HINTS[targetFormat]
  const matching = Object.entries(health.engines).filter(([name]) =>
    hints.some((hint) => name.toLowerCase().includes(hint)),
  )
  // Prefer the most specific match (longest hint hit) so e.g.
  // "pptx-visual" is not shadowed by a generic "pptx" entry.
  matching.sort((a, b) => b[0].length - a[0].length)
  const entry = matching[0]
  if (!entry) return null
  const [name, info] = entry
  if (info.gated && !info.available) {
    return `This conversion is currently disabled on the server pending a software licence decision (engine: ${name}). Converting will not produce a file until it is enabled.`
  }
  if (!info.available) {
    return `The conversion engine for this format is unavailable on the server right now (engine: ${name}${info.detail ? ` — ${info.detail}` : ""}).`
  }
  return null
}

