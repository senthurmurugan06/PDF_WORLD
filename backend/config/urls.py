"""
PDFWorld Django URLs
"""

from django.contrib import admin
from django.urls import path, include
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

# v1 URL patterns - includes all app URLs under /api/v1/
v1_urlpatterns = [
    path('auth/', include('apps.authentication.urls')),
    path('users/', include('apps.users.urls')),
    path('conversions/', include('apps.conversions.urls')),
    path('files/', include('apps.files.urls')),
    path('usage/', include('apps.usage.urls')),
    path('dashboard/', include('apps.dashboard.urls')),
    path('jobs/', include('apps.jobs.urls')),
    # Monitoring (health, metrics are public; admin requires auth)
    path('', include('apps.monitoring.urls')),
    path('performance/', include('apps.performance.urls')),
    path('disaster-recovery/', include('apps.disaster_recovery.urls')),
    path('security/', include('apps.api_security.urls')),
    path('billing/', include('apps.billing.urls')),
    path('operations/', include('apps.operations.urls')),
]

urlpatterns = [
    # Admin
    path('admin/', admin.site.urls),
    
    # API Documentation
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    
    # API Versioning metadata
    path('api/', include('apps.api_versions.urls')),
    
    # Current unversioned API (backward compatibility - kept for existing clients)
    path('api/auth/', include('apps.authentication.urls')),
    path('api/users/', include('apps.users.urls')),
    path('api/conversions/', include('apps.conversions.urls')),
    path('api/files/', include('apps.files.urls')),
    path('api/usage/', include('apps.usage.urls')),
    path('api/dashboard/', include('apps.dashboard.urls')),
    path('api/jobs/', include('apps.jobs.urls')),
    path('api/', include('apps.monitoring.urls')),
    path('api/performance/', include('apps.performance.urls')),
    path('api/disaster-recovery/', include('apps.disaster_recovery.urls')),
    path('api/security/', include('apps.api_security.urls')),
    path('api/billing/', include('apps.billing.urls')),
    path('api/operations/', include('apps.operations.urls')),
    
    # Versioned API (v1) - same endpoints under /api/v1/
    path('api/v1/', include((v1_urlpatterns, 'api-v1'))),
]
