from django.urls import path
from . import views

app_name = 'operations'
urlpatterns = [
    path('degradation/status/', views.degradation_status, name='degradation-status'),
    path('notifications/status/', views.notification_status, name='notification-status'),
]
