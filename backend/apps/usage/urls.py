"""
PDFWorld Usage App - URLs
"""

from django.urls import path
from . import views

app_name = 'usage'

urlpatterns = [
    path('', views.usage_summary, name='usage-summary'),
    path('history/', views.usage_history, name='usage-history'),
    path('limits/', views.usage_limits, name='usage-limits'),
]
