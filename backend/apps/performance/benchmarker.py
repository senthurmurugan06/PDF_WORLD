"""
PDFWorld Performance App - Benchmarker

Core benchmarking utilities for measuring API, conversion, queue, and system performance.
Provides context managers, percentile calculation, and snapshot recording.
"""

import time
import statistics
import logging
import os
import tempfile
from contextlib import contextmanager
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, field

logger = logging.getLogger('performance')


@dataclass
class BenchmarkResult:
    """Result of a benchmark run"""
    name: str
    metric_type: str
    latencies_ms: List[float] = field(default_factory=list)
    errors: int = 0
    total: int = 0
    start_time: float = 0
    end_time: float = 0
    metadata: Dict[str, Any] = field(default_factory=dict)

    @property
    def duration_seconds(self):
        return self.end_time - self.start_time

    @property
    def throughput_per_second(self):
        if self.duration_seconds > 0:
            return self.total / self.duration_seconds
        return 0

    @property
    def error_rate(self):
        if self.total > 0:
            return self.errors / self.total
        return 0

    def percentile(self, p: float) -> float:
        """Calculate percentile from latencies"""
        if not self.latencies_ms:
            return 0
        sorted_data = sorted(self.latencies_ms)
        index = int(len(sorted_data) * p / 100)
        index = min(index, len(sorted_data) - 1)
        return sorted_data[index]

    @property
    def p50(self):
        return self.percentile(50)

    @property
    def p95(self):
        return self.percentile(95)

    @property
    def p99(self):
        return self.percentile(99)

    @property
    def avg(self):
        if self.latencies_ms:
            return statistics.mean(self.latencies_ms)
        return 0

    @property
    def max_latency(self):
        return max(self.latencies_ms) if self.latencies_ms else 0

    @property
    def min_latency(self):
        return min(self.latencies_ms) if self.latencies_ms else 0

    def to_dict(self) -> dict:
        return {
            'name': self.name,
            'metric_type': self.metric_type,
            'total': self.total,
            'errors': self.errors,
            'error_rate': round(self.error_rate, 4),
            'throughput_per_second': round(self.throughput_per_second, 2),
            'duration_seconds': round(self.duration_seconds, 3),
            'latency': {
                'p50_ms': round(self.p50, 2),
                'p95_ms': round(self.p95, 2),
                'p99_ms': round(self.p99, 2),
                'avg_ms': round(self.avg, 2),
                'max_ms': round(self.max_latency, 2),
                'min_ms': round(self.min_latency, 2),
            },
            'metadata': self.metadata,
        }


class Benchmarker:
    """Core benchmarking engine"""

    def __init__(self):
        self._results: Dict[str, BenchmarkResult] = {}

    @contextmanager
    def measure(self, name: str, metric_type: str = 'general', **metadata):
        """
        Context manager to measure operation latency.

        Usage:
            benchmarker = Benchmarker()
            with benchmarker.measure('api_login', 'api_latency'):
                response = client.post('/api/auth/login/', ...)
        """
        result = BenchmarkResult(
            name=name,
            metric_type=metric_type,
            start_time=time.time(),
            metadata=metadata,
        )
        try:
            yield result
        except Exception as e:
            result.errors += 1
            result.metadata['exception'] = str(e)
            raise
        finally:
            result.end_time = time.time()
            elapsed_ms = (result.end_time - result.start_time) * 1000
            result.latencies_ms.append(elapsed_ms)
            result.total += 1
            if name not in self._results:
                self._results[name] = result
            else:
                existing = self._results[name]
                existing.latencies_ms.extend(result.latencies_ms)
                existing.errors += result.errors
                existing.total += result.total
                existing.end_time = result.end_time

    def record_latency(self, name: str, latency_ms: float, metric_type: str = 'general', **metadata):
        """Record a single latency measurement"""
        if name not in self._results:
            self._results[name] = BenchmarkResult(
                name=name,
                metric_type=metric_type,
                metadata=metadata,
            )
        self._results[name].latencies_ms.append(latency_ms)
        self._results[name].total += 1

    def record_success(self, name: str):
        """Record a successful operation"""
        if name in self._results:
            self._results[name].total += 1

    def record_error(self, name: str):
        """Record a failed operation"""
        if name in self._results:
            self._results[name].errors += 1

    def get_result(self, name: str) -> Optional[BenchmarkResult]:
        """Get benchmark result by name"""
        return self._results.get(name)

    def get_all_results(self) -> Dict[str, BenchmarkResult]:
        """Get all benchmark results"""
        return self._results.copy()

    def clear(self):
        """Clear all results"""
        self._results.clear()

    def save_snapshot(self, name: str, metric_type: str, environment: str = 'development'):
        """Save a benchmark result as a performance snapshot"""
        from .models import PerformanceSnapshot

        result = self._results.get(name)
        if not result:
            return None

        snapshot = PerformanceSnapshot(
            metric_type=metric_type,
            name=name,
            environment=environment,
            p50_ms=result.p50,
            p95_ms=result.p95,
            p99_ms=result.p99,
            avg_ms=result.avg,
            max_ms=result.max_latency,
            min_ms=result.min_latency,
            throughput_per_second=result.throughput_per_second,
            total_requests=result.total,
            total_errors=result.errors,
            error_rate=result.error_rate,
            details=result.to_dict(),
        )
        snapshot.save()
        return snapshot


