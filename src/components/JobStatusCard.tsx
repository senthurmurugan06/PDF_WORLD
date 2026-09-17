/**
 * PDFWorld Job Status Card
 * 
 * Displays active/queued jobs with real-time progress.
 */

import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Clock, CheckCircle, XCircle, Loader2, AlertTriangle, X,
  FileText, ArrowRight
} from 'lucide-react'
import { apiClient } from '@/lib/apiClient'
import type { Job, JobStatus } from '@/types/jobs'
import { JOB_TYPE_LABELS, JOB_STATUS_COLORS } from '@/types/jobs'

interface JobStatusCardProps {
  onRefresh?: () => void
}

const STATUS_ICONS: Record<JobStatus, React.ReactNode> = {
  QUEUED: <Clock className="w-4 h-4 text-gray-500" />,
  PROCESSING: <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />,
  VALIDATING: <Loader2 className="w-4 h-4 text-purple-500 animate-spin" />,
  COMPLETED: <CheckCircle className="w-4 h-4 text-green-500" />,
  FAILED: <XCircle className="w-4 h-4 text-red-500" />,
  CANCELLED: <X className="w-4 h-4 text-amber-500" />,
  EXPIRED: <Clock className="w-4 h-4 text-gray-400" />,
}

const STAGE_LABELS: Record<string, string> = {
  QUEUED: 'Waiting in queue',
  INPUT_VALIDATION: 'Validating input...',
  DOCUMENT_ANALYSIS: 'Analyzing document...',
  ENGINE_SELECTION: 'Selecting engine...',
  CONVERSION: 'Converting...',
  QUALITY_VALIDATION: 'Checking quality...',
  OUTPUT_VALIDATION: 'Validating output...',
  STORING_OUTPUT: 'Saving output...',
  COMPLETED: 'Done',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return ''
  if (seconds < 60) return `${Math.round(seconds)}s`
  const mins = Math.floor(seconds / 60)
  const secs = Math.round(seconds % 60)
  return `${mins}m ${secs}s`
}

function formatDate(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  return date.toLocaleDateString()
}

export function JobStatusCard({ onRefresh }: JobStatusCardProps) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadJobs = useCallback(async () => {
    try {
      // Fetch active + queued jobs
      const [active, queued, processing] = await Promise.all([
        apiClient.getJobs({ status: 'QUEUED', limit: 5 }).catch(() => ({ results: [] })),
        apiClient.getJobs({ status: 'PROCESSING', limit: 5 }).catch(() => ({ results: [] })),
        apiClient.getJobs({ status: 'VALIDATING', limit: 5 }).catch(() => ({ results: [] })),
      ])

      const allJobs = [
        ...active.results,
        ...queued.results,
        ...processing.results,
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

      setJobs(allJobs)
      setError(null)
    } catch (err: any) {
      console.error('Failed to load jobs:', err)
      setError(err.message || 'Failed to load jobs')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobs()

    // Poll every 10 seconds for active jobs
    const interval = setInterval(() => {
      if (jobs.some(j => j.status === 'PROCESSING' || j.status === 'VALIDATING' || j.status === 'QUEUED')) {
        loadJobs()
      }
    }, 10000)

    return () => clearInterval(interval)
  }, [loadJobs, jobs.length > 0])

  const handleCancel = async (jobId: string) => {
    try {
      await apiClient.cancelJob(jobId)
      await loadJobs()
      onRefresh?.()
    } catch (err: any) {
      console.error('Failed to cancel job:', err)
    }
  }

  if (isLoading) {
    return (
      <div className="bg-card border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Loading jobs...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-card border rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="w-4 h-4" />
          <span className="text-sm">{error}</span>
        </div>
      </div>
    )
  }

  if (jobs.length === 0) {
    return null
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-2xl shadow-sm overflow-hidden"
    >
      <div className="p-4 border-b bg-muted/20">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Loader2 className="w-4 h-4 text-blue-500" />
            Active Jobs ({jobs.length})
          </h3>
          <Button variant="ghost" size="sm" onClick={loadJobs} className="h-7 text-xs">
            Refresh
          </Button>
        </div>
      </div>

      <div className="divide-y">
        <AnimatePresence>
          {jobs.map((job) => (
            <motion.div
              key={job.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5">
                    {STATUS_ICONS[job.status]}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium text-sm truncate">
                        {job.original_filename}
                      </p>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${JOB_STATUS_COLORS[job.status]}`}>
                        {job.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      {JOB_TYPE_LABELS[job.job_type] || job.job_type}
                      {job.target_format && ` → ${job.target_format.toUpperCase()}`}
                      {' · '}
                      {STAGE_LABELS[job.current_stage] || job.current_stage}
                    </p>

                    {/* Progress bar for processing jobs */}
                    {(job.status === 'PROCESSING' || job.status === 'VALIDATING') && (
                      <div className="w-full bg-secondary rounded-full h-1.5 mb-1">
                        <motion.div
                          className="bg-blue-500 h-1.5 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${job.progress}%` }}
                          transition={{ duration: 0.5 }}
                        />
                      </div>
                    )}

                    {job.error_message && (
                      <p className="text-xs text-red-500 mt-1 truncate">
                        {job.error_message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {job.status !== 'COMPLETED' && job.status !== 'FAILED' && job.status !== 'CANCELLED' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-destructive hover:text-destructive"
                      onClick={() => handleCancel(job.id)}
                    >
                      Cancel
                    </Button>
                  )}
                  {job.status === 'COMPLETED' && job.output_filename && (
                    <Button variant="ghost" size="sm" className="h-7 text-xs">
                      <ArrowRight className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
