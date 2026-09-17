export interface RecentFile {
  id: string
  name: string
  tool: string
  timestamp: number   // Unix ms — used for live relative time
  date: string        // fallback label for demo/static files
  size: string
}

const STORAGE_KEY = "pdfworld_recent_files"
const MAX_FILES = 20

export function getRecentFiles(): RecentFile[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")
  } catch {
    return []
  }
}

export function addRecentFile(file: Omit<RecentFile, "id" | "date" | "timestamp">): RecentFile {
  const existing = getRecentFiles()
  const now = Date.now()
  const newEntry: RecentFile = {
    ...file,
    id: `${now}-${Math.random().toString(36).slice(2)}`,
    timestamp: now,
    date: "",
  }
  const updated = [newEntry, ...existing].slice(0, MAX_FILES)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  window.dispatchEvent(new Event("recent-files-change"))
  return newEntry
}

/** Returns a human-readable relative time string that stays accurate over time */
export function getRelativeTime(file: RecentFile): string {
  // Static/demo files have no timestamp — use their date label
  if (!file.timestamp) return file.date

  const diffMs  = Date.now() - file.timestamp
  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHr  = Math.floor(diffMin / 60)
  const diffDay = Math.floor(diffHr / 24)

  if (diffSec < 10)  return "Just now"
  if (diffSec < 60)  return `${diffSec} seconds ago`
  if (diffMin === 1) return "1 minute ago"
  if (diffMin < 60)  return `${diffMin} minutes ago`
  if (diffHr === 1)  return "1 hour ago"
  if (diffHr < 24)   return `${diffHr} hours ago`
  if (diffDay === 1) return "Yesterday"
  if (diffDay < 7)   return `${diffDay} days ago`

  return new Date(file.timestamp).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  })
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024)             return `${bytes} B`
  if (bytes < 1024 * 1024)     return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function deleteRecentFile(id: string) {
  const existing = getRecentFiles()
  const updated = existing.filter(f => f.id !== id)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  window.dispatchEvent(new Event("recent-files-change"))
}

export function renameRecentFile(id: string, newName: string) {
  const existing = getRecentFiles()
  const updated = existing.map(f => {
    if (f.id === id) {
      const oldExt = f.name.includes('.') ? f.name.substring(f.name.lastIndexOf('.')) : ""
      let finalName = newName
      if (oldExt && !newName.endsWith(oldExt)) {
        finalName = newName + oldExt
      }
      return { ...f, name: finalName }
    }
    return f
  })
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  window.dispatchEvent(new Event("recent-files-change"))
}
