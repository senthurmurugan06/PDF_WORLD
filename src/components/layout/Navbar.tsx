import { useState } from "react"
import { Link } from "react-router-dom"
import { Moon, Sun, Monitor, Menu, Globe } from "lucide-react"

import { useTheme } from "@/components/ThemeProvider"
import { useLanguage } from "@/components/LanguageProvider"
import { useAuth } from "@/hooks/use-auth"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MegaMenu } from "./MegaMenu"
import { NavbarSearch } from "./NavbarSearch"

export default function Navbar() {
  const { setTheme } = useTheme()
  const { language, setLanguage, t } = useLanguage()
  const { isLoggedIn, userName, userInitials } = useAuth()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-[1440px] relative">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-6 lg:gap-10">
            <Link to="/" className="flex items-center space-x-2">
              <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h2"/><path d="M8 17h2"/><path d="M14 13h2"/></svg>
              </div>
              <span className="inline-block font-bold text-xl tracking-tight">PDFWorld</span>
            </Link>
            <nav className="hidden md:flex items-center gap-6">
              <Link to="/" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">{t("home")}</Link>
              <MegaMenu />
            </nav>
          </div>
          <div className="flex items-center justify-end space-x-4 flex-1 md:flex-initial">
            <div className="hidden lg:block">
              <NavbarSearch />
            </div>
            <nav className="flex items-center space-x-2">
              {/* Language Switcher */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground">
                    <Globe className="h-[1.2rem] w-[1.2rem]" />
                    <span className="sr-only">Toggle language</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setLanguage("en")}>
                    <span className={language === "en" ? "font-bold text-primary" : ""}>English (EN)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLanguage("es")}>
                    <span className={language === "es" ? "font-bold text-primary" : ""}>Español (ES)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLanguage("fr")}>
                    <span className={language === "fr" ? "font-bold text-primary" : ""}>Français (FR)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLanguage("de")}>
                    <span className={language === "de" ? "font-bold text-primary" : ""}>Deutsch (DE)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLanguage("hi")}>
                    <span className={language === "hi" ? "font-bold text-primary" : ""}>हिन्दी (HI)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setLanguage("ta")}>
                    <span className={language === "ta" ? "font-bold text-primary" : ""}>தமிழ் (TA)</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Theme Toggle */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground">
                    <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                    <span className="sr-only">Toggle theme</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setTheme("light")}>
                    <Sun className="mr-2 h-4 w-4" />
                    <span>Light</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme("dark")}>
                    <Moon className="mr-2 h-4 w-4" />
                    <span>Dark</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme("system")}>
                    <Monitor className="mr-2 h-4 w-4" />
                    <span>System</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {isLoggedIn ? (
                <div className="hidden md:flex items-center gap-2">
                  <Button variant="ghost" asChild className="font-semibold text-sm">
                    <Link to="/dashboard">{userName.split(' ')[0]}</Link>
                  </Button>
                  <Link to="/dashboard">
                    <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm cursor-pointer hover:bg-primary/20 transition-colors uppercase">
                      {userInitials}
                    </div>
                  </Link>
                </div>
              ) : (
                <div className="hidden md:flex gap-2">
                  <Button variant="ghost" asChild>
                    <Link to="/auth">{t("login")}</Link>
                  </Button>
                  <Button asChild>
                    <Link to="/auth?tab=register">{t("signup")}</Link>
                  </Button>
                </div>
              )}
              <Button 
                variant="ghost" 
                size="icon" 
                className="md:hidden"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle menu</span>
              </Button>
            </nav>
          </div>
        </div>

        {/* Collapsible Mobile Menu Panel */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t py-4 px-2 space-y-4 animate-in fade-in slide-in-from-top-5 duration-200">
            {/* Search Bar inside Mobile Menu */}
            <div className="px-2 pb-1">
              <NavbarSearch />
            </div>
            
            <div className="flex flex-col space-y-1">
              <Link
                to="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-semibold rounded-lg hover:bg-muted"
              >
                {t("home")}
              </Link>
              <Link
                to="/tools"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-semibold rounded-lg hover:bg-muted"
              >
                {t("allTools")}
              </Link>
            </div>
            
            <div className="border-t pt-3 flex flex-col gap-2 px-2">
              {isLoggedIn ? (
                <Link
                  to="/dashboard"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block text-sm font-medium py-2 hover:text-primary"
                >
                  {userName}
                </Link>
              ) : (
                <>
                  <Button variant="outline" asChild className="w-full justify-center" onClick={() => setIsMobileMenuOpen(false)}>
                    <Link to="/auth">{t("login")}</Link>
                  </Button>
                  <Button asChild className="w-full justify-center" onClick={() => setIsMobileMenuOpen(false)}>
                    <Link to="/auth?tab=register">{t("signup")}</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
