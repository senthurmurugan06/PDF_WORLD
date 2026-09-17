"""
PDFWorld Usage App - Serializers
"""

from rest_framework import serializers
from .models import UserUsage, UsageLimit, UsageRecord


class UserUsageSerializer(serializers.ModelSerializer):
    """Serializer for user usage"""

    class Meta:
        model = UserUsage
        fields = [
            'date',
            'conversions_count',
            'successful_conversions',
            'failed_conversions',
            'total_input_bytes',
            'total_output_bytes',
            'pages_processed',
        ]


class UsageLimitSerializer(serializers.ModelSerializer):
    """Serializer for usage limits"""

    class Meta:
        model = UsageLimit
        fields = [
            'plan',
            'max_daily_conversions',
            'max_monthly_conversions',
            'max_file_size_bytes',
            'max_storage_bytes',
            'max_concurrent_jobs',
            'requests_per_minute',
            'conversion_requests_per_minute',
            'upload_requests_per_minute',
            'enabled',
            'has_ocr',
            'has_batch_processing',
            'has_api_access',
            'allowed_formats',
        ]


class UsageSummarySerializer(serializers.Serializer):
    """Serializer for usage summary"""

    plan = serializers.CharField()
    daily = serializers.DictField()
    monthly = serializers.DictField()
    storage = serializers.DictField()
    concurrent = serializers.DictField()
    rate_limits = serializers.DictField()
