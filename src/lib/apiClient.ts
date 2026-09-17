/**
 * PDFWorld API Client
 * 
 * Centralized frontend API client for Django backend.
 * Attaches Supabase JWT to all requests.
 */

import { supabase, getSession } from './supabase'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// API version prefix — all Django backend endpoints are served under /api/v1/
// The unversioned /api/ path is preserved for backward compatibility.
const API_PREFIX = '/api/v1'

interface RequestOptions extends RequestInit {
  skipAuth?: boolean
}

interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
  }
}

/**
 * Get current access token from Supabase session
 */
async function getAccessToken(): Promise<string | null> {
  try {
    const session = await getSession()
    return session?.access_token || null
  } catch {
    return null
  }
}

/**
 * Make an authenticated API request to Django backend
 */
async function request<T = any>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { skipAuth = false, ...fetchOptions } = options
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  }
  
  // Attach Supabase JWT if not skipping auth
  if (!skipAuth) {
    const token = await getAccessToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  }
  
  // Prepend versioned API prefix for Django backend endpoints
  const versionedEndpoint = endpoint.startsWith('/api/') && !endpoint.startsWith('/api/v1/')
    ? endpoint.replace('/api/', `${API_PREFIX}/`)
    : endpoint
  const url = `${API_BASE_URL}${versionedEndpoint}`
  
  const response = await fetch(url, {
    ...fetchOptions,
    headers,
  })
  
  // Handle 401 Unauthorized
  if (response.status === 401) {
    // Token might be expired, try to refresh
    try {
      await supabase.auth.refreshSession()
      const newToken = await getAccessToken()
      
      if (newToken) {
        // Retry with new token
        const retryResponse = await fetch(url, {
          ...fetchOptions,
          headers: {
            ...headers,
            'Authorization': `Bearer ${newToken}`,
          },
        })
        
        if (!retryResponse.ok) {
          const error = await retryResponse.json().catch(() => ({}))
          throw new ApiError(
            error.error?.code || 'UNAUTHORIZED',
            error.error?.message || 'Authentication required',
            retryResponse.status
          )
        }
        
        return retryResponse.json()
      }
    } catch (refreshError) {
      // Refresh failed, throw unauthorized
    }
    
    throw new ApiError('UNAUTHORIZED', 'Authentication required', 401)
  }
  
  // Handle other errors
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    const retryAfter = response.headers.get('Retry-After')
    throw new ApiError(
      error.error?.code || 'REQUEST_FAILED',
      error.error?.message || `Request failed with status ${response.status}`,
      response.status,
      retryAfter ? parseInt(retryAfter, 10) : undefined
    )
  }
  
  // Handle 204 No Content
  if (response.status === 204) {
    return null as T
  }
  
  return response.json()
}

/**
 * Custom API Error class
 */
export class ApiError extends Error {
  code: string
  status: number
  retryAfter?: number
  
  constructor(code: string, message: string, status: number, retryAfter?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.retryAfter = retryAfter
  }
  
  /**
   * Get user-friendly error message for quota/rate-limit errors.
   * Maps backend error codes to human-readable messages.
   */
  getUserMessage(): string {
    const retryInfo = this.retryAfter ? ` Please try again in ${this.retryAfter} seconds.` : ''
    
    switch (this.code) {
      case 'RATE_LIMIT_EXCEEDED':
        return `Too many requests.${retryInfo}`
      case 'QUOTA_EXCEEDED':
      case 'DAILY_QUOTA_EXCEEDED':
        return 'You have reached today\'s conversion limit.'
      case 'MONTHLY_QUOTA_EXCEEDED':
        return 'You have reached your monthly conversion limit.'
      case 'FILE_SIZE_LIMIT_EXCEEDED':
        return 'File exceeds the maximum size allowed for your plan.'
      case 'STORAGE_QUOTA_EXCEEDED':
        return 'Storage quota exceeded. Please delete some files.'
      case 'CONCURRENT_LIMIT_EXCEEDED':
        return 'Your maximum active conversions are already running. Please wait for one to finish.'
      case 'GLOBAL_CONCURRENCY_EXCEEDED':
        return 'System is at capacity. Please try again shortly.'
      default:
        return this.message || 'Something went wrong. Please try again.'
    }
  }
}

/**
 * API Client with typed methods
 */
