"""
PDFWorld Monitoring - Health Check Services

Comprehensive health checking for all system components.
"""

import time
import logging
import os
from typing import Dict, Any, Optional
from datetime import datetime, timezone

logger = logging.getLogger('monitoring')


class HealthStatus:
    HEALTHY = 'healthy'
    DEGRADED = 'degraded'
    UNHEALTHY = 'unhealthy'


def check_database() -> Dict[str, Any]:
    """Check database connectivity and latency"""
    start = time.time()
    try:
        from django.db import connection
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.HEALTHY,
            'latency_ms': round(latency_ms, 2),
            'message': 'Database responding',
        }
    except Exception as e:
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.UNHEALTHY,
            'latency_ms': round(latency_ms, 2),
            'message': str(e)[:200],
        }


def check_redis() -> Dict[str, Any]:
    """Check Redis connectivity and latency"""
    start = time.time()
    try:
        import redis
        from django.conf import settings
        url = getattr(settings, 'REDIS_URL', os.getenv('REDIS_URL', 'redis://localhost:6379'))
        client = redis.from_url(url, socket_timeout=5, socket_connect_timeout=5)
        client.ping()
        latency_ms = (time.time() - start) * 1000

        # Get Redis info
        info = client.info('memory')
        memory_used = info.get('used_memory', 0)
        memory_max = info.get('maxmemory', 0)

        return {
            'status': HealthStatus.HEALTHY,
            'latency_ms': round(latency_ms, 2),
            'message': 'Redis responding',
            'memory_used_bytes': memory_used,
            'memory_max_bytes': memory_max,
            'memory_usage_pct': round((memory_used / memory_max * 100), 2) if memory_max > 0 else 0,
        }
    except Exception as e:
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.UNHEALTHY,
            'latency_ms': round(latency_ms, 2),
            'message': str(e)[:200],
        }


def check_celery() -> Dict[str, Any]:
    """Check Celery worker availability"""
    start = time.time()
    try:
        from config.celery import app
        inspect = app.control.inspect(timeout=5)
        active = inspect.active() or {}
        ping = inspect.ping() or {}
        latency_ms = (time.time() - start) * 1000

        worker_count = len(ping)
        active_tasks = sum(len(tasks) for tasks in active.values())

        if worker_count == 0:
            return {
                'status': HealthStatus.UNHEALTHY,
                'latency_ms': round(latency_ms, 2),
                'message': 'No Celery workers available',
                'worker_count': 0,
                'active_tasks': 0,
            }

        return {
            'status': HealthStatus.HEALTHY,
            'latency_ms': round(latency_ms, 2),
            'message': f'{worker_count} worker(s) responding',
            'worker_count': worker_count,
            'active_tasks': active_tasks,
            'workers': list(ping.keys()),
        }
    except Exception as e:
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.DEGRADED,
            'latency_ms': round(latency_ms, 2),
            'message': f'Celery check failed: {str(e)[:100]}',
            'worker_count': 0,
            'active_tasks': 0,
        }


def check_libreoffice() -> Dict[str, Any]:
    """Check LibreOffice service availability"""
    import requests
    start = time.time()
    libreoffice_url = os.getenv('LIBREOFFICE_URL', 'http://localhost:8000')

    try:
        response = requests.get(
            f'{libreoffice_url}/api/v1/health',
            timeout=5,
        )
        latency_ms = (time.time() - start) * 1000

        if response.status_code == 200:
            data = response.json()
            return {
                'status': HealthStatus.HEALTHY,
                'latency_ms': round(latency_ms, 2),
                'message': 'LibreOffice service responding',
                'version': data.get('version', 'unknown'),
            }
        else:
            return {
                'status': HealthStatus.UNHEALTHY,
                'latency_ms': round(latency_ms, 2),
                'message': f'LibreOffice returned {response.status_code}',
            }
    except requests.exceptions.ConnectionError:
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.UNHEALTHY,
            'latency_ms': round(latency_ms, 2),
            'message': 'LibreOffice service unreachable',
        }
    except Exception as e:
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.DEGRADED,
            'latency_ms': round(latency_ms, 2),
            'message': str(e)[:200],
        }


