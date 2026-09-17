"""
PDFWorld API Versions - Versioning

API version detection, routing, and metadata.
"""

import re
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from dataclasses import dataclass, field
from enum import Enum


class VersionStatus(str, Enum):
    CURRENT = 'current'
    SUPPORTED = 'supported'
    DEPRECATED = 'deprecated'
    SUNSET = 'sunset'


@dataclass
class APIVersion:
    """Represents an API version"""
    version: str
    status: VersionStatus
    released_at: Optional[datetime] = None
    deprecated_at: Optional[datetime] = None
    sunset_at: Optional[datetime] = None
    description: str = ''
    changelog_url: str = ''
    
    @property
    def is_available(self) -> bool:
        return self.status in (VersionStatus.CURRENT, VersionStatus.SUPPORTED, VersionStatus.DEPRECATED)
    
    @property
    def is_deprecated(self) -> bool:
        return self.status == VersionStatus.DEPRECATED
    
    @property
    def is_sunset(self) -> bool:
        return self.status == VersionStatus.SUNSET


@dataclass
class DeprecationRule:
    """Rule for deprecating an endpoint"""
    path_pattern: str
    method: str = '*'  # '*' means all methods
    deprecated_in: str = 'v1'
    sunset_in: str = 'v2'
    message: str = ''
    migration_guide: str = ''


class APIVersionRegistry:
    """Registry of all API versions and their metadata"""
    
    def __init__(self):
        self._versions: Dict[str, APIVersion] = {}
        self._deprecation_rules: List[DeprecationRule] = []
        self._current_version = 'v1'
        self._init_default_versions()
    
    def _init_default_versions(self):
        """Initialize default version registry"""
        self.register_version(APIVersion(
            version='v1',
            status=VersionStatus.CURRENT,
            released_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
            description='Initial stable API version',
        ))
    
    def register_version(self, version: APIVersion):
        self._versions[version.version] = version
    
    def get_version(self, version_str: str) -> Optional[APIVersion]:
        return self._versions.get(version_str)
    
    def get_current_version(self) -> APIVersion:
        return self._versions[self._current_version]
    
    def get_supported_versions(self) -> List[APIVersion]:
        return [v for v in self._versions.values() if v.is_available]
    
    def get_all_versions(self) -> List[APIVersion]:
        return list(self._versions.values())
    
    def set_current(self, version_str: str):
        if version_str in self._versions:
            self._current_version = version_str
    
    def add_deprecation_rule(self, rule: DeprecationRule):
        self._deprecation_rules.append(rule)
    
    def get_deprecation_rule(self, path: str, method: str = '*') -> Optional[DeprecationRule]:
        for rule in self._deprecation_rules:
            if re.match(rule.path_pattern, path):
                if rule.method == '*' or rule.method.upper() == method.upper():
                    return rule
        return None
    
    def get_deprecation_rules(self) -> List[DeprecationRule]:
        return self._deprecation_rules.copy()
    
    def get_version_metadata(self) -> Dict[str, Any]:
        return {
            'current': self._current_version,
            'supported': [v.version for v in self.get_supported_versions()],
            'versions': {
                v.version: {
                    'status': v.status.value,
                    'released_at': v.released_at.isoformat() if v.released_at else None,
                    'deprecated_at': v.deprecated_at.isoformat() if v.deprecated_at else None,
                    'sunset_at': v.sunset_at.isoformat() if v.sunset_at else None,
                    'description': v.description,
                    'changelog_url': v.changelog_url,
                }
                for v in self._versions.values()
            },
        }


def parse_version_from_path(path: str) -> tuple:
    """
    Extract version from URL path.
    Returns (version_str, clean_path) or (None, original_path).
    
    Examples:
        '/api/v1/auth/me/' -> ('v1', '/api/auth/me/')
        '/api/v2/files/' -> ('v2', '/api/files/')
        '/api/health/' -> (None, '/api/health/')
    """
    match = re.match(r'^(/api)/(v\d+)/(.*)', path)
    if match:
        return match.group(2), f'{match.group(1)}/{match.group(3)}'
    return None, path


def get_client_version(request) -> str:
    """Get API version from request"""
    # Check X-API-Version header
    version = request.META.get('HTTP_X_API_VERSION', '')
    if version:
        return version
    
    # Check query parameter (use .GET for Django WSGIRequest compatibility)
    version = request.GET.get('api_version', '')
    if version:
        return version
    
    # Extract from URL path
    path = request.path
    version, _ = parse_version_from_path(path)
    if version:
        return version
    
    # Default to current version
    return 'v1'


# Global registry
version_registry = APIVersionRegistry()
