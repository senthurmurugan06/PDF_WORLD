// ============================================================
// JPG to PDF - Metadata Settings Panel
// ============================================================

import { useJPGToPdfStore } from "@/store/jpgToPdfStore"

export function MetadataSettings() {
  const metadata = useJPGToPdfStore((s) => s.settings.metadata)
  const actions = useJPGToPdfStore((s) => s.actions)

  const update = (field: keyof typeof metadata, value: string) => {
    actions.updateSettings({
      metadata: { ...metadata, [field]: value },
    })
  }

  return (
    <div className="border-b p-4">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
        PDF Metadata
      </h3>
      <div className="space-y-2">
        {([
          { key: "title", label: "Document Title", placeholder: "My Document" },
          { key: "author", label: "Author", placeholder: "Author name" },
          { key: "subject", label: "Subject", placeholder: "Subject" },
          { key: "keywords", label: "Keywords", placeholder: "keyword1, keyword2" },
        ] as const).map((field) => (
          <div key={field.key}>
            <label className="text-xs font-medium mb-1 block">{field.label}</label>
            <input
              type="text"
              value={metadata[field.key]}
              onChange={(e) => update(field.key, e.target.value)}
              placeholder={field.placeholder}
              className="w-full h-8 rounded-lg border bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
