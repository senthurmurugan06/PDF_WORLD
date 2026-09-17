"""
PDFWorld Files App - Serializers
"""

from rest_framework import serializers
from .models import StoredFile


class StoredFileSerializer(serializers.ModelSerializer):
    """Full serializer for StoredFile"""
    is_downloadable = serializers.ReadOnlyField()
    is_expired = serializers.ReadOnlyField()
    bucket_name = serializers.ReadOnlyField()

    class Meta:
        model = StoredFile
        fields = [
            'id',
            'conversion_job',
            'original_filename',
            'storage_path',
            'file_type',
            'mime_type',
            'file_size',
            'checksum',
            'file_role',
            'status',
            'created_at',
            'expires_at',
            'deleted_at',
            'is_downloadable',
            'is_expired',
            'bucket_name',
        ]
        read_only_fields = [
            'id', 'storage_path', 'checksum', 'status',
            'created_at', 'deleted_at',
        ]


class StoredFileListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing files"""
    is_downloadable = serializers.ReadOnlyField()

    class Meta:
        model = StoredFile
        fields = [
            'id',
            'original_filename',
            'file_type',
            'file_size',
            'file_role',
            'status',
            'created_at',
            'expires_at',
            'is_downloadable',
        ]


class StorageUsageSerializer(serializers.Serializer):
    """Serializer for storage usage stats"""
    total_bytes = serializers.IntegerField()
    file_count = serializers.IntegerField()
    input_size = serializers.IntegerField()
    input_count = serializers.IntegerField()
    output_size = serializers.IntegerField()
    output_count = serializers.IntegerField()
    expiring_files = serializers.IntegerField()