export const apiClient = {
  /**
   * GET request
   */
  get<T = any>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'GET' })
  },
  
  /**
   * POST request
   */
  post<T = any>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  },
  
  /**
   * PUT request
   */
  put<T = any>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    })
  },
  
  /**
   * PATCH request
   */
  patch<T = any>(endpoint: string, body?: any, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    })
  },
  
  /**
   * DELETE request
   */
  delete<T = any>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'DELETE' })
  },
  
  /**
   * Health check (no auth required)
   */
  healthCheck(): Promise<{ status: string; service: string }> {
    return request('/api/health/', { skipAuth: true })
  },
  
  /**
   * Get current user profile
   */
  getMe(): Promise<{ id: number; email: string; display_name: string; plan: string }> {
    return request('/api/auth/me/')
  },
  
  /**
   * Get user profile
   */
  getProfile(): Promise<any> {
    return request('/api/users/profile/')
  },
  
  /**
   * Update user profile
   */
  updateProfile(data: { display_name?: string; avatar_url?: string }): Promise<any> {
    return request('/api/users/profile/', {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
  },
  
  /**
   * Get user plan limits
   */
  getPlanLimits(): Promise<any> {
    return request('/api/users/plan-limits/')
  },
  
  /**
   * Get dashboard summary
   */
  getDashboard(): Promise<any> {
    return request('/api/dashboard/')
  },
  
  /**
   * Get conversion history
   */
  getConversions(params?: { 
    page?: number; 
    page_size?: number;
    status?: string; 
    format?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
    engine?: string;
    ordering?: string;
  }): Promise<any> {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.page_size) searchParams.set('page_size', String(params.page_size))
    if (params?.status) searchParams.set('status', params.status)
    if (params?.format) searchParams.set('format', params.format)
    if (params?.search) searchParams.set('search', params.search)
    if (params?.date_from) searchParams.set('date_from', params.date_from)
    if (params?.date_to) searchParams.set('date_to', params.date_to)
    if (params?.engine) searchParams.set('engine', params.engine)
    if (params?.ordering) searchParams.set('ordering', params.ordering)
    
    const query = searchParams.toString()
    return request(`/api/conversions/${query ? `?${query}` : ''}`)
  },
  
  /**
   * Get conversion detail
   */
  getConversion(conversionId: string): Promise<any> {
    return request(`/api/conversions/${conversionId}/`)
  },
  
  /**
   * Delete conversion
   */
  deleteConversion(conversionId: string): Promise<void> {
    return request(`/api/conversions/${conversionId}/delete/`, {
      method: 'DELETE',
    })
  },
  
  /**
   * Bulk delete conversions
   */
  bulkDeleteConversions(ids: string[]): Promise<{ deleted: number; requested: number }> {
    return request('/api/conversions/bulk-delete/', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    })
  },
  
  /**
   * Get conversion stats
   */
  getConversionStats(days?: number): Promise<any> {
    const query = days ? `?days=${days}` : ''
    return request(`/api/conversions/stats/${query}`)
  },
  
  /**
   * Get usage summary
   */
  getUsage(): Promise<any> {
    return request('/api/usage/')
  },
  
  /**
   * Get usage history
   */
  getUsageHistory(days?: number): Promise<any> {
    const query = days ? `?days=${days}` : ''
    return request(`/api/usage/history/${query}`)
  },
  
  /**
   * Get usage limits
   */
  getUsageLimits(): Promise<any> {
    return request('/api/usage/limits/')
  },

  // ---------------------------------------------------------------
  // Files (Phase 36)
  // ---------------------------------------------------------------

  /**
   * List stored files
   */
  getFiles(params?: {
    page?: number;
    page_size?: number;
    file_role?: string;
    status?: string;
  }): Promise<any> {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.set('page', String(params.page))
    if (params?.page_size) searchParams.set('page_size', String(params.page_size))
    if (params?.file_role) searchParams.set('file_role', params.file_role)
    if (params?.status) searchParams.set('status', params.status)

    const query = searchParams.toString()
    return request(`/api/files/${query ? `?${query}` : ''}`)
  },

  /**
   * Get file detail
   */
  getFile(fileId: string): Promise<any> {
    return request(`/api/files/${fileId}/`)
  },

  /**
   * Get signed download URL
   */
  getFileDownloadUrl(fileId: string): Promise<{ download_url: string; expires_in: number; file: any }> {
    return request(`/api/files/${fileId}/download/`)
  },

  /**
   * Delete a stored file
   */
  deleteFile(fileId: string): Promise<void> {
    return request(`/api/files/${fileId}/delete/`, { method: 'DELETE' })
  },

  /**
   * Get storage usage
   */
  getStorageUsage(): Promise<{
    total_bytes: number
    file_count: number
    input_size: number
    output_size: number
    expiring_files: number
  }> {
    return request('/api/files/usage/')
  },

  // ---------------------------------------------------------------
  // Usage & Quotas (Phase 37)
  // ---------------------------------------------------------------

  /**
   * Get comprehensive usage summary with quotas
   */
  getUsageSummary(): Promise<{
    plan: string
    daily: { used: number; limit: number; remaining: number }
    monthly: { used: number; limit: number; remaining: number }
    storage: { used: number; limit: number; remaining: number }
    concurrent: { active: number; limit: number; global_active: number }
    rate_limits: {
      requests_per_minute: number
      conversion_requests_per_minute: number
      upload_requests_per_minute: number
    }
  }> {
    return request('/api/usage/')
  },

  // ---------------------------------------------------------------
  // Jobs (Phase 38)
  // ---------------------------------------------------------------

  /**
   * Create a new background job
   */
  createJob(data: {
    job_type: string
    file_id: string
    target_format?: string
  }): Promise<any> {
    return request('/api/jobs/create/', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  /**
   * Get job status
   */
  getJobStatus(jobId: string, includeMetadata?: boolean): Promise<any> {
    const query = includeMetadata ? '?include_metadata=true' : ''
    return request(`/api/jobs/${jobId}/${query}`)
  },

  /**
   * List user's jobs
   */
  getJobs(params?: {
    status?: string
    job_type?: string
    limit?: number
  }): Promise<any> {
    const searchParams = new URLSearchParams()
    if (params?.status) searchParams.set('status', params.status)
    if (params?.job_type) searchParams.set('job_type', params.job_type)
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const query = searchParams.toString()
    return request(`/api/jobs/${query ? `?${query}` : ''}`)
  },

  /**
   * Cancel a job
   */
  cancelJob(jobId: string): Promise<any> {
    return request(`/api/jobs/${jobId}/cancel/`, { method: 'POST' })
  },

  /**
   * Get user job statistics
   */
  getJobStats(): Promise<any> {
    return request('/api/jobs/stats/')
  },
}

export default apiClient
