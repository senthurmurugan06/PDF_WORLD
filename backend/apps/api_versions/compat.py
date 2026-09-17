"""
PDFWorld API Versions - Backward Compatibility

Request/response compatibility for version transitions.
"""

import logging
from typing import Dict, Any, Optional

logger = logging.getLogger('api_versions')


class RequestCompat:
    """Handle backward-compatible request transformations"""
    
    @staticmethod
    def normalize_request_data(data: Dict[str, Any], from_version: str, to_version: str) -> Dict[str, Any]:
        """Normalize request data between versions"""
        if from_version == to_version:
            return data
        
        normalized = data.copy()
        
        # v1 -> future: apply forward compatibility transformations
        if from_version == 'v1':
            normalized = RequestCompat._v1_to_future(normalized, to_version)
        
        return normalized
    
    @staticmethod
    def _v1_to_future(data: Dict[str, Any], target_version: str) -> Dict[str, Any]:
        """Transform v1 data for future version compatibility"""
        # Currently no transformations needed
        return data
    
    @staticmethod
    def validate_version_compatibility(path: str, method: str, version: str) -> tuple:
        """
        Validate that an endpoint is compatible with the requested version.
        Returns (is_compatible, message)
        """
        # All current endpoints are v1 compatible
        if version in ('v1', 'v2'):
            return True, 'ok'
        
        return False, f'Version {version} is not supported'


class ResponseCompat:
    """Handle backward-compatible response transformations"""
    
    @staticmethod
    def transform_response(data: Dict[str, Any], version: str, endpoint: str = '') -> Dict[str, Any]:
        """Transform response data for the requested version"""
        if version == 'v1':
            return data  # v1 is the current format
        
        return data
    
    @staticmethod
    def add_version_links(data: Dict[str, Any], version: str) -> Dict[str, Any]:
        """Add version-related links to response"""
        if '_links' not in data:
            data['_links'] = {}
        
        data['_links']['self'] = data.get('_links', {}).get('self', '')
        data['_links']['versions'] = '/api/versions/'
        
        return data
    
    @staticmethod
    def wrap_response(data: Any, version: str) -> Dict[str, Any]:
        """Wrap response with version metadata"""
        return {
            'data': data,
            'meta': {
                'api_version': version,
            },
        }
