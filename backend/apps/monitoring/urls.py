"""
PDFWorld Monitoring - URL Configuration
"""

from django.urls import path
from . import views

app_name = 'monitoring'

urlpatterns = [
    # Health checks (public)
    path('health/', views.health_check, name='health'),
    path('health/deep/', views.health_deep, name='health-deep'),
    path('health/ready/', views.health_ready, name='health-ready'),
    path('health/live/', views.health_live, name='health-live'),

    # Metrics (public)
    path('metrics/', views.metrics_export, name='metrics'),
    path('metrics/json/', views.metrics_json, name='metrics-json'),

    # Admin endpoints
    path('admin/health/', views.admin_health, name='admin-health'),
    path('admin/metrics/', views.admin_metrics, name='admin-metrics'),
    path('admin/jobs/', views.admin_jobs, name='admin-jobs'),
    path('admin/jobs/<uuid:job_id>/', views.admin_job_detail, name='admin-job-detail'),
    path('admin/jobs/<uuid:job_id>/retry/', views.admin_retry_job, name='admin-retry-job'),
    path('admin/jobs/<uuid:job_id>/cancel/', views.admin_cancel_job, name='admin-cancel-job'),
    path('admin/workers/', views.admin_workers, name='admin-workers'),
    path('admin/queues/', views.admin_queues, name='admin-queues'),
    path('admin/audit-log/', views.admin_audit_log, name='admin-audit-log'),
    path('admin/alerts/', views.admin_alerts, name='admin-alerts'),
    path('admin/alerts/create/', views.admin_create_alert, name='admin-create-alert'),
    path('admin/alerts/<uuid:alert_id>/resolve/', views.admin_resolve_alert, name='admin-resolve-alert'),
    path('admin/billing-monitoring/', views.admin_billing_monitoring, name='admin-billing-monitoring'),
    path('admin/conversion-metrics/', views.admin_conversion_metrics, name='admin-conversion-metrics'),
]
