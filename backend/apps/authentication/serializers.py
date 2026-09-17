"""
PDFWorld Authentication App - Serializers
"""

from rest_framework import serializers
from django.contrib.auth.models import User


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer for user profile data"""
    
    display_name = serializers.SerializerMethodField()
    plan = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = ['id', 'email', 'display_name', 'date_joined']
        read_only_fields = ['id', 'email', 'date_joined']
    
    def get_display_name(self, obj):
        if obj.first_name and obj.last_name:
            return f"{obj.first_name} {obj.last_name}"
        elif obj.first_name:
            return obj.first_name
        return obj.email.split('@')[0]
    
    def get_plan(self, obj):
        # Default plan - can be extended later
        return 'free'


class AuthResponseSerializer(serializers.Serializer):
    """Serializer for authentication responses"""
    success = serializers.BooleanField(default=True)
    user = UserProfileSerializer()
    message = serializers.CharField(default='Success')


class ErrorResponseSerializer(serializers.Serializer):
    """Serializer for error responses"""
    success = serializers.BooleanField(default=False)
    error = serializers.DictField()
