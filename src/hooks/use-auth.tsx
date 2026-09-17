import { useState, useEffect, useCallback } from 'react';
import { 
  supabase, 
  signIn, 
  signUp, 
  signOut as supabaseSignOut,
  getSession,
  resetPassword as supabaseResetPassword,
  onAuthStateChange,
  AuthSession,
  SupabaseUser
} from '@/lib/supabase';

interface AuthState {
  isLoggedIn: boolean;
  isLoading: boolean;
  user: SupabaseUser | null;
  session: AuthSession | null;
  accessToken: string | null;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    isLoggedIn: false,
    isLoading: true,
    user: null,
    session: null,
    accessToken: null,
  });

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      try {
        const session = await getSession();
        if (session) {
          setState({
            isLoggedIn: true,
            isLoading: false,
            user: session.user as SupabaseUser,
            session: session as unknown as AuthSession,
            accessToken: session.access_token,
          });
        } else {
          setState(prev => ({ ...prev, isLoading: false }));
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        setState(prev => ({ ...prev, isLoading: false }));
      }
    };

    initAuth();

    // Listen for auth changes
    const { data: { subscription } } = onAuthStateChange((event, session) => {
      if (session) {
        setState({
          isLoggedIn: true,
          isLoading: false,
          user: session.user as SupabaseUser,
          session: session as unknown as AuthSession,
          accessToken: session.access_token,
        });
      } else {
        setState({
          isLoggedIn: false,
          isLoading: false,
          user: null,
          session: null,
          accessToken: null,
        });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = useCallback(async (email: string, password: string, name?: string) => {
    try {
      const data = await signIn(email, password);
      return data;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    try {
      const data = await signUp(email, password, name ? { full_name: name } : undefined);
      return data;
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await supabaseSignOut();
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      await supabaseResetPassword(email);
    } catch (error) {
      console.error('Password reset error:', error);
      throw error;
    }
  }, []);

  const getAccessToken = useCallback(() => {
    return state.accessToken;
  }, [state.accessToken]);

  const userName = state.user?.user_metadata?.full_name || state.user?.email || '';
  const userInitials = userName
    ? userName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
    : '';

  return {
    isLoggedIn: state.isLoggedIn,
    isLoading: state.isLoading,
    user: state.user,
    session: state.session,
    accessToken: state.accessToken,
    userName,
    userInitials,
    login,
    register,
    logout,
    resetPassword,
    getAccessToken,
  };
}
