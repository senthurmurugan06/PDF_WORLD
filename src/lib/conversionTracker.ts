/**
 * PDFWorld Conversion Tracker
 * 
 * Tracks conversions by creating ConversionJobs in the backend.
 * Only tracks when user is authenticated.
 */

import { apiClient, ApiError } from './apiClient'
import { useAuthStore } from '@/stores/authStore'

interface ConversionTracker {
  /** Create a new conversion job before starting */
  startConversion: (params: {
    filename: string
    format: string
    fileSize: number
    targetFormat?: string
  }) => Promise<string | null>  // Returns conversion_id or null if not tracking
  
  /** Update conversion job with results after completion */
  completeConversion: (conversionId: string, params: {
    success: boolean
    qualityScore?: number
    pageCount?: number
    blankPages?: number[]
    engine?: string
    conversionTimeMs?: number
    errorMessage?: string
    warnings?: string[]
  }) => Promise<void>
  
  /** Check if tracking is enabled (user authenticated) */
  isTrackingEnabled: () => boolean
}

/**
 * Get file extension from filename
 */
function getFormatFromFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || ''
  return ext
}

/**
 * Detect format from MIME type
 */
function getFormatFromMimeType(mimeType: string): string {
  const mimeMap: Record<string, string> = {
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'text/html': 'html',
  }
  return mimeMap[mimeType] || 'unknown'
}

/**
 * Create the conversion tracker
 */
function createConversionTracker(): ConversionTracker {
  return {
    async startConversion({ filename, format, fileSize, targetFormat = 'pdf' }) {
      try {
        // Check if user is authenticated
        const { status } = useAuthStore.getState()
        if (status !== 'AUTHENTICATED') {
          return null  // Not tracking unauthenticated conversions
        }
        
        // Create conversion job via API
        const result = await apiClient.post('/api/conversions/create/', {
          original_filename: filename,
          original_format: format,
          target_format: targetFormat,
          file_size: fileSize,
        })
        
        return result.conversion_id
      } catch (error: any) {
        // Don't fail conversion if tracking fails
        console.warn('Failed to create conversion job:', error.message)
        return null
      }
    },
    
    async completeConversion(conversionId, params) {
      if (!conversionId) return
      
      try {
        // Update conversion job via API
        await apiClient.patch(`/api/conversions/${conversionId}/`, {
          status: params.success ? 'completed' : 'failed',
          quality_score: params.qualityScore,
          page_count: params.pageCount,
          blank_pages: params.blankPages || [],
          engine: params.engine || 'client',
          conversion_time_ms: params.conversionTimeMs,
          error_message: params.errorMessage || '',
          warnings: params.warnings || [],
        })
      } catch (error: any) {
        // Don't fail conversion if tracking fails
        console.warn('Failed to update conversion job:', error.message)
      }
    },
    
    isTrackingEnabled() {
      const { status } = useAuthStore.getState()
      return status === 'AUTHENTICATED'
    },
  }
}

/**
 * Singleton conversion tracker instance
 */
export const conversionTracker = createConversionTracker()

/**
 * Helper to get format from File object
 */
export function getFileFormat(file: File): string {
  // Try filename extension first
  const ext = getFormatFromFilename(file.name)
  if (ext && ext !== 'unknown') return ext
  
  // Fall back to MIME type
  return getFormatFromMimeType(file.type)
}

export default conversionTracker
