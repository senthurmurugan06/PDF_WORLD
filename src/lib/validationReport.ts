// ============================================================
// Validation Report - Utility
// ============================================================
//
// Generates and formats PDF/A validation reports.
// ============================================================

import type {
  ValidationReport,
  ValidationRule,
  PdfAStandard,
} from "@/types/pdfA"

// --- Generate Report HTML ---
export function generateReportHtml(report: ValidationReport): string {
  const standardLabel = getStandardLabel(report.standard)
  const statusText = report.isValid ? "COMPLIANT" : "NON-COMPLIANT"

  const rulesByCategory = groupRulesByCategory(report.rules)

  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>PDF/A Validation Report - ${report.fileName}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1f2937; background: #f9fafb; padding: 2rem; }
    .container { max-width: 800px; margin: 0 auto; background: white; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); overflow: hidden; }
    .header { background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); color: white; padding: 2rem; }
    .header h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
    .header .subtitle { opacity: 0.9; font-size: 0.875rem; }
    .status-banner { padding: 1rem 2rem; text-align: center; font-weight: 600; font-size: 1.125rem; }
    .status-compliant { background: #dcfce7; color: #166534; }
    .status-non-compliant { background: #fee2e2; color: #991b1b; }
    .content { padding: 2rem; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 2rem; }
    .summary-item { text-align: center; padding: 1rem; border-radius: 8px; background: #f9fafb; }
    .summary-item .value { font-size: 1.5rem; font-weight: 700; }
    .summary-item .label { font-size: 0.75rem; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; }
    .summary-item.pass .value { color: #22c55e; }
    .summary-item.warning .value { color: #f59e0b; }
    .summary-item.error .value { color: #ef4444; }
    .summary-item.score .value { color: #3b82f6; }
    .category { margin-bottom: 1.5rem; }
    .category h3 { font-size: 0.875rem; font-weight: 600; color: #374151; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.75rem; padding-bottom: 0.5rem; border-bottom: 1px solid #e5e7eb; }
    .rule { display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.75rem; border-radius: 6px; margin-bottom: 0.5rem; }
    .rule.pass { background: #f0fdf4; }
    .rule.warning { background: #fffbeb; }
    .rule.error { background: #fef2f2; }
    .rule.info { background: #eff6ff; }
    .rule-icon { width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: bold; flex-shrink: 0; }
    .rule.pass .rule-icon { background: #22c55e; color: white; }
    .rule.warning .rule-icon { background: #f59e0b; color: white; }
    .rule.error .rule-icon { background: #ef4444; color: white; }
    .rule.info .rule-icon { background: #3b82f6; color: white; }
    .rule-content { flex: 1; }
    .rule-name { font-weight: 600; font-size: 0.875rem; }
    .rule-message { font-size: 0.8125rem; color: #4b5563; margin-top: 0.25rem; }
    .rule-suggestion { font-size: 0.75rem; color: #6b7280; margin-top: 0.25rem; font-style: italic; }
    .footer { padding: 1.5rem 2rem; background: #f9fafb; border-top: 1px solid #e5e7eb; font-size: 0.75rem; color: #6b7280; text-align: center; }
    @media print { body { padding: 0; background: white; } .container { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>PDF/A Validation Report</h1>
      <div class="subtitle">${escapeHtml(report.fileName)} &bull; ${standardLabel} &bull; ${new Date(report.timestamp).toLocaleString()}</div>
    </div>
    <div class="status-banner ${report.isValid ? 'status-compliant' : 'status-non-compliant'}">
      ${statusText}
    </div>
    <div class="content">
      <div class="summary">
        <div class="summary-item pass"><div class="value">${report.summary.passed}</div><div class="label">Passed</div></div>
        <div class="summary-item warning"><div class="value">${report.summary.warnings}</div><div class="label">Warnings</div></div>
        <div class="summary-item error"><div class="value">${report.summary.errors}</div><div class="label">Errors</div></div>
        <div class="summary-item score"><div class="value">${report.summary.complianceScore}%</div><div class="label">Score</div></div>
      </div>`

  for (const [category, rules] of Object.entries(rulesByCategory)) {
    html += `
      <div class="category">
        <h3>${formatCategory(category)}</h3>`

    for (const rule of rules) {
      const icon = rule.passed ? "✓" : rule.severity === "warning" ? "!" : rule.severity === "error" ? "✗" : "i"
      html += `
        <div class="rule ${rule.severity}">
          <div class="rule-icon">${icon}</div>
          <div class="rule-content">
            <div class="rule-name">${escapeHtml(rule.name)}</div>
            <div class="rule-message">${escapeHtml(rule.message)}</div>
            ${rule.suggestion ? `<div class="rule-suggestion">${escapeHtml(rule.suggestion)}</div>` : ""}
          </div>
        </div>`
    }

    html += `
      </div>`
  }

  html += `
    </div>
    <div class="footer">
      Generated by PDFWorld &bull; ${new Date().toLocaleString()}
    </div>
  </div>
</body>
</html>`

  return html
}

// --- Generate Report Text ---
export function generateReportText(report: ValidationReport): string {
  const standardLabel = getStandardLabel(report.standard)
  const statusText = report.isValid ? "COMPLIANT" : "NON-COMPLIANT"

  let text = `
PDF/A Validation Report
=======================

File: ${report.fileName}
Standard: ${standardLabel}
Date: ${new Date(report.timestamp).toLocaleString()}
Status: ${statusText}

Summary
-------
Passed: ${report.summary.passed}
Warnings: ${report.summary.warnings}
Errors: ${report.summary.errors}
Score: ${report.summary.complianceScore}%

Rules
-----`

  for (const rule of report.rules) {
    const status = rule.passed ? "PASS" : rule.severity.toUpperCase()
    text += `
[${status}] ${rule.name}
  ${rule.message}
${rule.suggestion ? `  Suggestion: ${rule.suggestion}` : ""}
`
  }

  text += `
Generated by PDFWorld - ${new Date().toLocaleString()}
`

  return text
}

// --- Helpers ---

function groupRulesByCategory(rules: readonly ValidationRule[]): Record<string, ValidationRule[]> {
  const grouped: Record<string, ValidationRule[]> = {}
  for (const rule of rules) {
    if (!grouped[rule.category]) grouped[rule.category] = []
    grouped[rule.category].push(rule)
  }
  return grouped
}

function getStandardLabel(standard: PdfAStandard): string {
  const labels: Record<PdfAStandard, string> = {
    "pdfa-1b": "PDF/A-1b (Level B)",
    "pdfa-2b": "PDF/A-2b (Level B)",
    "pdfa-2u": "PDF/A-2u (Level U)",
    "pdfa-3b": "PDF/A-3b (Level B)",
    "pdfa-3u": "PDF/A-3u (Level U)",
    "pdfa-4": "PDF/A-4",
  }
  return labels[standard] || standard
}

function formatCategory(category: string): string {
  const labels: Record<string, string> = {
    fonts: "Fonts",
    colours: "Colour Management",
    metadata: "Metadata",
    encryption: "Security",
    annotations: "Annotations",
    transparency: "Transparency",
    javascript: "JavaScript",
    multimedia: "Embedded Content",
    objects: "Objects",
    structure: "Document Structure",
    xmp: "XMP Metadata",
    icc: "ICC Profiles",
  }
  return labels[category] || category.charAt(0).toUpperCase() + category.slice(1)
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}
