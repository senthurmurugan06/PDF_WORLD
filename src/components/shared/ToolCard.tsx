import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { ToolItem } from "@/config/tools"
import { useLanguage } from "@/components/LanguageProvider"
import { TOOL_TRANSLATIONS } from "@/lib/toolTranslations"

export function ToolCard({ tool }: { tool: ToolItem }) {
  const Icon = tool.icon
  const { language } = useLanguage()

  const translation = TOOL_TRANSLATIONS[language]?.[tool.id] || { name: tool.name, desc: tool.description }

  return (
    <motion.div
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.98 }}
      className="group relative h-full flex flex-col w-full"
    >
      <Link to={`/tools/${tool.id}`} className="flex flex-col h-full w-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-2xl">
        <div className="flex-1 rounded-2xl border bg-card p-6 shadow-sm transition-all duration-300 group-hover:shadow-md group-hover:border-primary/30 flex flex-col items-start text-left w-full">
          <div className={`p-3 rounded-xl mb-4 ${tool.color}`}>
            <Icon className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-lg mb-2 group-hover:text-primary transition-colors">{translation.name}</h3>
          <p className="text-sm text-muted-foreground line-clamp-2">{translation.desc}</p>
        </div>
      </Link>
    </motion.div>
  )
}
