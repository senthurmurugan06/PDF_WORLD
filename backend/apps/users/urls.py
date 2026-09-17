"""
PDFWorld Users App - URLs
"""

from django.urls import path
from . import views

app_name = 'users'

urlpatterns = [
    path('profile/', views.user_profile, name='user-profile'),
    path('plan-limits/', views.user_plan_limits, name='user-plan-limits'),
]
