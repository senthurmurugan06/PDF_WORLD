"""PDFWorld API Versions - URLs"""

from django.urls import path
from . import views

app_name = 'api_versions'

urlpatterns = [
    path('versions/', views.version_list, name='version-list'),
    path('versions/<str:version>/', views.version_detail, name='version-detail'),
    path('deprecations/', views.deprecation_list, name='deprecation-list'),
    path('deprecations/summary/', views.deprecation_summary, name='deprecation-summary'),
]
