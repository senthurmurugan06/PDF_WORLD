"""
PDFWorld Users App - Serializers
"""

from rest_framework import serializers
from django.contrib.auth.models import User
from .models import UserProfile


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer for user profile"""
    
    class Meta:
        model = UserProfile
        fields = [
            'display_name', 
            'avatar_url', 
            'plan', 
            'daily_conversion_limit',
            'max_file_size_bytes',
            'concurrent_jobs_limit',
            'allowed_formats',
            'last_login_at',
            'created_at', 
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at', 'last_login_at']


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user with profile"""
    
    profile = UserProfileSerializer(read_only=True)
    
    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'profile', 'date_joined']
        read_only_fields = ['id', 'email', 'date_joined']
    
    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Ensure profile exists
        if not hasattr(instance, 'profile'):
            UserProfile.objects.create(user=instance)
            data['profile'] = UserProfileSerializer(instance.profile).data
        return data
