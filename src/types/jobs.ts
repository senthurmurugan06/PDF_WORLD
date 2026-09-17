/**
 * PDFWorld Jobs Types
 * 
 * Types for background job processing (Phase 38).
 */

export type JobStatus = 'QUEUED' | 'PROCESSING' | 'VALIDATING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'EXPIRED'

export type JobType =
  | 'PDF_TO_WORD' | 'PDF_TO_EXCEL' | 'PDF_TO_PPT'
  | 'WORD_TO_PDF' | 'PPT_TO_PDF' | 'EXCEL_TO_PDF'
  | 'PDF_MERGE' | 'PDF_SPLIT' | 'PDF_COMPRESS'
  | 'PDF_PROTECT' | 'PDF_UNLOCK' | 'PDF_SIGN' | 'PDF_REDACT'
  | 'PDF_OCR' | 'PDF_TRANSLATE' | 'PDF_SUMMARIZE' | 'PDF_CHAT'

export type ErrorCode =
  | 'INVALID_FILE' | 'UNSUPPORTED_FORMAT' | 'FILE_TOO_LARGE'
  | 'CONVERSION_FAILED' | 'LIBREOFFICE_UNAVAILABLE' | 'CONVERSION_TIMEOUT'
  | 'OUTPUT_INVALID' | 'STORAGE_FAILED' | 'QUOTA_EXCEEDED'
  | 'JOB_CANCELLED' | 'INTERNAL_ERROR'

export interface Job {
  id: string
  user: number
  job_type: JobType
  original_filename: string
  input_format: string
  target_format: string
  file_size: number
  status: JobStatus
  progress: number
  current_stage: string
  celery_task_id: string
  retry_count: number
  max_retries: number
  output_filename: string
  output_file_size: number
  output_storage_path: string
  quality_score: number | null
  page_count: number | null
  conversion_time_ms: number | null
  engine: string
  error_code: ErrorCode | ''
  error_message: string
  error_details: Record<string, any>
  created_at: string
  started_at: string | null
  completed_at: string | null
  expires_at: string | null
  metadata: Record<string, any>
  warnings: any[]
  processing_time_seconds: number | null
}

export interface JobCreateRequest {
  job_type: JobType
  file_id: string
  target_format?: string
}

export interface JobListResponse {
  count: number
  results: Job[]
}

export interface JobStats {
  total_jobs: number
  completed_jobs: number
  failed_jobs: number
  processing_jobs: number
  total_conversions_ms: number
  avg_conversion_time_ms: number
  total_output_size: number
}

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  PDF_TO_WORD: 'PDF to Word',
  PDF_TO_EXCEL: 'PDF to Excel',
  PDF_TO_PPT: 'PDF to PowerPoint',
  WORD_TO_PDF: 'Word to PDF',
  PPT_TO_PDF: 'PowerPoint to PDF',
  EXCEL_TO_PDF: 'Excel to PDF',
  PDF_MERGE: 'PDF Merge',
  PDF_SPLIT: 'PDF Split',
  PDF_COMPRESS: 'PDF Compress',
  PDF_PROTECT: 'PDF Protect',
  PDF_UNLOCK: 'PDF Unlock',
  PDF_SIGN: 'PDF Sign',
  PDF_REDACT: 'PDF Redact',
  PDF_OCR: 'PDF OCR',
  PDF_TRANSLATE: 'PDF Translate',
  PDF_SUMMARIZE: 'PDF Summarize',
  PDF_CHAT: 'PDF Chat',
}

export const JOB_STATUS_COLORS: Record<JobStatus, string> = {
  QUEUED: 'bg-gray-100 text-gray-700',
  PROCESSING: 'bg-blue-100 text-blue-700',
  VALIDATING: 'bg-purple-100 text-purple-700',
  COMPLETED: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-amber-100 text-amber-700',
  EXPIRED: 'bg-gray-100 text-gray-500',
}
