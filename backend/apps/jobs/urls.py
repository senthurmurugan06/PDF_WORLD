"""
PDFWorld Jobs App - URL Configuration
"""

from django.urls import path
from . import views

app_name = 'jobs'

urlpatterns = [
    path('', views.job_list, name='job-list'),
    path('create/', views.job_create, name='job-create'),
    path('<uuid:job_id>/', views.job_status, name='job-status'),
    path('<uuid:job_id>/cancel/', views.job_cancel, name='job-cancel'),
    path('stats/', views.job_stats, name='job-stats'),
]
