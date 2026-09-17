import { BrowserRouter, Routes, Route } from "react-router-dom"
import { ThemeProvider } from "@/components/ThemeProvider"
import { LanguageProvider } from "@/components/LanguageProvider"
import { Toaster } from "@/components/ui/toaster"
import { ProtectedRoute, PublicRoute } from "@/components/ProtectedRoute"

import MainLayout from "@/layouts/MainLayout"
import Home from "@/pages/Home"
import Tools from "@/pages/Tools"
import ToolTemplate from "@/pages/ToolTemplate"
import Auth from "@/pages/Auth"
import ForgotPassword from "@/pages/ForgotPassword"
import ResetPassword from "@/pages/ResetPassword"
import Dashboard from "@/pages/Dashboard"
import Conversions from "@/pages/Conversions"
import Privacy from "@/pages/Privacy"
import Terms from "@/pages/Terms"
import Cookies from "@/pages/Cookies"
import About from "@/pages/About"
import Blog from "@/pages/Blog"
import Contact from "@/pages/Contact"
import NotFound from "@/pages/NotFound"

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="pdfworld-theme">
      <LanguageProvider defaultLanguage="en" storageKey="pdfworld-language">
        <BrowserRouter>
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
        </BrowserRouter>
        <Toaster />
      </LanguageProvider>
    </ThemeProvider>
  )
}

export default App
