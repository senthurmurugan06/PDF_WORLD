// ============================================================
// PPT to PDF - PDF Exporter Helper
// ============================================================

export function downloadPdf(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function openPdfInNewTab(blob: Blob): void {
  const url = URL.createObjectURL(blob)
  window.open(url, "_blank")
}
