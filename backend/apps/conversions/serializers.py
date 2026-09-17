"""
PDFWorld Conversions App - Serializers
"""

from rest_framework import serializers
from .models import ConversionJob, ConversionHistory


class ConversionJobSerializer(serializers.ModelSerializer):
    """Full serializer for conversion job"""
    
    processing_time_seconds = serializers.ReadOnlyField()
    
    class Meta:
        model = ConversionJob
        fields = [
            'id',
            'conversion_id',
            'original_filename',
            'original_format',
            'target_format',
            'file_size',
            'status',
            'quality_score',
            'page_count',
            'blank_pages',
            'conversion_time_ms',
            'processing_time_seconds',
            'engine',
            'error_message',
            'warnings',
            'started_at',
            'completed_at',
            'created_at',
        ]
        read_only_fields = ['id', 'conversion_id', 'created_at', 'started_at', 'completed_at']


class ConversionJobListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing conversion jobs"""
    
    class Meta:
        model = ConversionJob
        fields = [
            'id',
            'conversion_id',
            'original_filename',
            'original_format',
            'target_format',
            'file_size',
            'status',
            'quality_score',
            'page_count',
            'engine',
            'created_at',
        ]


class ConversionJobCreateSerializer(serializers.Serializer):
    """Serializer for creating conversion jobs"""
    
    original_filename = serializers.CharField(max_length=500)
    original_format = serializers.ChoiceField(choices=ConversionJob.FORMAT_CHOICES)
    target_format = serializers.ChoiceField(choices=ConversionJob.FORMAT_CHOICES, default='pdf')
    file_size = serializers.IntegerField(default=0)
    
    def validate_original_format(self, value):
        """Validate format is supported"""
        valid_formats = [choice[0] for choice in ConversionJob.FORMAT_CHOICES]
        if value not in valid_formats:
            raise serializers.ValidationError(f"Unsupported format: {value}")
        return value


class ConversionHistorySerializer(serializers.ModelSerializer):
    """Serializer for conversion history"""
    
    class Meta:
        model = ConversionHistory
        fields = [
            'id',
            'conversion_id',
            'original_filename',
            'input_format',
            'output_format',
            'file_size',
            'status',
            'quality_score',
            'page_count',
            'blank_pages',
            'conversion_time_ms',
            'engine',
            'error_message',
            'warnings',
            'created_at',
        ]
        read_only_fields = ['id', 'conversion_id', 'created_at']


class ConversionHistoryListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing conversions"""
    
    class Meta:
        model = ConversionHistory
        fields = [
            'id',
            'conversion_id',
            'original_filename',
            'input_format',
            'status',
            'created_at',
        ]
