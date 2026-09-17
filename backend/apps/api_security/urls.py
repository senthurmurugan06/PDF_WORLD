"""PDFWorld API Security URLs"""

from django.urls import path

from . import views

app_name = 'api_security'

urlpatterns = [
    path('events/', views.security_events, name='security-events'),
    path('stats/', views.security_stats, name='security-stats'),
    path('health/', views.security_health, name='security-health'),
    path('blocks/', views.active_blocks, name='active-blocks'),
    path('blocks/create/', views.create_block, name='create-block'),
    path('blocks/<uuid:block_id>/remove/', views.remove_block, name='remove-block'),
    path('quotas/', views.quota_usage, name='quota-usage'),
    path('cleanup/', views.cleanup_expired, name='cleanup-expired'),
]
