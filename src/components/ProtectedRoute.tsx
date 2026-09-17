/**
 * PDFWorld Protected Route Component
 * 
 * Wraps routes that require authentication.
 * Redirects to /auth if user is not authenticated.
 */

import { ReactNode, useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore, AuthStatus } from '@/stores/authStore'

interface ProtectedRouteProps {
  children: ReactNode
  redirectTo?: string
}

/**
 * Loading spinner component
 */
function AuthLoadingSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground">Loading...</p>
      </div>
    </div>
  )
}

/**
 * Protected Route Component
 * 
 * Usage:
 * <ProtectedRoute>
 *   <Dashboard />
 * </ProtectedRoute>
 * 
 * Or with custom redirect:
 * <ProtectedRoute redirectTo="/login">
 *   <Dashboard />
 * </ProtectedRoute>
 */
export function ProtectedRoute({ 
  children, 
  redirectTo = '/auth' 
}: ProtectedRouteProps) {
  const { status, initialize } = useAuthStore()
  const location = useLocation()
  
  // Initialize auth on first render
  useEffect(() => {
    if (status === 'INITIALIZING') {
      initialize()
    }
  }, [status, initialize])
  
  // Show loading while initializing
  if (status === 'INITIALIZING') {
    return <AuthLoadingSpinner />
  }
  
  // Redirect to auth if not authenticated
  if (status === 'UNAUTHENTICATED') {
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }
  
  // Render children if authenticated
  return <>{children}</>
}

/**
 * Public Route Component (redirects to dashboard if already authenticated)
 */
export function PublicRoute({ 
  children, 
  redirectTo = '/dashboard' 
}: ProtectedRouteProps) {
  const { status, initialize } = useAuthStore()
  
  // Initialize auth on first render
  useEffect(() => {
    if (status === 'INITIALIZING') {
      initialize()
    }
  }, [status, initialize])
  
  // Show loading while initializing
  if (status === 'INITIALIZING') {
    return <AuthLoadingSpinner />
  }
  
  // Redirect to dashboard if already authenticated
  if (status === 'AUTHENTICATED') {
    return <Navigate to={redirectTo} replace />
  }
  
  // Render children if not authenticated
  return <>{children}</>
}

export default ProtectedRoute
