/**
 * PDFWorld Auth Store
 * 
 * Zustand store for authentication state management.
 * Uses Supabase Auth for all authentication operations.
 */

import { create } from 'zustand'
import { 
  supabase, 
  signIn, 
  signUp, 
  signOut as supabaseSignOut,
  getSession,
  getUser,
  resetPassword as supabaseResetPassword,
  onAuthStateChange,
  SupabaseUser,
  AuthSession
} from '@/lib/supabase'

export type AuthStatus = 'INITIALIZING' | 'AUTHENTICATED' | 'UNAUTHENTICATED'

interface AuthState {
  // State
  user: SupabaseUser | null
  session: AuthSession | null
  accessToken: string | null
  status: AuthStatus
  isLoading: boolean
  error: string | null
  
  // Actions
  initialize: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, metadata?: { full_name?: string }) => Promise<void>
  logout: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  clearError: () => void
  getAccessToken: () => string | null
}

export const useAuthStore = create<AuthState>((set, get) => ({
  // Initial state
  user: null,
  session: null,
  accessToken: null,
  status: 'INITIALIZING',
  isLoading: false,
  error: null,
  
  /**
   * Initialize auth state from Supabase session
   */
  initialize: async () => {
    try {
      set({ status: 'INITIALIZING' })
      
      const session = await getSession()
      
      if (session) {
        set({
          user: session.user as SupabaseUser,
          session: session as unknown as AuthSession,
          accessToken: session.access_token,
          status: 'AUTHENTICATED',
        })
      } else {
        set({
          user: null,
          session: null,
          accessToken: null,
          status: 'UNAUTHENTICATED',
        })
      }
      
      // Listen for auth changes
      onAuthStateChange((event, session) => {
        if (session) {
          set({
            user: session.user as SupabaseUser,
            session: session as unknown as AuthSession,
            accessToken: session.access_token,
            status: 'AUTHENTICATED',
          })
        } else {
          set({
            user: null,
            session: null,
            accessToken: null,
            status: 'UNAUTHENTICATED',
          })
        }
      })
    } catch (error) {
      console.error('Auth initialization error:', error)
      set({
        user: null,
        session: null,
        accessToken: null,
        status: 'UNAUTHENTICATED',
      })
    }
  },
  
  /**
   * Login with email and password
   */
  login: async (email: string, password: string) => {
    try {
      set({ isLoading: true, error: null })
      
      const data = await signIn(email, password)
      
      set({
        user: data.user as SupabaseUser,
        session: data.session as unknown as AuthSession,
        accessToken: data.session?.access_token || null,
        status: 'AUTHENTICATED',
        isLoading: false,
      })
    } catch (error: any) {
      const errorMessage = getReadableErrorMessage(error)
      set({ 
        error: errorMessage,
        isLoading: false,
      })
      throw error
    }
  },
  
  /**
   * Register with email and password
   */
  register: async (email: string, password: string, metadata?: { full_name?: string }) => {
    try {
      set({ isLoading: true, error: null })
      
      const data = await signUp(email, password, metadata)
      
      // Note: Supabase may require email verification
      // The user might not be immediately authenticated
      if (data.session) {
        set({
          user: data.user as SupabaseUser,
          session: data.session as unknown as AuthSession,
          accessToken: data.session.access_token,
          status: 'AUTHENTICATED',
          isLoading: false,
        })
      } else {
        // Email verification required
        set({
          isLoading: false,
          status: 'UNAUTHENTICATED',
        })
      }
    } catch (error: any) {
      const errorMessage = getReadableErrorMessage(error)
      set({ 
        error: errorMessage,
        isLoading: false,
      })
      throw error
    }
  },
  
  /**
   * Logout
   */
  logout: async () => {
    try {
      set({ isLoading: true, error: null })
      
      await supabaseSignOut()
      
      set({
        user: null,
        session: null,
        accessToken: null,
        status: 'UNAUTHENTICATED',
        isLoading: false,
      })
    } catch (error: any) {
      console.error('Logout error:', error)
      // Clear state even if logout fails
      set({
        user: null,
        session: null,
        accessToken: null,
        status: 'UNAUTHENTICATED',
        isLoading: false,
      })
    }
  },
  
  /**
   * Reset password
   */
  resetPassword: async (email: string) => {
    try {
      set({ isLoading: true, error: null })
      
      await supabaseResetPassword(email)
      
      set({ isLoading: false })
    } catch (error: any) {
      const errorMessage = getReadableErrorMessage(error)
      set({ 
        error: errorMessage,
        isLoading: false,
      })
      throw error
    }
  },
  
  /**
   * Clear error state
   */
  clearError: () => {
    set({ error: null })
  },
  
  /**
   * Get current access token
   */
  getAccessToken: () => {
    return get().accessToken
  },
}))

/**
 * Convert Supabase errors to readable messages
 */
function getReadableErrorMessage(error: any): string {
  const message = error?.message || error?.error_description || ''
  
  // Map common Supabase errors to user-friendly messages
  if (message.includes('Invalid login credentials')) {
    return 'Invalid email or password. Please try again.'
  }
  
  if (message.includes('Email not confirmed')) {
    return 'Please verify your email address before logging in.'
  }
  
  if (message.includes('User already registered')) {
    return 'An account with this email already exists.'
  }
  
  if (message.includes('Password should be at least')) {
    return 'Password must be at least 6 characters.'
  }
  
  if (message.includes('Unable to validate email address')) {
    return 'Please enter a valid email address.'
  }
  
  if (message.includes('Rate limit exceeded')) {
    return 'Too many attempts. Please try again later.'
  }
  
  if (message.includes('Network request failed')) {
    return 'Network error. Please check your connection.'
  }
  
  // Return original message if no mapping found
  return message || 'An unexpected error occurred. Please try again.'
}

export default useAuthStore
