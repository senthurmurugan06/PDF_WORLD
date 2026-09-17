"""
PDFWorld API Versions - Views

Version metadata and deprecation information endpoints.
"""

import logging
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response

from .versioning import version_registry
from .deprecation import deprecation_manager

logger = logging.getLogger('api_versions')


@api_view(['GET'])
@permission_classes([])
def version_list(request):
    """
    List all API versions.
    GET /api/versions/
    """
    return Response(version_registry.get_version_metadata())


@api_view(['GET'])
@permission_classes([])
def version_detail(request, version):
    """
    Get details for a specific API version.
    GET /api/versions/{version}/
    """
    version_obj = version_registry.get_version(version)
    if not version_obj:
        return Response({
            'error': {
                'code': 'VERSION_NOT_FOUND',
                'message': f'API version {version} not found.',
            }
        }, status=404)
    
    return Response({
        'version': version_obj.version,
        'status': version_obj.status.value,
        'released_at': version_obj.released_at.isoformat() if version_obj.released_at else None,
        'deprecated_at': version_obj.deprecated_at.isoformat() if version_obj.deprecated_at else None,
        'sunset_at': version_obj.sunset_at.isoformat() if version_obj.sunset_at else None,
        'description': version_obj.description,
        'changelog_url': version_obj.changelog_url,
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def deprecation_list(request):
    """
    List all deprecated endpoints.
    GET /api/deprecations/
    """
    deps = deprecation_manager.get_all_deprecated()
    return Response({
        'count': len(deps),
        'results': [{
            'path': d.path,
            'method': d.method,
            'deprecated_in': d.deprecated_in,
            'removed_in': d.removed_in,
            'message': d.message,
            'migration_guide': d.migration_guide,
        } for d in deps],
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def deprecation_summary(request):
    """
    Get deprecation summary.
    GET /api/deprecations/summary/
    """
    return Response(deprecation_manager.get_deprecation_summary())
