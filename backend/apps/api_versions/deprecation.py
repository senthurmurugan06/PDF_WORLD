"""
PDFWorld API Versions - Deprecation Management

Deprecation rules, Sunset headers, and migration guidance.
"""

import logging
from datetime import datetime, timezone
from typing import Dict, Any, Optional, List
from dataclasses import dataclass

logger = logging.getLogger('api_versions')


@dataclass
class EndpointDeprecation:
    """Deprecation info for a specific endpoint"""
    path: str
    method: str
    deprecated_in: str
    removed_in: str
    message: str
    migration_guide: str
    deprecated_at: Optional[datetime] = None
    sunset_at: Optional[datetime] = None
    
    def to_header_dict(self) -> Dict[str, str]:
        headers = {'Deprecation': 'true'}
        if self.sunset_at:
            headers['Sunset'] = self.sunset_at.strftime('%a, %d %b %Y %H:%M:%S GMT')
        if self.message:
            headers['X-Deprecation-Message'] = self.message
        if self.migration_guide:
            headers['X-Migration-Guide'] = self.migration_guide
        return headers


class DeprecationManager:
    """Manages endpoint deprecations"""
    
    def __init__(self):
        self._deprecated_endpoints: Dict[str, EndpointDeprecation] = {}
    
    def register(self, path: str, method: str, deprecated_in: str, removed_in: str,
                 message: str = '', migration_guide: str = ''):
        """Register an endpoint as deprecated"""
        key = f'{method.upper()}:{path}'
        self._deprecated_endpoints[key] = EndpointDeprecation(
            path=path,
            method=method.upper(),
            deprecated_in=deprecated_in,
            removed_in=removed_in,
            message=message,
            migration_guide=migration_guide,
            deprecated_at=datetime.now(timezone.utc),
        )
        logger.info(f'ENDPOINT_DEPRECATED: {method.upper()} {path} (deprecated in {deprecated_in}, removed in {removed_in})')
    
    def is_deprecated(self, path: str, method: str = '*') -> bool:
        """Check if an endpoint is deprecated"""
        for key, dep in self._deprecated_endpoints.items():
            if dep.method == method.upper() or dep.method == '*':
                if path.startswith(dep.path):
                    return True
        return False
    
    def get_deprecation(self, path: str, method: str = '*') -> Optional[EndpointDeprecation]:
        """Get deprecation info for an endpoint"""
        for dep in self._deprecated_endpoints.values():
            if (dep.method == method.upper() or dep.method == '*') and path.startswith(dep.path):
                return dep
        return None
    
    def get_all_deprecated(self) -> List[EndpointDeprecation]:
        """Get all deprecated endpoints"""
        return list(self._deprecated_endpoints.values())
    
    def get_deprecation_summary(self) -> Dict[str, Any]:
        """Get summary of all deprecations"""
        deps = self.get_all_deprecated()
        return {
            'total_deprecated': len(deps),
            'endpoints': [{
                'path': d.path,
                'method': d.method,
                'deprecated_in': d.deprecated_in,
                'removed_in': d.removed_in,
                'message': d.message,
            } for d in deps],
        }


# Global deprecation manager
deprecation_manager = DeprecationManager()
