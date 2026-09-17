"""
PDFWorld Authentication App - URLs
"""

from django.urls import path
from . import views

app_name = 'authentication'

urlpatterns = [
    path('me/', views.get_current_user, name='current-user'),
    path('verify/', views.verify_token, name='verify-token'),
    path('health/', views.auth_health, name='auth-health'),
]
