"""PDFWorld Disaster Recovery URLs"""

from django.urls import path

from . import views

app_name = 'disaster_recovery'

urlpatterns = [
    # Dashboard
    path('', views.dr_dashboard, name='dr-dashboard'),

    # Health
    path('health/', views.dr_health, name='dr-health'),

    # Backup
    path('backup/database/', views.backup_database, name='backup-database'),
    path('backup/configuration/', views.backup_configuration, name='backup-configuration'),
    path('backup/list/', views.backup_list, name='backup-list'),
    path('backup/summary/', views.backup_summary, name='backup-summary'),
    path('backup/<uuid:backup_id>/status/', views.backup_status, name='backup-status'),
    path('backup/<uuid:backup_id>/verify/', views.backup_verify, name='backup-verify'),
    path('backup/<uuid:backup_id>/restore/', views.restore_database, name='backup-restore'),
    path('backup/expire/', views.expire_backups, name='backup-expire'),

    # Recovery Drills
    path('drills/run/', views.run_recovery_drill, name='drill-run'),
    path('drills/history/', views.drill_history, name='drill-history'),

    # Chaos Testing
    path('chaos/test/', views.run_chaos_test, name='chaos-test'),
    path('chaos/suite/', views.run_chaos_suite, name='chaos-suite'),

    # Incidents
    path('incidents/create/', views.create_incident, name='incident-create'),
    path('incidents/list/', views.incident_list, name='incident-list'),

    # Security
    path('security/rotate-secrets/', views.rotate_secrets, name='rotate-secrets'),
]
