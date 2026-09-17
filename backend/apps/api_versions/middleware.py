"""
PDFWorld API Versions - Middleware

Version detection, response headers, and deprecation warnings.
"""

import logging
import time
from django.utils.deprecation import MiddlewareMixin
from .versioning import (
    version_registry, parse_version_from_path, get_client_version,
    VersionStatus,
)

logger = logging.getLogger('api_versions')


class APIVersionMiddleware(MiddlewareMixin):
    """
    Middleware that:
    1. Detects API version from URL path, header, or query param
    2. Attaches version info to request
    3. Adds version headers to response
    4. Logs deprecated endpoint usage
    """
    
    def process_request(self, request):
        version_str = get_client_version(request)
        version_obj = version_registry.get_version(version_str)
        
        request.api_version = version_str
        request.api_version_obj = version_obj
        
        # Check if version is sunset
        if version_obj and version_obj.status == VersionStatus.SUNSET:
            from django.http import JsonResponse
            return JsonResponse({
                'error': {
                    'code': 'API_VERSION_SUNSET',
                    'message': f'API version {version_str} has been retired.',
                }
            }, status=410)
    
    def process_response(self, request, response):
        version_str = getattr(request, 'api_version', 'v1')
        version_obj = getattr(request, 'api_version_obj', None)
        
        # Add version headers
        response['X-API-Version'] = version_str
        response['X-API-Supported-Versions'] = ','.join(
            v.version for v in version_registry.get_supported_versions()
        )
        
        if version_obj:
            # Add deprecation headers if deprecated
            if version_obj.is_deprecated:
                response['Deprecation'] = 'true'
                if version_obj.sunset_at:
                    response['Sunset'] = version_obj.sunset_at.strftime('%a, %d %b %Y %H:%M:%S GMT')
                if version_obj.deprecated_at:
                    response['X-Deprecated-Since'] = version_obj.deprecated_at.isoformat()
                
                # Log deprecated usage
                logger.warning('DEPRECATED_API_USAGE', extra={
                    'version': version_str,
                    'path': request.path,
                    'method': request.method,
                    'user_id': getattr(request.user, 'id', None) if hasattr(request, 'user') else None,
                })
            
            # Add sunset header
            if version_obj.sunset_at:
                response['Sunset'] = version_obj.sunset_at.strftime('%a, %d %b %Y %H:%M:%S GMT')
        
        # Add deprecation rule headers if applicable
        path, _ = parse_version_from_path(request.path)
        if path:
            rule = version_registry.get_deprecation_rule(request.path, request.method)
            if rule:
                response['Deprecation'] = 'true'
                if rule.message:
                    response['X-Deprecation-Message'] = rule.message
                if rule.migration_guide:
                    response['X-Migration-Guide'] = rule.migration_guide
        
        return response
