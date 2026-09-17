/**
 * PDFWorld Conversion Details Component
 * 
 * Modal showing detailed information about a conversion job.
 */

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { 
  X, FileText, Clock, CheckCircle, XCircle, AlertCircle, 
  Loader2, Download, Trash2, Calendar, Gauge, Cpu, Eye
} from "lucide-react"
import { apiClient } from "@/lib/apiClient"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface ConversionDetailsProps {
  conversionId: string
  onClose: () => void
}

interface ConversionDetail {
  id: string
  conversion_id: string
  original_filename: string
  original_format: string
  target_format: string
  file_size: number
  status: string
  quality_score: number | null
  page_count: number | null
  blank_pages: number[]
  conversion_time_ms: number | null
  processing_time_seconds: number | null
  engine: string
  error_message: string
  warnings: string[]
  started_at: string | null
  completed_at: string | null
  created_at: string
}

export default function ConversionDetails({ conversionId, onClose }: ConversionDetailsProps) {
  const [conversion, setConversion] = useState<ConversionDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    loadConversionDetails()
  }, [conversionId])

  const loadConversionDetails = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const data = await apiClient.getConversion(conversionId)
      setConversion(data)
    } catch (err: any) {
      console.error('Failed to load conversion details:', err)
      setError(err.message || 'Failed to load conversion details')
    } finally {
      setIsLoading(false)
    }
  }

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  const formatDate = (dateString: string | null): string => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  const formatDuration = (ms: number | null): string => {
    if (!ms) return 'N/A'
    if (ms < 1000) return `${ms}ms`
    const seconds = ms / 1000
    if (seconds < 60) return `${seconds.toFixed(1)}s`
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}m ${remainingSeconds.toFixed(0)}s`
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />
      case 'processing':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
      case 'queued':
        return <Clock className="w-5 h-5 text-yellow-500" />
      default:
        return <AlertCircle className="w-5 h-5 text-muted-foreground" />
    }
  }

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'completed':
        return 'text-green-500 bg-green-50'
      case 'failed':
        return 'text-red-500 bg-red-50'
      case 'processing':
        return 'text-blue-500 bg-blue-50'
      case 'queued':
        return 'text-yellow-500 bg-yellow-50'
      default:
        return 'text-muted-foreground bg-muted'
    }
  }

  const getEngineLabel = (engine: string): string => {
    const labels: Record<string, string> = {
      'libreoffice': 'LibreOffice',
      'client': 'Client-side',
      'client-fallback': 'Client Fallback',
      'browser': 'Browser Engine',
    }
    return labels[engine] || engine
  }

  const handleDownload = async () => {
    if (!conversion || conversion.status !== 'completed') return
    try {
      const filesData = await apiClient.getFiles({ file_role: 'output' })
      const outputFile = filesData.results?.find((f: any) =>
        f.original_filename?.includes(conversion.original_filename.replace(/\.[^.]+$/, ''))
      )
      if (outputFile) {
        const { download_url } = await apiClient.getFileDownloadUrl(outputFile.id)
        window.open(download_url, '_blank')
      } else {
        toast({
          title: "Download unavailable",
          description: "Output file not found.",
          variant: "destructive",
        })
      }
    } catch (err: any) {
      toast({
        title: "Download failed",
        description: err.message || "Failed to get download URL",
        variant: "destructive",
      })
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Conversion Details
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="py-12 text-center">
            <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Loading details...</p>
          </div>
        ) : error ? (
          <div className="py-12 text-center">
            <XCircle className="w-8 h-8 text-red-500 mx-auto mb-4" />
            <p className="text-muted-foreground">{error}</p>
          </div>
        ) : conversion ? (
          <div className="space-y-4">
            {/* File Info */}
            <div className="bg-muted/30 rounded-lg p-4">
              <h3 className="font-medium text-sm text-muted-foreground mb-2">File</h3>
              <p className="font-medium truncate">{conversion.original_filename}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {formatBytes(conversion.file_size)}
              </p>
            </div>

            {/* Status */}
            <div className="flex items-center gap-3">
              {getStatusIcon(conversion.status)}
              <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusColor(conversion.status)}`}>
                {conversion.status}
              </span>
            </div>

            {/* Conversion Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <FileText className="w-4 h-4" />
                  <span className="text-xs">Format</span>
                </div>
                <p className="font-medium">
                  <span className="uppercase">{conversion.original_format}</span>
                  <span className="text-muted-foreground mx-1">→</span>
                  <span className="uppercase">{conversion.target_format}</span>
                </p>
              </div>

              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Cpu className="w-4 h-4" />
                  <span className="text-xs">Engine</span>
                </div>
                <p className="font-medium">{getEngineLabel(conversion.engine)}</p>
              </div>

              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Gauge className="w-4 h-4" />
                  <span className="text-xs">Quality Score</span>
                </div>
                <p className="font-medium">
                  {conversion.quality_score !== null 
                    ? `${(conversion.quality_score * 100).toFixed(1)}%`
                    : 'N/A'}
                </p>
              </div>

              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <FileText className="w-4 h-4" />
                  <span className="text-xs">Pages</span>
                </div>
                <p className="font-medium">
                  {conversion.page_count !== null ? conversion.page_count : 'N/A'}
                  {conversion.blank_pages && conversion.blank_pages.length > 0 && (
                    <span className="text-red-500 text-xs ml-1">
                      ({conversion.blank_pages.length} blank)
                    </span>
                  )}
                </p>
              </div>

              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Clock className="w-4 h-4" />
                  <span className="text-xs">Processing Time</span>
                </div>
                <p className="font-medium">
                  {formatDuration(conversion.conversion_time_ms)}
                </p>
              </div>

              <div className="bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Calendar className="w-4 h-4" />
                  <span className="text-xs">Created</span>
                </div>
                <p className="font-medium text-sm">
                  {formatDate(conversion.created_at)}
                </p>
              </div>
            </div>

            {/* Timestamps */}
            <div className="bg-muted/30 rounded-lg p-4">
              <h3 className="font-medium text-sm text-muted-foreground mb-2">Timestamps</h3>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Started:</span>
                  <span>{formatDate(conversion.started_at)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Completed:</span>
                  <span>{formatDate(conversion.completed_at)}</span>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {conversion.status === 'failed' && conversion.error_message && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <h3 className="font-medium text-sm text-red-600 mb-2">Error</h3>
                <p className="text-sm text-red-700">{conversion.error_message}</p>
              </div>
            )}

            {/* Warnings */}
            {conversion.warnings && conversion.warnings.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h3 className="font-medium text-sm text-yellow-600 mb-2">Warnings</h3>
                <ul className="list-disc list-inside text-sm text-yellow-700">
                  {conversion.warnings.map((warning, idx) => (
                    <li key={idx}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-4">
              {conversion.status === 'completed' && (
                <Button onClick={handleDownload} className="gap-2">
                  <Download className="w-4 h-4" /> Download PDF
                </Button>
              )}
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
