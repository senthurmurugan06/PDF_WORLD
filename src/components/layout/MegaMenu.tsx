import { Link } from "react-router-dom";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { 
  Merge, Split, Trash2, FileText, LayoutTemplate, Scan,
  Shrink, Wrench, FileSearch,
  Image as ImageIcon, FileType2, Presentation, FileSpreadsheet, Globe as GlobeIcon,
  RotateCw, Hash, Droplet, Crop, PenTool, FormInput,
  Unlock, Lock, Signature, Eraser, GitCompare,
  Brain, Languages, FileCode2, FilePlus, ChevronRight
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { CATEGORY_TRANSLATIONS, TOOL_TRANSLATIONS } from "@/lib/toolTranslations";

export function MegaMenu() {
  const { language, t } = useLanguage()

  const getToolName = (path: string, defaultName: string) => {
    const toolId = path.replace("/tools/", "")
    return TOOL_TRANSLATIONS[language]?.[toolId]?.name || defaultName
  }

  const getCategoryTitle = (title: string) => {
    return CATEGORY_TRANSLATIONS[language]?.[title] || title
  }

  const columns = [
    {
      title: "ORGANIZE PDF",
      color: "bg-red-500",
      accent: "text-red-500 bg-red-500/10",
      items: [
        { name: "Create PDF", icon: FilePlus, path: "/tools/create-pdf" },
        { name: "Merge PDF", icon: Merge, path: "/tools/merge-pdf" },
        { name: "Split PDF", icon: Split, path: "/tools/split-pdf" },
        { name: "Remove pages", icon: Trash2, path: "/tools/remove-pages" },
        { name: "Extract pages", icon: FileText, path: "/tools/extract-pages" },
        { name: "Organize PDF", icon: LayoutTemplate, path: "/tools/organize-pdf" },
        { name: "Scan to PDF", icon: Scan, path: "/tools/scan-pdf" },
      ]
    },
    {
      title: "CONVERT TO PDF",
      color: "bg-amber-500",
      accent: "text-amber-500 bg-amber-500/10",
      items: [
        { name: "JPG to PDF", icon: ImageIcon, path: "/tools/jpg-to-pdf" },
        { name: "WORD to PDF", icon: FileType2, path: "/tools/word-to-pdf" },
        { name: "POWERPOINT to PDF", icon: Presentation, path: "/tools/powerpoint-to-pdf" },
        { name: "EXCEL to PDF", icon: FileSpreadsheet, path: "/tools/excel-to-pdf" },
        { name: "HTML to PDF", icon: GlobeIcon, path: "/tools/html-to-pdf" },
      ]
    },
    {
      title: "CONVERT FROM PDF",
      color: "bg-blue-500",
      accent: "text-blue-500 bg-blue-500/10",
      items: [
        { name: "PDF to JPG", icon: ImageIcon, path: "/tools/pdf-to-jpg" },
        { name: "PDF to WORD", icon: FileType2, path: "/tools/pdf-to-word" },
        { name: "PDF to POWERPOINT", icon: Presentation, path: "/tools/pdf-to-powerpoint" },
        { name: "PDF to EXCEL", icon: FileSpreadsheet, path: "/tools/pdf-to-excel" },
        { name: "PDF to PDF/A", icon: FileText, path: "/tools/pdf-to-pdfa" },
      ]
    },
    {
      title: "EDIT PDF",
      color: "bg-purple-500",
      accent: "text-purple-500 bg-purple-500/10",
      items: [
        { name: "Compress PDF", icon: Shrink, path: "/tools/compress-pdf" },
        { name: "Repair PDF", icon: Wrench, path: "/tools/repair-pdf" },
        { name: "OCR PDF", icon: FileSearch, path: "/tools/ocr-pdf" },
        { name: "Rotate PDF", icon: RotateCw, path: "/tools/rotate-pdf" },
        { name: "Add page numbers", icon: Hash, path: "/tools/add-page-numbers" },
        { name: "Add watermark", icon: Droplet, path: "/tools/add-watermark" },
        { name: "Crop PDF", icon: Crop, path: "/tools/crop-pdf" },
        { name: "Edit PDF", icon: PenTool, path: "/tools/edit-pdf" },
        { name: "PDF Forms", icon: FormInput, path: "/tools/pdf-forms" },
      ]
    },
    {
      title: "PDF SECURITY",
      color: "bg-emerald-500",
      accent: "text-emerald-500 bg-emerald-500/10",
      items: [
        { name: "Protect PDF", icon: Lock, path: "/tools/protect-pdf" },
        { name: "Unlock PDF", icon: Unlock, path: "/tools/unlock-pdf" },
        { name: "Sign PDF", icon: Signature, path: "/tools/sign-pdf" },
        { name: "Redact PDF", icon: Eraser, path: "/tools/redact-pdf" },
        { name: "Compare PDF", icon: GitCompare, path: "/tools/compare-pdf" },
        { name: "AI Summarizer", icon: Brain, path: "/tools/ai-summarizer" },
        { name: "Translate PDF", icon: Languages, path: "/tools/translate-pdf" },
        { name: "PDF to Markdown", icon: FileCode2, path: "/tools/pdf-to-markdown" },
      ]
    }
  ];

  return (
    <NavigationMenu className="static">
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger className="text-sm font-medium text-muted-foreground hover:text-foreground bg-transparent uppercase tracking-wider h-auto py-2">
            {t("allTools")}
          </NavigationMenuTrigger>
          <NavigationMenuContent>
            <div className="w-[98vw] max-w-[1360px] p-8 bg-background/95 backdrop-blur-xl border border-primary/5 rounded-[2.5rem] shadow-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8">
                {columns.map((col) => (
                  <div key={col.title} className="space-y-4">
                    
                    {/* Column Header */}
                    <div className="flex items-center gap-2 pb-2.5 border-b border-border/40 text-left">
                      <div className={`w-2 h-2 rounded-full ${col.color}`} />
                      <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                        {getCategoryTitle(col.title)}
                      </h4>
                    </div>

                    {/* Tool Items List */}
                    <ul className="space-y-1 text-left">
                      {col.items.map((item) => (
                        <li key={item.name}>
                          <NavigationMenuLink asChild>
                            <Link
                              to={item.path}
                              className="group flex items-center justify-between p-1.5 rounded-xl hover:bg-primary/5 transition-all duration-200 hover:translate-x-1"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`p-1.5 rounded-lg ${col.accent} group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-300 shrink-0`}>
                                  <item.icon className="w-3.5 h-3.5" />
                                </div>
                                <span className="text-xs font-semibold text-foreground/80 group-hover:text-primary transition-colors whitespace-nowrap">
                                  {getToolName(item.path, item.name)}
                                </span>
                              </div>
                              <ChevronRight className="w-3.5 h-3.5 text-primary opacity-0 group-hover:opacity-100 transition-all duration-200 shrink-0" />
                            </Link>
                          </NavigationMenuLink>
                        </li>
                      ))}
                    </ul>

                  </div>
                ))}
              </div>
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
