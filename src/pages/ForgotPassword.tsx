/**
 * PDFWorld Forgot Password Page
 * 
 * Allows users to request a password reset email.
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/stores/authStore'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const { resetPassword, isLoading } = useAuthStore()
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    
    if (!email.trim()) {
      setError('Please enter your email address')
      return
    }
    
    try {
      await resetPassword(email.trim())
      setIsSubmitted(true)
    } catch (err: any) {
      // Don't reveal whether email exists for security
      // Show success message anyway
      setIsSubmitted(true)
    }
  }
  
  // Show success message after submission
  if (isSubmitted) {
    return (
      <div className="container relative flex pt-20 flex-col items-center justify-center min-h-[80vh] px-4">
        <div className="absolute inset-0 -z-10 h-full w-full bg-background bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[400px]"
        >
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tight mb-2">Check your email</h1>
            <p className="text-muted-foreground">
              If an account exists with <span className="font-medium text-foreground">{email}</span>, 
              we've sent a password reset link.
            </p>
          </div>
          
          <div className="bg-card border rounded-2xl shadow-sm p-6 sm:p-8">
            <div className="text-center space-y-4">
              <p className="text-sm text-muted-foreground">
                Didn't receive the email? Check your spam folder or try again.
              </p>
              
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setIsSubmitted(false)
                  setEmail('')
                }}
              >
                Try again
              </Button>
              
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
  
  return (
    <div className="container relative flex pt-20 flex-col items-center justify-center min-h-[80vh] px-4">
      <div className="absolute inset-0 -z-10 h-full w-full bg-background bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[400px]"
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">Forgot password?</h1>
          <p className="text-muted-foreground">
            Enter your email address and we'll send you a link to reset your password.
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
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
            
            <Button 
              className="w-full mt-6" 
              size="lg" 
              type="submit" 
              disabled={isLoading}
            >
              {isLoading ? "Sending..." : "Send reset link"}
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
        
        <p className="text-center text-sm text-muted-foreground mt-8">
          Don't have an account?{' '}
          <Link to="/auth?tab=register" className="underline hover:text-foreground">
            Sign up
          </Link>
        </p>
      </motion.div>
    </div>
  )
}