def check_storage() -> Dict[str, Any]:
    """Check Supabase storage connectivity"""
    start = time.time()
    try:
        from apps.files.storage import SupabaseStorageService
        storage = SupabaseStorageService()
        # Try to list buckets as a connectivity check
        buckets = storage.client.storage.list_buckets()
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.HEALTHY,
            'latency_ms': round(latency_ms, 2),
            'message': 'Storage responding',
            'bucket_count': len(buckets) if buckets else 0,
        }
    except Exception as e:
        latency_ms = (time.time() - start) * 1000
        return {
            'status': HealthStatus.DEGRADED,
            'latency_ms': round(latency_ms, 2),
            'message': str(e)[:200],
        }


def check_disk_space() -> Dict[str, Any]:
    """Check disk space availability"""
    try:
        import shutil
        total, used, free = shutil.disk_usage('/')
        usage_pct = round((used / total) * 100, 2)

        if usage_pct > 95:
            status = HealthStatus.UNHEALTHY
        elif usage_pct > 85:
            status = HealthStatus.DEGRADED
        else:
            status = HealthStatus.HEALTHY

        return {
            'status': status,
            'total_bytes': total,
            'used_bytes': used,
            'free_bytes': free,
            'usage_pct': usage_pct,
            'message': f'{usage_pct}% disk used',
        }
    except Exception as e:
        return {
            'status': HealthStatus.DEGRADED,
            'message': str(e)[:200],
        }


def check_memory() -> Dict[str, Any]:
    """Check system memory usage"""
    try:
        # Try psutil first
        import psutil
        mem = psutil.virtual_memory()
        return {
            'status': HealthStatus.HEALTHY if mem.percent < 85 else HealthStatus.DEGRADED,
            'total_bytes': mem.total,
            'available_bytes': mem.available,
            'used_bytes': mem.used,
            'usage_pct': mem.percent,
            'message': f'{mem.percent}% memory used',
        }
    except ImportError:
        # Fallback: read /proc/meminfo on Linux
        try:
            with open('/proc/meminfo', 'r') as f:
                lines = f.readlines()
            mem_info = {}
            for line in lines:
                parts = line.split(':')
                if len(parts) == 2:
                    key = parts[0].strip()
                    val = parts[1].strip().split()[0]
                    mem_info[key] = int(val) * 1024  # Convert kB to bytes

            total = mem_info.get('MemTotal', 0)
            available = mem_info.get('MemAvailable', 0)
            used = total - available
            usage_pct = round((used / total) * 100, 2) if total > 0 else 0

            return {
                'status': HealthStatus.HEALTHY if usage_pct < 85 else HealthStatus.DEGRADED,
                'total_bytes': total,
                'available_bytes': available,
                'used_bytes': used,
                'usage_pct': usage_pct,
                'message': f'{usage_pct}% memory used',
            }
        except Exception:
            return {
                'status': HealthStatus.HEALTHY,
                'message': 'Memory check not available',
            }


def get_deep_health() -> Dict[str, Any]:
    """
    Run all health checks and return comprehensive status.
    Used by GET /api/health/deep/
    """
    checks = {
        'database': check_database(),
        'redis': check_redis(),
        'celery': check_celery(),
        'libreoffice': check_libreoffice(),
        'storage': check_storage(),
        'disk': check_disk_space(),
        'memory': check_memory(),
    }

    # Determine overall status
    statuses = [c['status'] for c in checks.values()]
    if HealthStatus.UNHEALTHY in statuses:
        overall = HealthStatus.UNHEALTHY
    elif HealthStatus.DEGRADED in statuses:
        overall = HealthStatus.DEGRADED
    else:
        overall = HealthStatus.HEALTHY

    return {
        'status': overall,
        'service': 'pdfworld-api',
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'checks': checks,
    }


def get_readiness() -> Dict[str, Any]:
    """
    Check if the service is ready to accept traffic.
    Critical dependencies: Database, Redis
    """
    db = check_database()
    redis_check = check_redis()

    ready = db['status'] != HealthStatus.UNHEALTHY and redis_check['status'] != HealthStatus.UNHEALTHY

    return {
        'status': 'ready' if ready else 'not_ready',
        'checks': {
            'database': db,
            'redis': redis_check,
        },
    }


def get_liveness() -> Dict[str, Any]:
    """
    Check if the application process is alive.
    Only checks that the process itself is functioning.
    """
    return {
        'status': HealthStatus.HEALTHY,
        'service': 'pdfworld-api',
        'message': 'Process alive',
        'timestamp': datetime.now(timezone.utc).isoformat(),
    }
