import { useState, useRef, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Search } from "lucide-react"
import { PDF_TOOLS } from "@/config/tools"
import { useLanguage } from "@/components/LanguageProvider"
import { TOOL_TRANSLATIONS } from "@/lib/toolTranslations"

export function NavbarSearch() {
  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { language, t } = useLanguage()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const results = query.trim() === "" ? [] : PDF_TOOLS.filter(tool => {
    const translation = TOOL_TRANSLATIONS[language]?.[tool.id] || { name: tool.name, desc: tool.description }
    const searchString = `${translation.name} ${translation.desc} ${tool.category}`.toLowerCase()
    return searchString.includes(query.toLowerCase())
  })

  const handleSelect = (toolId: string) => {
    setQuery("")
    setIsOpen(false)
    navigate(`/tools/${toolId}`)
  }

  return (
    <div ref={containerRef} className="relative w-full md:w-44 lg:w-56">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setIsOpen(true)
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={t("searchPlaceholder")}
          className="w-full pl-9 pr-4 py-2 h-9 text-xs rounded-full bg-muted/50 hover:bg-muted focus:bg-background border focus:outline-none focus:ring-1 focus:ring-primary transition-all"
        />
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 max-h-[300px] overflow-y-auto bg-popover text-popover-foreground border rounded-xl shadow-lg z-50 p-2 space-y-1">
          {results.map((tool) => {
            const translation = TOOL_TRANSLATIONS[language]?.[tool.id] || { name: tool.name, desc: tool.description }
            const Icon = tool.icon
            return (
              <button
                key={tool.id}
                onClick={() => handleSelect(tool.id)}
                className="w-full flex items-center gap-3 px-3 py-2 text-left rounded-lg hover:bg-muted transition-colors"
              >
                <div className={`p-1.5 rounded-md ${tool.color} shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="overflow-hidden">
                  <div className="text-xs font-semibold truncate">{translation.name}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{translation.desc}</div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
