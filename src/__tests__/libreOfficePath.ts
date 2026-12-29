// Portable LibreOffice discovery for tests (macOS / Linux / Windows).
// Override with LIBREOFFICE_PATH env var.
import * as fs from "fs"
import * as path from "path"

const CANDIDATES: Record<string, string[]> = {
  darwin: ["/Applications/LibreOffice.app/Contents/MacOS/soffice"],
  linux: ["/usr/bin/soffice", "/usr/local/bin/soffice", "/snap/bin/libreoffice"],
  win32: [
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
  ],
}

export function resolveLibreOfficePath(): string | null {
  const fromEnv = process.env.LIBREOFFICE_PATH
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv

  for (const candidate of CANDIDATES[process.platform] ?? []) {
    if (fs.existsSync(candidate)) return candidate
  }

  // Fall back to PATH lookup.
  const pathEnv = process.env.PATH ?? ""
  const exe = process.platform === "win32" ? "soffice.exe" : "soffice"
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue
    const candidate = path.join(dir, exe)
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

/** Resolved path, or a placeholder that will fail existsSync checks. */
export const LIBREOFFICE_PATH =
  resolveLibreOfficePath() ?? "soffice-not-found"
export const LIBREOFFICE_AVAILABLE = resolveLibreOfficePath() !== null
