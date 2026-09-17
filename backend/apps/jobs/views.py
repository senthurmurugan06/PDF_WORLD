"""
PDFWorld Jobs App - Views

Views for job management API.
"""

import logging
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.db.models import Q

from .models import Job
from .serializers import JobCreateSerializer, JobResponseSerializer, JobListSerializer
from .service import JobService

logger = logging.getLogger('jobs')


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def job_create(request):
    """
    Create a new conversion job
    
    Request body:
    {
        "job_type": "WORD_TO_PDF",
        "file_id": "uuid",
        "target_format": "pdf"  // optional
    }
    """
    serializer = JobCreateSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            {'error': 'VALIDATION_ERROR', 'details': serializer.errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    data = serializer.validated_data
    job_service = JobService()

    try:
        job = job_service.create_job(
            user=request.user,
            job_type=data['job_type'],
            file_id=str(data['file_id']),
            original_filename='uploaded_file',  # Will be set by upload service
            input_format='pdf',  # Will be determined by upload service
            file_size=0,  # Will be set by upload service
            target_format=data.get('target_format', ''),
        )

        return Response(
            JobResponseSerializer(job).data,
            status=status.HTTP_201_CREATED,
        )

    except Exception as e:
        logger.error(f'Job creation failed: {e}')
        return Response(
            {'error': 'INTERNAL_ERROR', 'message': str(e)[:200]},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def job_status(request, job_id):
    """
    Get job status
    
    Query params:
    - include_metadata: Include metadata and warnings (optional)
    """
    job_service = JobService()
    job = job_service.get_job(job_id, request.user)

    if not job:
        return Response(
            {'error': 'NOT_FOUND', 'message': 'Job not found'},
            status=status.HTTP_404_NOT_FOUND,
        )

    response_data = JobResponseSerializer(job).data

    # Optionally include metadata
    if request.query_params.get('include_metadata') == 'true':
        response_data['metadata'] = job.metadata
        response_data['warnings'] = job.warnings

    return Response(response_data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def job_list(request):
    """
    List user's jobs
    
    Query params:
    - status: Filter by status (optional)
    - job_type: Filter by job type (optional)
    - limit: Limit results (default 50)
    """
    job_service = JobService()

    status_filter = request.query_params.get('status')
    job_type_filter = request.query_params.get('job_type')
    limit = int(request.query_params.get('limit', 50))

    jobs = job_service.get_user_jobs(
        user=request.user,
        status=status_filter,
        job_type=job_type_filter,
        limit=limit,
    )

    return Response({
        'count': len(jobs),
        'results': JobListSerializer(jobs, many=True).data,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def job_cancel(request, job_id):
    """
    Cancel a job
    
    Only QUEUED, PROCESSING, or VALIDATING jobs can be cancelled.
    """
    job_service = JobService()
    success = job_service.cancel_job(job_id, request.user)

    if not success:
        return Response(
            {'error': 'NOT_FOUND', 'message': 'Job not found or not cancellable'},
            status=status.HTTP_404_NOT_FOUND,
        )

    return Response({'message': 'Job cancelled successfully'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def job_stats(request):
    """
    Get user job statistics
    """
    job_service = JobService()
    stats = job_service.get_user_stats(request.user)

    return Response(stats)
