import { ToolCard } from "@/components/shared/ToolCard"
import { PDF_TOOLS } from "@/config/tools"
import { motion } from "framer-motion"
import { Link } from "react-router-dom"
import { ArrowRight, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/LanguageProvider"

export default function Home() {
  const popularIds = [
    "create-pdf",
    "merge-pdf",
    "word-to-pdf",
    "powerpoint-to-pdf",
    "excel-to-pdf",
    "compress-pdf"
  ]
  const popularTools = popularIds
    .map(id => PDF_TOOLS.find(t => t.id === id))
    .filter(Boolean) as typeof PDF_TOOLS
  const { t } = useLanguage()

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative pt-20 pb-24 overflow-hidden">
        {/* Background Gradients */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[600px] bg-gradient-to-b from-primary/10 via-background to-background -z-10 blur-3xl opacity-50 dark:opacity-20 pointer-events-none" />
        
        <div className="container mx-auto px-4 max-w-[1024px]">
          <div className="text-center mb-12 space-y-4">
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-5xl md:text-7xl font-extrabold tracking-tight"
            >
              {t("finishTasksSec1")} <br className="hidden md:block" />
              <span className="text-primary relative inline-block">
                {t("finishTasksSec2")}
                <div className="absolute bottom-1 left-0 w-full h-3 bg-accent/30 -z-10 rotate-1"></div>
              </span>
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-xl text-muted-foreground max-w-2xl mx-auto"
            >
              {t("heroSubtitle")}
            </motion.p>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="max-w-3xl mx-auto relative z-10 text-center"
          >
            <div className="flex justify-center gap-4 mt-8">
              <Button size="lg" className="rounded-full px-8 text-base h-12" asChild>
                <Link to="/tools">{t("browseAllTools")} <ArrowRight className="ml-2 w-4 h-4" /></Link>
              </Button>
            </div>
            
            <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm font-medium text-muted-foreground">
              <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" /> {t("freeToUse")}</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" /> {t("secureProcessing")}</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" /> {t("noWatermarks")}</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Popular Tools */}
      <section className="py-24 bg-muted/30 border-y">
        <div className="container mx-auto px-4 max-w-[1280px]">
          <div className="text-center mb-12 max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl font-bold tracking-tight">{t("mostPopularTools")}</h2>
            <p className="text-muted-foreground">{t("popularToolsDesc")}</p>
            <div className="pt-2">
              <Button variant="ghost" asChild className="group rounded-full border border-primary/20 hover:border-primary/40 hover:bg-primary/5">
                <Link to="/tools">
                  {t("viewAllTools")} 
                  <ArrowRight className="ml-2 w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {popularTools.map((tool, index) => (
              <motion.div
                key={tool.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <ToolCard tool={tool} />
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      
      {/* Testimonials or Features could go here */}
      <section className="py-24">
        <div className="container mx-auto px-4 max-w-[1280px] text-center">
           <h2 className="text-3xl font-bold tracking-tight mb-4">{t("startSmarterTitle")}</h2>
           <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">{t("startSmarterDesc")}</p>
           <Button size="lg" className="rounded-full px-8">{t("createFreeAccount")}</Button>
        </div>
      </section>
    </div>
  )
}
