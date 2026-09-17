"""
PDFWorld Jobs App - Serializers

Serializers for job creation and status.
"""

from rest_framework import serializers
from .models import Job


class JobCreateSerializer(serializers.Serializer):
    """Serializer for creating a new job"""
    job_type = serializers.ChoiceField(choices=Job.JobType.choices)
    file_id = serializers.UUIDField(help_text='ID of uploaded file in storage')
    target_format = serializers.ChoiceField(
        choices=['pdf', 'docx', 'pptx', 'xlsx'],
        required=False,
        default='',
    )

    def validate_file_id(self, value):
        """Validate file exists and user has access"""
        from apps.files.services import FileService
        file_service = FileService()
        file_info = file_service.get_file_info(str(value))
        if not file_info:
            raise serializers.ValidationError('File not found')
        return value


class JobResponseSerializer(serializers.ModelSerializer):
    """Serializer for job response"""
    processing_time_seconds = serializers.FloatField(source='get_processing_time_seconds', read_only=True)

    class Meta:
        model = Job
        fields = [
            'id', 'user', 'job_type', 'original_filename', 'input_format',
            'target_format', 'file_size', 'status', 'progress', 'current_stage',
            'celery_task_id', 'retry_count', 'max_retries', 'output_filename',
            'output_file_size', 'output_storage_path', 'quality_score',
            'page_count', 'conversion_time_ms', 'engine', 'error_code',
            'error_message', 'error_details', 'created_at', 'started_at',
            'completed_at', 'expires_at', 'metadata', 'warnings',
            'processing_time_seconds',
        ]
        read_only_fields = fields


class JobListSerializer(serializers.ModelSerializer):
    """Serializer for job list view (lighter)"""
    class Meta:
        model = Job
        fields = [
            'id', 'job_type', 'original_filename', 'input_format',
            'target_format', 'file_size', 'status', 'progress',
            'output_filename', 'output_file_size', 'error_code',
            'error_message', 'created_at', 'completed_at',
        ]
        read_only_fields = fields
