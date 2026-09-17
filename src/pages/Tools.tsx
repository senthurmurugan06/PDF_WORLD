import { PDF_TOOLS, ToolCategory } from "@/config/tools"
import { ToolCard } from "@/components/shared/ToolCard"
import { useState } from "react"
import { Search, X } from "lucide-react"
import { useLanguage } from "@/components/LanguageProvider"
import { TOOL_TRANSLATIONS } from "@/lib/toolTranslations"

const CATEGORY_META: Record<ToolCategory, { title: string; desc: string; badgeClass: string }> = {
  "Organize": { 
    title: "Organize PDF", 
    desc: "Merge, split, remove, extract, or re-order PDF pages to structured formats.", 
    badgeClass: "bg-red-500/10 text-red-500 border-red-500/20"
  },
  "Optimize": { 
    title: "Optimize PDF", 
    desc: "Compress size, repair files, or perform searchable OCR on scanned docs.", 
    badgeClass: "bg-orange-500/10 text-orange-500 border-orange-500/20"
  },
  "Convert": { 
    title: "Convert PDF", 
    desc: "Convert Office docs, HTML, and images to and from high fidelity PDF files.", 
    badgeClass: "bg-blue-500/10 text-blue-500 border-blue-500/20"
  },
  "Edit": { 
    title: "Edit PDF", 
    desc: "Create blank pages, crop dimensions, add page numbers, watermarks, or annotations.", 
    badgeClass: "bg-purple-500/10 text-purple-500 border-purple-500/20"
  },
  "Security": { 
    title: "Security & Signature", 
    desc: "Add passwords, unlock files, sign contracts, and compare document changes.", 
    badgeClass: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
  },
  "AI Tools": { 
    title: "AI & Intelligence", 
    desc: "Automatically summarize text, translate document pages, or convert files to markdown.", 
    badgeClass: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20"
  }
}

export default function Tools() {
  const [filter, setFilter] = useState<ToolCategory | "All">("All")
  const [searchQuery, setSearchQuery] = useState("")
  const { language, t } = useLanguage()

  const categories: (ToolCategory | "All")[] = ["All", "Edit", "Convert", "Organize", "Optimize", "Security", "AI Tools"]

  const filteredTools = PDF_TOOLS.filter(tool => {
    // If filtering by a specific category, only match that category
    if (filter !== "All" && tool.category !== filter) return false

    // If searching, check against translated name/description
    if (searchQuery.trim() !== "") {
      const translation = TOOL_TRANSLATIONS[language]?.[tool.id] || { name: tool.name, desc: tool.description }
      const searchString = `${translation.name} ${translation.desc} ${tool.category}`.toLowerCase()
      return searchString.includes(searchQuery.toLowerCase())
    }

    return true
  })

  const activeCategories = filter === "All" 
    ? (["Edit", "Convert", "Organize", "Optimize", "Security", "AI Tools"] as ToolCategory[])
    : [filter]

  return (
    <div className="container mx-auto py-16 px-4 max-w-[1280px]">
      <div className="mb-12">
        <h1 className="text-4xl font-bold tracking-tight mb-4">{t("allTools")}</h1>
        <p className="text-lg text-muted-foreground max-w-2xl">
          Everything you need to manage your PDF files. From simple conversions to advanced AI processing.
        </p>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md mb-8">
        <Search className="absolute left-3.5 top-3 h-5 w-5 text-muted-foreground" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t("searchPlaceholder") || "Search PDF tools..."}
          className="w-full pl-11 pr-10 py-2.5 h-11 text-sm rounded-full bg-muted/40 hover:bg-muted/60 focus:bg-background border focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute right-3.5 top-3 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Categories Toolbar */}
      <div className="flex flex-wrap gap-2 mb-12">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              filter === cat 
                ? "bg-primary text-primary-foreground shadow-sm" 
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredTools.length === 0 ? (
        <div className="text-center py-16 bg-muted/10 border border-dashed rounded-3xl p-8 max-w-md mx-auto">
          <p className="text-muted-foreground text-sm font-semibold">No tools found matching "{searchQuery}"</p>
          <button 
            onClick={() => { setSearchQuery(""); setFilter("All"); }} 
            className="text-primary text-xs font-bold underline mt-2"
          >
            Clear search filters
          </button>
        </div>
      ) : searchQuery.trim() !== "" ? (
        /* Flat Grid for Search Results */
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-foreground">Search Results</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </div>
      ) : (
        /* Grouped Sections Layout (iLovePDF Style) */
        <div className="space-y-16">
          {activeCategories.map((cat) => {
            const meta = CATEGORY_META[cat]
            const toolsInCat = filteredTools.filter((t) => t.category === cat)
            if (toolsInCat.length === 0) return null

            return (
              <div key={cat} className="space-y-6 border-t pt-10 first:border-t-0 first:pt-0">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <h2 className="text-2xl font-bold tracking-tight text-foreground">{meta.title}</h2>
                    <p className="text-muted-foreground text-sm max-w-xl">{meta.desc}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {toolsInCat.map((tool) => (
                    <ToolCard key={tool.id} tool={tool} />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
