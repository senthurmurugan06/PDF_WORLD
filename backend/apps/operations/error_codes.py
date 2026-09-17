"""
PDFWorld Operations - Error Code Registry

Centralized error codes for consistent API responses.
"""

from enum import Enum
from typing import Optional


class ErrorCode(str, Enum):
    """Application error codes"""
    
    # Authentication (1xxx)
    AUTHENTICATION_FAILED = 'AUTHENTICATION_FAILED'
    AUTHORIZATION_FAILED = 'AUTHORIZATION_FAILED'
    TOKEN_EXPIRED = 'TOKEN_EXPIRED'
    TOKEN_INVALID = 'TOKEN_INVALID'
    ACCOUNT_DISABLED = 'ACCOUNT_DISABLED'
    
    # File (2xxx)
    FILE_TOO_LARGE = 'FILE_TOO_LARGE'
    INVALID_FILE = 'INVALID_FILE'
    UNSUPPORTED_FORMAT = 'UNSUPPORTED_FORMAT'
    FILE_NOT_FOUND = 'FILE_NOT_FOUND'
    FILE_EXPIRED = 'FILE_EXPIRED'
    STORAGE_UNAVAILABLE = 'STORAGE_UNAVAILABLE'
    PATH_TRAVERSAL_DETECTED = 'PATH_TRAVERSAL_DETECTED'
    MALFORMED_FILE = 'MALFORMED_FILE'
    
    # Conversion (3xxx)
    CONVERSION_FAILED = 'CONVERSION_FAILED'
    CONVERSION_TIMEOUT = 'CONVERSION_TIMEOUT'
    LIBREOFFICE_UNAVAILABLE = 'LIBREOFFICE_UNAVAILABLE'
    OUTPUT_INVALID = 'OUTPUT_INVALID'
    QUALITY_VALIDATION_FAILED = 'QUALITY_VALIDATION_FAILED'
    
    # Quota (4xxx)
    QUOTA_EXCEEDED = 'QUOTA_EXCEEDED'
    DAILY_LIMIT_EXCEEDED = 'DAILY_LIMIT_EXCEEDED'
    MONTHLY_LIMIT_EXCEEDED = 'MONTHLY_LIMIT_EXCEEDED'
    STORAGE_LIMIT_EXCEEDED = 'STORAGE_LIMIT_EXCEEDED'
    CONCURRENT_LIMIT_EXCEEDED = 'CONCURRENT_LIMIT_EXCEEDED'
    
    # Jobs (5xxx)
    JOB_NOT_FOUND = 'JOB_NOT_FOUND'
    JOB_CANCELLED = 'JOB_CANCELLED'
    JOB_EXPIRED = 'JOB_EXPIRED'
    WORKER_UNAVAILABLE = 'WORKER_UNAVAILABLE'
    QUEUE_OVERLOADED = 'QUEUE_OVERLOADED'
    
    # Billing (6xxx)
    PAYMENT_FAILED = 'PAYMENT_FAILED'
    SUBSCRIPTION_REQUIRED = 'SUBSCRIPTION_REQUIRED'
    PLAN_NOT_FOUND = 'PLAN_NOT_FOUND'
    CHECKOUT_FAILED = 'CHECKOUT_FAILED'
    WEBHOOK_VERIFICATION_FAILED = 'WEBHOOK_VERIFICATION_FAILED'
    
    # Rate limiting (7xxx)
    RATE_LIMITED = 'RATE_LIMITED'
    
    # Security (8xxx)
    BLOCKED = 'BLOCKED'
    IDOR_ATTEMPT = 'IDOR_ATTEMPT'
    MALFORMED_REQUEST = 'MALFORMED_REQUEST'
    
    # System (9xxx)
    INTERNAL_ERROR = 'INTERNAL_ERROR'
    SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE'
    DATABASE_UNAVAILABLE = 'DATABASE_UNAVAILABLE'
    REDIS_UNAVAILABLE = 'REDIS_UNAVAILABLE'


# HTTP status code mapping
ERROR_STATUS_CODES = {
    ErrorCode.AUTHENTICATION_FAILED: 401,
    ErrorCode.AUTHORIZATION_FAILED: 403,
    ErrorCode.TOKEN_EXPIRED: 401,
    ErrorCode.TOKEN_INVALID: 401,
    ErrorCode.ACCOUNT_DISABLED: 403,
    ErrorCode.FILE_TOO_LARGE: 413,
    ErrorCode.INVALID_FILE: 400,
    ErrorCode.UNSUPPORTED_FORMAT: 400,
    ErrorCode.FILE_NOT_FOUND: 404,
    ErrorCode.FILE_EXPIRED: 410,
    ErrorCode.STORAGE_UNAVAILABLE: 503,
    ErrorCode.PATH_TRAVERSAL_DETECTED: 400,
    ErrorCode.MALFORMED_FILE: 400,
    ErrorCode.CONVERSION_FAILED: 500,
    ErrorCode.CONVERSION_TIMEOUT: 504,
    ErrorCode.LIBREOFFICE_UNAVAILABLE: 503,
    ErrorCode.OUTPUT_INVALID: 500,
    ErrorCode.QUALITY_VALIDATION_FAILED: 500,
    ErrorCode.QUOTA_EXCEEDED: 429,
    ErrorCode.DAILY_LIMIT_EXCEEDED: 429,
    ErrorCode.MONTHLY_LIMIT_EXCEEDED: 429,
    ErrorCode.STORAGE_LIMIT_EXCEEDED: 429,
    ErrorCode.CONCURRENT_LIMIT_EXCEEDED: 429,
    ErrorCode.JOB_NOT_FOUND: 404,
    ErrorCode.JOB_CANCELLED: 409,
    ErrorCode.JOB_EXPIRED: 410,
    ErrorCode.WORKER_UNAVAILABLE: 503,
    ErrorCode.QUEUE_OVERLOADED: 503,
    ErrorCode.PAYMENT_FAILED: 402,
    ErrorCode.SUBSCRIPTION_REQUIRED: 402,
    ErrorCode.PLAN_NOT_FOUND: 404,
    ErrorCode.CHECKOUT_FAILED: 500,
    ErrorCode.WEBHOOK_VERIFICATION_FAILED: 400,
    ErrorCode.RATE_LIMITED: 429,
    ErrorCode.BLOCKED: 403,
    ErrorCode.IDOR_ATTEMPT: 403,
    ErrorCode.MALFORMED_REQUEST: 400,
    ErrorCode.INTERNAL_ERROR: 500,
    ErrorCode.SERVICE_UNAVAILABLE: 503,
    ErrorCode.DATABASE_UNAVAILABLE: 503,
    ErrorCode.REDIS_UNAVAILABLE: 503,
}

