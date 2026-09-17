"""
PDFWorld Conversions App - URLs
"""

from django.urls import path
from . import views

app_name = 'conversions'

urlpatterns = [
    path('', views.conversion_list, name='conversion-list'),
    path('create/', views.conversion_create, name='conversion-create'),
    path('stats/', views.conversion_stats, name='conversion-stats'),
    path('bulk-delete/', views.conversion_bulk_delete, name='conversion-bulk-delete'),
    path('<str:conversion_id>/', views.conversion_detail, name='conversion-detail'),
    path('<str:conversion_id>/delete/', views.conversion_delete, name='conversion-delete'),
]
