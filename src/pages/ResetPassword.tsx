/**
 * PDFWorld Reset Password Page
 * 
 * Allows users to set a new password after clicking the reset link.
 * This page is accessed via the link sent to their email.
 */

import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isValidating, setIsValidating] = useState(true)
  const [isValidToken, setIsValidToken] = useState(false)
  
  // Check if we have a valid recovery token
  useEffect(() => {
    const checkToken = async () => {
      // Supabase adds #access_token=...&type=recovery to the URL
      // We need to check if this is a valid recovery session
      const hash = window.location.hash
      
      if (hash && hash.includes('access_token')) {
        // The token is in the URL hash, Supabase will handle it
        setIsValidToken(true)
      } else {
        // No token, invalid link
        setIsValidToken(false)
      }
      
      setIsValidating(false)
    }
    
    checkToken()
  }, [])
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    
    // Validate passwords
    if (!password) {
      setError('Please enter a new password')
      return
    }
    
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    
    try {
      // Update password using Supabase
      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
      })
      
      if (updateError) {
        throw updateError
      }
      
      setIsSuccess(true)
      
      // Redirect to dashboard after 3 seconds
      setTimeout(() => {
        navigate('/dashboard')
      }, 3000)
    } catch (err: any) {
      const message = err?.message || 'Failed to reset password'
      
      if (message.includes('expired')) {
        setError('This password reset link has expired. Please request a new one.')
      } else if (message.includes('invalid')) {
        setError('This password reset link is invalid. Please request a new one.')
      } else {
        setError(message)
      }
    }
  }
  
  // Show loading while validating token
  if (isValidating) {
    return (
      <div className="container relative flex pt-20 flex-col items-center justify-center min-h-[80vh] px-4">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground">Validating reset link...</p>
        </div>
      </div>
    )
  }
  
  // Show error if invalid token
  if (!isValidToken) {
    return (
      <div className="container relative flex pt-20 flex-col items-center justify-center min-h-[80vh] px-4">
        <div className="absolute inset-0 -z-10 h-full w-full bg-background bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[400px]"
        >
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Invalid link</h1>
            <p className="text-muted-foreground">
              This password reset link is invalid or has expired.
            </p>
          </div>
          
          <div className="bg-card border rounded-2xl shadow-sm p-6 sm:p-8">
            <div className="text-center space-y-4">
              <Link 
                to="/forgot-password" 
                className="block w-full"
              >
                <Button className="w-full" size="lg">
                  Request new reset link
                </Button>
              </Link>
              
              <Link 
                to="/auth" 
                className="block text-sm text-primary hover:underline font-medium"
              >
                Back to sign in
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    )
  }
  
  // Show success message
  if (isSuccess) {
    return (
      <div className="container relative flex pt-20 flex-col items-center justify-center min-h-[80vh] px-4">
        <div className="absolute inset-0 -z-10 h-full w-full bg-background bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[400px]"
        >
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Password reset successful</h1>
            <p className="text-muted-foreground">
              Your password has been reset. Redirecting to dashboard...
            </p>
          </div>
          
          <div className="bg-card border rounded-2xl shadow-sm p-6 sm:p-8">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              
              <Link 
                to="/dashboard" 
                className="block w-full"
              >
                <Button className="w-full" size="lg">
                  Go to dashboard
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    )
  }
  
  // Show password reset form
  return (
    <div className="container relative flex pt-20 flex-col items-center justify-center min-h-[80vh] px-4">
      <div className="absolute inset-0 -z-10 h-full w-full bg-background bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[400px]"
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Set new password</h1>
          <p className="text-muted-foreground">
            Enter your new password below.
          </p>
        </div>
        
        <div className="bg-card border rounded-2xl shadow-sm p-6 sm:p-8">
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md">
                {error}
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="password">New Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            
            <Button className="w-full mt-6" size="lg" type="submit">
              Reset password
            </Button>
          </form>
          
          <div className="mt-6 text-center">
            <Link 
              to="/auth" 
              className="text-sm text-primary hover:underline font-medium"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