# Human-readable error messages (safe for users)
ERROR_MESSAGES = {
    ErrorCode.AUTHENTICATION_FAILED: 'Authentication failed. Please log in again.',
    ErrorCode.AUTHORIZATION_FAILED: 'You do not have permission to access this resource.',
    ErrorCode.TOKEN_EXPIRED: 'Your session has expired. Please log in again.',
    ErrorCode.TOKEN_INVALID: 'Invalid authentication token.',
    ErrorCode.ACCOUNT_DISABLED: 'Your account has been disabled.',
    ErrorCode.FILE_TOO_LARGE: 'The file is too large. Please upload a smaller file.',
    ErrorCode.INVALID_FILE: 'The file is invalid or corrupted.',
    ErrorCode.UNSUPPORTED_FORMAT: 'This file format is not supported.',
    ErrorCode.FILE_NOT_FOUND: 'The requested file was not found.',
    ErrorCode.FILE_EXPIRED: 'The file has expired and is no longer available.',
    ErrorCode.STORAGE_UNAVAILABLE: 'File storage is temporarily unavailable. Please try again later.',
    ErrorCode.PATH_TRAVERSAL_DETECTED: 'Invalid file path detected.',
    ErrorCode.MALFORMED_FILE: 'The file appears to be malformed or corrupted.',
    ErrorCode.CONVERSION_FAILED: 'The file conversion failed. Please try again.',
    ErrorCode.CONVERSION_TIMEOUT: 'The conversion took too long. Please try again with a smaller file.',
    ErrorCode.LIBREOFFICE_UNAVAILABLE: 'The conversion service is temporarily unavailable.',
    ErrorCode.OUTPUT_INVALID: 'The converted output is invalid.',
    ErrorCode.QUALITY_VALIDATION_FAILED: 'The output quality check failed.',
    ErrorCode.QUOTA_EXCEEDED: 'Your usage quota has been exceeded.',
    ErrorCode.DAILY_LIMIT_EXCEEDED: 'You have reached your daily limit.',
    ErrorCode.MONTHLY_LIMIT_EXCEEDED: 'You have reached your monthly limit.',
    ErrorCode.STORAGE_LIMIT_EXCEEDED: 'Your storage limit has been reached.',
    ErrorCode.CONCURRENT_LIMIT_EXCEEDED: 'Too many concurrent operations. Please wait.',
    ErrorCode.JOB_NOT_FOUND: 'The requested job was not found.',
    ErrorCode.JOB_CANCELLED: 'The job was cancelled.',
    ErrorCode.JOB_EXPIRED: 'The job has expired.',
    ErrorCode.WORKER_UNAVAILABLE: 'The processing service is temporarily unavailable.',
    ErrorCode.QUEUE_OVERLOADED: 'The system is currently under heavy load. Please try again shortly.',
    ErrorCode.PAYMENT_FAILED: 'Payment processing failed. Please check your payment method.',
    ErrorCode.SUBSCRIPTION_REQUIRED: 'An active subscription is required for this feature.',
    ErrorCode.PLAN_NOT_FOUND: 'The selected plan was not found.',
    ErrorCode.CHECKOUT_FAILED: 'Could not create checkout session. Please try again.',
    ErrorCode.WEBHOOK_VERIFICATION_FAILED: 'Webhook signature verification failed.',
    ErrorCode.RATE_LIMITED: 'Too many requests. Please wait before retrying.',
    ErrorCode.BLOCKED: 'Your access has been temporarily restricted.',
    ErrorCode.IDOR_ATTEMPT: 'Unauthorized access attempt detected.',
    ErrorCode.MALFORMED_REQUEST: 'The request is malformed.',
    ErrorCode.INTERNAL_ERROR: 'An internal error occurred. Please try again later.',
    ErrorCode.SERVICE_UNAVAILABLE: 'The service is temporarily unavailable.',
    ErrorCode.DATABASE_UNAVAILABLE: 'The database is temporarily unavailable.',
    ErrorCode.REDIS_UNAVAILABLE: 'The caching service is temporarily unavailable.',
}


def get_error_response(error_code: ErrorCode, request_id: str = '', details: Optional[dict] = None):
    """Generate standardized error response dict"""
    response = {
        'error': {
            'code': error_code.value,
            'message': ERROR_MESSAGES.get(error_code, 'An error occurred.'),
        }
    }
    if request_id:
        response['error']['request_id'] = request_id
    if details:
        response['error']['details'] = details
    return response
