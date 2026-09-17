"""
PDFWorld Files App - URLs
"""

from django.urls import path
from . import views

urlpatterns = [
    path('', views.file_list, name='file-list'),
    path('usage/', views.storage_usage, name='storage-usage'),
    path('<uuid:file_id>/', views.file_detail, name='file-detail'),
    path('<uuid:file_id>/download/', views.file_download, name='file-download'),
    path('<uuid:file_id>/delete/', views.file_delete, name='file-delete'),
]
