"""
PDFWorld Users App - Models
"""

from django.db import models
from django.contrib.auth.models import User


class UserProfile(models.Model):
    """Extended user profile linked to Supabase UUID"""
    
    PLAN_CHOICES = [
        ('free', 'Free'),
        ('pro', 'Pro'),
        ('business', 'Business'),
    ]
    
    # Supabase integration
    supabase_user_id = models.CharField(max_length=255, unique=True, db_index=True, blank=True, null=True)
    
    # Django user link
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    
    # Profile fields
    email = models.EmailField(unique=True, blank=True, null=True)
    display_name = models.CharField(max_length=255, blank=True)
    avatar_url = models.URLField(blank=True, null=True)
    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, default='free')
    
    # Plan limits (configurable per user)
    daily_conversion_limit = models.IntegerField(default=10)
    max_file_size_bytes = models.BigIntegerField(default=10 * 1024 * 1024)  # 10MB
    concurrent_jobs_limit = models.IntegerField(default=2)
    allowed_formats = models.JSONField(default=list, blank=True)
    
    # Metadata
    last_login_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'users_profile'
        verbose_name = 'User Profile'
        verbose_name_plural = 'User Profiles'
    
    def __str__(self):
        return f"{self.email or self.user.email} ({self.plan})"
    
    @property
    def is_pro(self):
        return self.plan in ('pro', 'business')
    
    @property
    def is_business(self):
        return self.plan == 'business'
    
    @classmethod
    def get_or_create_by_supabase_id(cls, supabase_user_id, email=None):
        """Get or create profile by Supabase user ID"""
        try:
            return cls.objects.get(supabase_user_id=supabase_user_id), False
        except cls.DoesNotExist:
            pass
        
        # Get or create Django user
        from django.contrib.auth.models import User
        if email:
            user, _ = User.objects.get_or_create(
                email=email,
                defaults={'username': email.split('@')[0]}
            )
        else:
            user = User.objects.create_user(
                username=f"supabase_{supabase_user_id[:8]}",
                email=f"{supabase_user_id}@supabase.local"
            )
        
        # Set plan limits based on plan
        plan_limits = cls.get_plan_limits('free')
        
        profile = cls.objects.create(
            supabase_user_id=supabase_user_id,
            user=user,
            email=email or f"{supabase_user_id}@supabase.local",
            daily_conversion_limit=plan_limits['daily_conversion_limit'],
            max_file_size_bytes=plan_limits['max_file_size_bytes'],
            concurrent_jobs_limit=plan_limits['concurrent_jobs_limit'],
            allowed_formats=plan_limits['allowed_formats'],
        )
        return profile, True
    
    @staticmethod
    def get_plan_limits(plan):
        """Get configurable plan limits"""
        limits = {
            'free': {
                'daily_conversion_limit': 10,
                'max_file_size_bytes': 10 * 1024 * 1024,  # 10MB
                'concurrent_jobs_limit': 2,
                'allowed_formats': ['pdf', 'docx', 'pptx', 'xlsx'],
            },
            'pro': {
                'daily_conversion_limit': 100,
                'max_file_size_bytes': 50 * 1024 * 1024,  # 50MB
                'concurrent_jobs_limit': 5,
                'allowed_formats': ['pdf', 'docx', 'pptx', 'xlsx', 'xls', 'odt', 'odp', 'ods'],
            },
            'business': {
                'daily_conversion_limit': 1000,
                'max_file_size_bytes': 100 * 1024 * 1024,  # 100MB
                'concurrent_jobs_limit': 10,
                'allowed_formats': ['pdf', 'docx', 'pptx', 'xlsx', 'xls', 'odt', 'odp', 'ods', 'rtf', 'html', 'csv'],
            },
        }
        return limits.get(plan, limits['free'])
