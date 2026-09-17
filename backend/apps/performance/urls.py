"""
PDFWorld Performance App - URL Configuration
"""

from django.urls import path
from . import views

app_name = 'performance'

urlpatterns = [
    path('dashboard/', views.performance_dashboard, name='dashboard'),
    path('benchmarks/', views.performance_benchmarks, name='benchmarks'),
    path('regression/', views.performance_regression_check, name='regression'),
    path('conversions/', views.conversion_benchmarks, name='conversion-benchmarks'),
    path('load-tests/', views.load_test_history, name='load-test-history'),
    path('benchmark/', views.trigger_benchmark, name='trigger-benchmark'),
    path('resources/', views.system_resources, name='system-resources'),
]
