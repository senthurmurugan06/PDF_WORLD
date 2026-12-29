import { Suspense, lazy } from "react"
import { BrowserRouter, Routes, Route } from "react-router-dom"
import { ThemeProvider } from "@/components/ThemeProvider"
import { LanguageProvider } from "@/components/LanguageProvider"
import { Toaster } from "@/components/ui/toaster"
import { ProtectedRoute, PublicRoute } from "@/components/ProtectedRoute"

import MainLayout from "@/layouts/MainLayout"

// Route-level code splitting: every page (and, via ToolTemplate, every
// tool workspace) loads on demand instead of in one multi-MB initial
// bundle. Home stays lazy too — it is not needed to render the shell.
const Home = lazy(() => import("@/pages/Home"))
const Tools = lazy(() => import("@/pages/Tools"))
const ToolTemplate = lazy(() => import("@/pages/ToolTemplate"))
const Auth = lazy(() => import("@/pages/Auth"))
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"))
const ResetPassword = lazy(() => import("@/pages/ResetPassword"))
const Dashboard = lazy(() => import("@/pages/Dashboard"))
const Conversions = lazy(() => import("@/pages/Conversions"))
const Privacy = lazy(() => import("@/pages/Privacy"))
const Terms = lazy(() => import("@/pages/Terms"))
const Cookies = lazy(() => import("@/pages/Cookies"))
const About = lazy(() => import("@/pages/About"))
const Blog = lazy(() => import("@/pages/Blog"))
const Contact = lazy(() => import("@/pages/Contact"))
const NotFound = lazy(() => import("@/pages/NotFound"))

function PageFallback() {
  return (
    <div className="container mx-auto py-24 text-center text-sm text-muted-foreground" role="status">
      Loading…
    </div>
  )
}

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="pdfworld-theme">
      <LanguageProvider defaultLanguage="en" storageKey="pdfworld-language">
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route element={<MainLayout />}>
                {/* Public routes */}
                <Route path="/" element={<Home />} />
                <Route path="/tools" element={<Tools />} />
                <Route path="/tools/:toolId" element={<ToolTemplate />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/cookies" element={<Cookies />} />
                <Route path="/about" element={<About />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/contact" element={<Contact />} />

                {/* Auth routes (redirect to dashboard if already logged in) */}
                <Route path="/auth" element={
                  <PublicRoute redirectTo="/dashboard">
                    <Auth />
                  </PublicRoute>
                } />
                <Route path="/forgot-password" element={
                  <PublicRoute redirectTo="/dashboard">
                    <ForgotPassword />
                  </PublicRoute>
                } />
                <Route path="/auth/reset-password" element={<ResetPassword />} />

                {/* Protected routes (require authentication) */}
                <Route path="/dashboard" element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                } />
                <Route path="/conversions" element={
                  <ProtectedRoute>
                    <Conversions />
                  </ProtectedRoute>
                } />

                {/* 404 */}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </LanguageProvider>
    </ThemeProvider>
  )
}

export default App
