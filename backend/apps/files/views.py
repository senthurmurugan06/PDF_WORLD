"""
PDFWorld Files App - Views

File CRUD, download, storage usage endpoints.
All endpoints require authentication.
Users can only access their own files.
"""

import logging
from datetime import timedelta

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone

from .models import StoredFile
from .serializers import (
    StoredFileSerializer,
    StoredFileListSerializer,
    StorageUsageSerializer,
)
from .services import FileService
from .storage import (
    StorageError, UploadError, InvalidFileError,
    FileNotFoundError as StorageFileNotFoundError,
    ExpiredFileError, PathTraversalError,
)

logger = logging.getLogger(__name__)


def error_response(message, code='ERROR', status_code=400):
    """Consistent error response format"""
    return Response(
        {'success': False, 'error': {'code': code, 'message': message}},
        status=status_code,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def file_list(request):
    """
    List user's stored files.

    GET /api/files/
    Query params: page, page_size, file_role, status
    """
    files = StoredFile.objects.filter(user=request.user)

    # Filter by role
    file_role = request.query_params.get('file_role')
    if file_role:
        files = files.filter(file_role=file_role)

    # Filter by status
    file_status = request.query_params.get('status')
    if file_status:
        files = files.filter(status=file_status)
    else:
        # Default: exclude deleted files
        files = files.exclude(status='deleted')

    # Pagination
    page = int(request.query_params.get('page', 1))
    page_size = min(int(request.query_params.get('page_size', 20)), 100)

    start = (page - 1) * page_size
    end = start + page_size
    total = files.count()
    items = files[start:end]

    serializer = StoredFileListSerializer(items, many=True)

    return Response({
        'count': total,
        'page': page,
        'page_size': page_size,
        'total_pages': (total + page_size - 1) // page_size,
        'results': serializer.data,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def file_detail(request, file_id):
    """
    Get file detail.

    GET /api/files/{id}/
    """
    stored_file = get_object_or_404(
        StoredFile,
        id=file_id,
        user=request.user,
    )

    serializer = StoredFileSerializer(stored_file)
    return Response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def file_download(request, file_id):
    """
    Get signed download URL for a file.

    GET /api/files/{id}/download/
    """
    stored_file = get_object_or_404(
        StoredFile,
        id=file_id,
        user=request.user,
    )

    if stored_file.status == 'deleted':
        return error_response('File has been deleted', 'FILE_DELETED', 404)

    if stored_file.is_expired:
        return error_response('File has expired', 'FILE_EXPIRED', 410)

    if stored_file.status != 'active':
        return error_response('File is not available', 'FILE_UNAVAILABLE', 404)

    try:
        file_service = FileService()
        # Use user's JWT for signed URL (if available)
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        user_jwt = auth_header.replace('Bearer ', '') if auth_header else None

        signed_url = file_service.get_download_url(
            stored_file,
            user_jwt=user_jwt,
            expires_in=3600,
        )

        return Response({
            'success': True,
            'download_url': signed_url,
            'expires_in': 3600,
            'file': {
                'id': str(stored_file.id),
                'filename': stored_file.original_filename,
                'size': stored_file.file_size,
                'type': stored_file.file_type,
            },
        })

    except StorageError as e:
        return error_response(e.message, e.code, 400)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def file_delete(request, file_id):
    """
    Delete a file (soft delete + remove from storage).

    DELETE /api/files/{id}/
    """
    stored_file = get_object_or_404(
        StoredFile,
        id=file_id,
        user=request.user,
    )

    try:
        file_service = FileService()
        file_service.delete_file(stored_file, delete_from_storage=True)

        return Response(status=status.HTTP_204_NO_CONTENT)

    except StorageError as e:
        return error_response(e.message, e.code, 400)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def storage_usage(request):
    """
    Get storage usage stats for user.

    GET /api/files/usage/
    """
    try:
        file_service = FileService()
        usage = file_service.get_storage_usage(request.user)
        serializer = StorageUsageSerializer(usage)
        return Response(serializer.data)
    except Exception as e:
        logger.error(f'Storage usage failed: {str(e)}')
        return error_response('Failed to get storage usage', 'USAGE_ERROR', 500)
