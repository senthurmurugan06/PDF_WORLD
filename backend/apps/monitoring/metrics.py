"""
PDFWorld Monitoring - Metrics Collector

In-memory metrics collection for Prometheus export and admin dashboard.
Thread-safe counter/histogram/gauge implementation.
"""

import time
import threading
import os
import logging
from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, List, Optional

logger = logging.getLogger('monitoring')


class MetricsCollector:
    """
    Thread-safe in-memory metrics collector.
    
    Collects counters, histograms, and gauges for:
    - API requests
    - Conversions
    - Job lifecycle
    - Error rates
    - Latency
    - System resources
    """

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._initialized = False
            return cls._instance

    def __init__(self):
        if self._initialized:
            return
        self._initialized = True

        # Counters
        self._counters: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
        # Histograms (buckets: count, sum)
        self._histograms: Dict[str, Dict] = defaultdict(lambda: {'count': 0, 'sum': 0, 'buckets': defaultdict(int)})
        # Gauges
        self._gauges: Dict[str, float] = {}
        # Labels
        self._labeled_counters: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))

        self._start_time = time.time()

    # -----------------------------------------------------------
    # Counter Operations
    # -----------------------------------------------------------

    def increment(self, name: str, value: int = 1, **labels):
        """Increment a counter"""
        key = self._make_key(name, labels)
        self._counters[name][key] += value

    def decrement(self, name: str, value: int = 1, **labels):
        """Decrement a counter"""
        key = self._make_key(name, labels)
        self._counters[name][key] -= value

    # -----------------------------------------------------------
    # Histogram Operations
    # -----------------------------------------------------------

    def observe(self, name: str, value: float, **labels):
        """Record a histogram observation"""
        key = self._make_key(name, labels)
        hist = self._histograms[key]
        hist['count'] += 1
        hist['sum'] += value
        # Bucket boundaries: 10ms, 50ms, 100ms, 250ms, 500ms, 1s, 2.5s, 5s, 10s, 30s, 60s
        for bucket in [0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0, 30.0, 60.0]:
            if value <= bucket:
                hist['buckets'][bucket] += 1

    # -----------------------------------------------------------
    # Gauge Operations
    # -----------------------------------------------------------

    def set_gauge(self, name: str, value: float):
        """Set a gauge value"""
        self._gauges[name] = value

    def get_gauge(self, name: str, default: float = 0) -> float:
        """Get a gauge value"""
        return self._gauges.get(name, default)

    # -----------------------------------------------------------
    # Query Operations
    # -----------------------------------------------------------

    def get_counter(self, name: str) -> int:
        """Get total counter value"""
        return sum(self._counters.get(name, {}).values())

    def get_counter_by_label(self, name: str, label: str) -> Dict[str, int]:
        """Get counter values broken down by label"""
        result = {}
        for key, value in self._counters.get(name, {}).items():
            if label in key:
                result[key] = value
        return result

    def get_histogram(self, name: str) -> Dict:
        """Get histogram summary"""
        return self._histograms.get(name, {'count': 0, 'sum': 0, 'buckets': {}})

    def get_all_metrics(self) -> Dict:
        """Get all collected metrics"""
        uptime = time.time() - self._start_time
        return {
            'uptime_seconds': uptime,
            'counters': dict(self._counters),
            'histograms': {k: {
                'count': v['count'],
                'sum': v['sum'],
                'avg': v['sum'] / v['count'] if v['count'] > 0 else 0,
                'buckets': dict(v['buckets']),
            } for k, v in self._histograms.items()},
            'gauges': dict(self._gauges),
        }

    def get_prometheus_format(self) -> str:
        """Export metrics in Prometheus text format"""
        lines = []
        lines.append('# HELP pdfworld_uptime_seconds Application uptime in seconds')
        lines.append('# TYPE pdfworld_uptime_seconds gauge')
        lines.append(f'pdfworld_uptime_seconds {time.time() - self._start_time:.2f}')

        # Counters
        for name, values in self._counters.items():
            safe_name = name.replace('.', '_').replace('-', '_')
            lines.append(f'# HELP pdfworld_{safe_name} Counter: {name}')
            lines.append(f'# TYPE pdfworld_{safe_name} counter')
            for key, value in values.items():
                labels = self._parse_key(key)
                label_str = self._format_labels(labels) if labels else ''
                lines.append(f'pdfworld_{safe_name}{label_str} {value}')

        # Gauges
        for name, value in self._gauges.items():
            safe_name = name.replace('.', '_').replace('-', '_')
            lines.append(f'# HELP pdfworld_{safe_name} Gauge: {name}')
            lines.append(f'# TYPE pdfworld_{safe_name} gauge')
            lines.append(f'pdfworld_{safe_name} {value}')

        # Histograms
        for key, hist in self._histograms.items():
            safe_name = key.replace('.', '_').replace('-', '_')
            lines.append(f'# HELP pdfworld_{safe_name} Histogram: {key}')
            lines.append(f'# TYPE pdfworld_{safe_name} histogram')
            lines.append(f'pdfworld_{safe_name}_count {hist["count"]}')
            lines.append(f'pdfworld_{safe_name}_sum {hist["sum"]:.4f}')

        return '\n'.join(lines)

    # -----------------------------------------------------------
    # Convenience Methods
    # -----------------------------------------------------------

    def record_api_request(self, method: str, endpoint: str, status: int, duration_ms: float):
        """Record an API request"""
        self.increment('api_requests_total', method=method, endpoint=endpoint, status=str(status))
        self.observe('api_request_duration_ms', duration_ms, method=method, endpoint=endpoint)
        if status >= 400:
            self.increment('api_errors_total', method=method, endpoint=endpoint, status=str(status))

    def record_conversion(self, job_type: str, status: str, duration_ms: float, engine: str = ''):
        """Record a conversion attempt"""
        self.increment('conversions_total', job_type=job_type, status=status)
        self.observe('conversion_duration_ms', duration_ms, job_type=job_type, engine=engine)
        if status == 'FAILED':
            self.increment('conversion_failures_total', job_type=job_type)

    def record_job_event(self, event: str, job_type: str = '', status: str = ''):
        """Record a job lifecycle event"""
        self.increment(f'jobs_{event}_total', job_type=job_type, status=status)

    def record_error(self, error_code: str, service: str = 'api'):
        """Record an error"""
        self.increment('errors_total', error_code=error_code, service=service)

    def record_queue_depth(self, queue: str, depth: int):
        """Record queue depth"""
        self.set_gauge(f'queue_depth_{queue}', depth)

    def record_worker_count(self, active: int, total: int):
        """Record worker counts"""
        self.set_gauge('celery_workers_active', active)
        self.set_gauge('celery_workers_total', total)

    # -----------------------------------------------------------
    # Internal Helpers
    # -----------------------------------------------------------

    def _make_key(self, name: str, labels: dict) -> str:
        """Create a key from name and labels"""
        if not labels:
            return name
        label_parts = [f'{k}={v}' for k, v in sorted(labels.items())]
        return f'{name}|{",".join(label_parts)}'

    def _parse_key(self, key: str) -> dict:
        """Parse key back into labels"""
        parts = key.split('|', 1)
        if len(parts) < 2:
            return {}
        labels = {}
        for pair in parts[1].split(','):
            k, v = pair.split('=', 1)
            labels[k] = v
        return labels

    def _format_labels(self, labels: dict) -> str:
        """Format labels for Prometheus"""
        if not labels:
            return ''
        label_pairs = [f'{k}="{v}"' for k, v in sorted(labels.items())]
        return '{' + ','.join(label_pairs) + '}'


# Global singleton
metrics = MetricsCollector()
