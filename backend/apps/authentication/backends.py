"""
PDFWorld Authentication Backends - Supabase JWT Verification
"""

import jwt
import logging
from django.conf import settings
from django.contrib.auth.models import User
from rest_framework import authentication, exceptions
from .models import SupabaseUserMapping

logger = logging.getLogger(__name__)


class SupabaseJWTAuthentication(authentication.BaseAuthentication):
    """
    Authenticates requests using Supabase JWT tokens.
    
    Responsibilities:
    1. Read Authorization header
    2. Extract Bearer token
    3. Validate JWT signature
    4. Validate expiration
    5. Extract Supabase user ID
    6. Resolve/create corresponding Django user
    7. Attach authenticated user to request
    """
    
    keyword = 'Bearer'
    
    def authenticate(self, request):
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        
        if not auth_header:
            return None
        
        parts = auth_header.split()
        
        if len(parts) != 2 or parts[0] != self.keyword:
            return None
        
        token = parts[1]
        
        try:
            payload = self._validate_token(token)
        except exceptions.AuthenticationFailed:
            raise
        except Exception as e:
            logger.error(f"Token validation error: {str(e)}")
            raise exceptions.AuthenticationFailed('Invalid token')
        
        supabase_user_id = payload.get('sub')
        if not supabase_user_id:
            raise exceptions.AuthenticationFailed('Invalid token: missing user ID')
        
        email = payload.get('email')
        
        user = self._get_or_create_user(supabase_user_id, email)
        
        return (user, token)
    
    def _validate_token(self, token):
        """Validate JWT token signature and expiration"""
        if not settings.SUPABASE_JWT_SECRET:
            raise exceptions.AuthenticationFailed('JWT secret not configured')
        
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=['HS256'],
                options={
                    'verify_exp': True,
                    'verify_signature': True,
                    'require': ['exp', 'sub'],
                }
            )
        except jwt.ExpiredSignatureError:
            raise exceptions.AuthenticationFailed('Token has expired')
        except jwt.InvalidTokenError as e:
            logger.warning(f"Invalid token: {str(e)}")
            raise exceptions.AuthenticationFailed('Invalid token')
        
        return payload
    
    def _get_or_create_user(self, supabase_user_id, email):
        """Get or create Django user from Supabase user ID"""
        try:
            mapping = SupabaseUserMapping.objects.get(supabase_user_id=supabase_user_id)
            return mapping.user
        except SupabaseUserMapping.DoesNotExist:
            pass
        
        if not email:
            email = f"{supabase_user_id}@supabase.local"
        
        try:
            django_user = User.objects.get(email=email)
        except User.DoesNotExist:
            username = email.split('@')[0]
            base_username = username
            counter = 1
            while User.objects.filter(username=username).exists():
                username = f"{base_username}{counter}"
                counter += 1
            
            django_user = User.objects.create_user(
                username=username,
                email=email,
            )
        
        try:
            SupabaseUserMapping.objects.create(
                supabase_user_id=supabase_user_id,
                email=email,
                user=django_user,
            )
        except Exception:
            mapping = SupabaseUserMapping.objects.filter(email=email).first()
            if mapping:
                return mapping.user
        
        return django_user
    
    def authenticate_header(self, request):
        return self.keyword