def get_system_resources() -> Dict[str, Any]:
    """Get current system resource usage"""
    resources = {
        'cpu_percent': 0,
        'memory_percent': 0,
        'memory_used_mb': 0,
        'memory_total_mb': 0,
        'disk_free_gb': 0,
        'disk_total_gb': 0,
    }

    try:
        import psutil
        proc = psutil.Process(os.getpid())
        mem = proc.memory_info()
        resources['cpu_percent'] = proc.cpu_percent(interval=0.1)
        resources['memory_used_mb'] = mem.rss / (1024 * 1024)
        resources['memory_total_mb'] = psutil.virtual_memory().total / (1024 * 1024)
        resources['memory_percent'] = psutil.virtual_memory().percent

        disk = psutil.disk_usage('/')
        resources['disk_free_gb'] = disk.free / (1024 * 1024 * 1024)
        resources['disk_total_gb'] = disk.total / (1024 * 1024 * 1024)
    except ImportError:
        import resource
        resources['memory_used_mb'] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024

    return resources


def get_redis_stats() -> Dict[str, Any]:
    """Get Redis performance statistics"""
    try:
        import redis as redis_lib
        from django.conf import settings
        url = getattr(settings, 'REDIS_URL', 'redis://127.0.0.1:6379/0')
        client = redis_lib.from_url(url, socket_timeout=5)

        info = client.info()
        return {
            'connected_clients': info.get('connected_clients', 0),
            'used_memory_mb': info.get('used_memory', 0) / (1024 * 1024),
            'total_commands_processed': info.get('total_commands_processed', 0),
            'instantaneous_ops_per_sec': info.get('instantaneous_ops_per_sec', 0),
            'keyspace_hits': info.get('keyspace_hits', 0),
            'keyspace_misses': info.get('keyspace_misses', 0),
            'hit_rate': (
                info.get('keyspace_hits', 0) /
                max(1, info.get('keyspace_hits', 0) + info.get('keyspace_misses', 0))
            ),
        }
    except Exception as e:
        return {'error': str(e)}


def get_database_stats() -> Dict[str, Any]:
    """Get database connection and query statistics"""
    try:
        from django.db import connection
        cursor = connection.cursor()
        cursor.execute("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()")
        active_connections = cursor.fetchone()[0]

        cursor.execute(
            "SELECT count(*) FROM pg_stat_activity WHERE state = 'active' AND datname = current_database()"
        )
        active_queries = cursor.fetchone()[0]

        return {
            'active_connections': active_connections,
            'active_queries': active_queries,
        }
    except Exception as e:
        return {'error': str(e)}


def measure_api_endpoint(view_func, client, method='get', path='/', data=None,
                         auth_header=None, iterations=100):
    """
    Benchmark a Django view function.

    Args:
        view_func: The view function (not used directly, we use client)
        client: Django test client
        method: HTTP method (get, post, etc.)
        path: URL path
        data: Request data
        auth_header: Authorization header
        iterations: Number of iterations

    Returns:
        BenchmarkResult
    """
    result = BenchmarkResult(
        name=f'api_{method}_{path}',
        metric_type='api_latency',
        start_time=time.time(),
    )

    for _ in range(iterations):
        start = time.time()
        try:
            kwargs = {'path': path}
            if data:
                kwargs['data'] = data
                kwargs['format'] = 'json'
            if auth_header:
                kwargs['HTTP_AUTHORIZATION'] = auth_header

            response = getattr(client, method)(**kwargs)
            latency = (time.time() - start) * 1000
            result.latencies_ms.append(latency)
            result.total += 1

            if response.status_code >= 400:
                result.errors += 1
        except Exception as e:
            result.errors += 1
            result.metadata['last_error'] = str(e)

    result.end_time = time.time()
    return result
