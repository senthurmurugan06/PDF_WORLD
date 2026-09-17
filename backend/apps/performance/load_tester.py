"""
PDFWorld Performance App - Load Tester

Repeatable load testing framework supporting concurrent users, RPS control,
job submission, and failure thresholds.
"""

import time
import threading
import logging
import statistics
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Any

from .models import LoadTestResult

logger = logging.getLogger('performance')


@dataclass
class LoadTestConfig:
    """Configuration for a load test"""
    test_type: str = 'light'
    concurrent_users: int = 10
    duration_seconds: float = 60
    ramp_up_seconds: float = 5
    requests_per_second: Optional[float] = None
    target_success_rate: float = 0.95
    environment: str = 'development'


@dataclass
class RequestResult:
    """Result of a single request"""
    success: bool
    latency_ms: float
    status_code: int = 0
    error: str = ''
    timestamp: float = 0
    bytes_sent: int = 0
    bytes_received: int = 0


@dataclass
class WorkerResult:
    """Result aggregation from a worker thread"""
    user_id: int
    requests: List[RequestResult] = field(default_factory=list)
    start_time: float = 0
    end_time: float = 0

    @property
    def total_requests(self):
        return len(self.requests)

    @property
    def successful_requests(self):
        return sum(1 for r in self.requests if r.success)

    @property
    def failed_requests(self):
        return sum(1 for r in self.requests if not r.success)

    @property
    def avg_latency_ms(self):
        latencies = [r.latency_ms for r in self.requests]
        return statistics.mean(latencies) if latencies else 0

    @property
    def p95_latency_ms(self):
        latencies = sorted([r.latency_ms for r in self.requests])
        if not latencies:
            return 0
        idx = int(len(latencies) * 0.95)
        return latencies[min(idx, len(latencies) - 1)]


class LoadTester:
    """
    Load testing framework.

    Supports:
    - Concurrent users with configurable ramp-up
    - RPS limiting
    - Success rate thresholds
    - Detailed latency tracking
    - Error breakdown
    """

    def __init__(self, config: LoadTestConfig):
        self.config = config
        self._stop_event = threading.Event()
        self._results_lock = threading.Lock()

    def run(self, request_func: Callable[[int], RequestResult]) -> LoadTestResult:
        """
        Execute load test.

        Args:
            request_func: Function that takes user_id and returns RequestResult

        Returns:
            LoadTestResult with aggregated metrics
        """
        logger.info(f'Starting load test: {self.config.test_type} '
                     f'({self.config.concurrent_users} users, '
                     f'{self.config.duration_seconds}s)')

        all_results: List[WorkerResult] = []
        start_time = time.time()

        with ThreadPoolExecutor(max_workers=self.config.concurrent_users) as executor:
            futures = {}
            for user_id in range(self.config.concurrent_users):
                # Ramp-up delay
                delay = (user_id / self.config.concurrent_users) * self.config.ramp_up_seconds
                future = executor.submit(
                    self._worker_loop, user_id, request_func, delay
                )
                futures[future] = user_id

            # Wait for all workers or timeout
            for future in as_completed(futures, timeout=self.config.duration_seconds + 30):
                try:
                    worker_result = future.result(timeout=5)
                    all_results.append(worker_result)
                except Exception as e:
                    logger.error(f'Worker {futures[future]} failed: {e}')

        self._stop_event.set()
        total_duration = time.time() - start_time

        # Aggregate results
        return self._aggregate_results(all_results, total_duration)

    def _worker_loop(self, user_id: int, request_func: Callable, delay: float) -> WorkerResult:
        """Worker loop for a single simulated user"""
        worker = WorkerResult(user_id=user_id, start_time=time.time())

        # Ramp-up delay
        if delay > 0:
            time.sleep(delay)

        request_interval = 1.0 / self.config.requests_per_second if self.config.requests_per_second else 0

        while not self._stop_event.is_set():
            if time.time() - worker.start_time >= self.config.duration_seconds:
                break

            result = request_func(user_id)
            result.timestamp = time.time()
            worker.requests.append(result)

            # Rate limiting
            if request_interval > 0:
                elapsed = time.time() - (worker.start_time + delay + len(worker.requests) * request_interval)
                sleep_time = request_interval - elapsed
                if sleep_time > 0:
                    time.sleep(min(sleep_time, 0.1))

        worker.end_time = time.time()
        return worker

    def _aggregate_results(self, workers: List[WorkerResult], duration: float) -> LoadTestResult:
        """Aggregate worker results into a single LoadTestResult"""
        all_requests = []
        for w in workers:
            all_requests.extend(w.requests)

        total = len(all_requests)
        successful = sum(1 for r in all_requests if r.success)
        failed = total - successful

        latencies = [r.latency_ms for r in all_requests]
        latencies.sort()

        # Error breakdown
        error_breakdown = {}
        for r in all_requests:
            if not r.success:
                key = r.error or f'status_{r.status_code}'
                error_breakdown[key] = error_breakdown.get(key, 0) + 1

        # Percentiles
        def percentile(data, p):
            if not data:
                return 0
            idx = int(len(data) * p / 100)
            return data[min(idx, len(data) - 1)]

        total_bytes_sent = sum(r.bytes_sent for r in all_requests)
        total_bytes_received = sum(r.bytes_received for r in all_requests)

        result = LoadTestResult(
            test_type=self.config.test_type,
            environment=self.config.environment,
            concurrent_users=self.config.concurrent_users,
            duration_seconds=duration,
            requests_per_second=self.config.requests_per_second,
            total_requests=total,
            successful_requests=successful,
            failed_requests=failed,
            success_rate=successful / total if total > 0 else 0,
            avg_latency_ms=statistics.mean(latencies) if latencies else 0,
            p50_latency_ms=percentile(latencies, 50),
            p95_latency_ms=percentile(latencies, 95),
            p99_latency_ms=percentile(latencies, 99),
            max_latency_ms=max(latencies) if latencies else 0,
            requests_per_second_actual=total / duration if duration > 0 else 0,
            bytes_sent=total_bytes_sent,
            bytes_received=total_bytes_received,
            error_breakdown=error_breakdown,
            passed=(successful / total if total > 0 else 0) >= self.config.target_success_rate,
        )

        result.save()
        logger.info(
            f'Load test complete: {total} requests, '
            f'{result.success_rate:.1%} success, '
            f'p95={result.p95_latency_ms:.0f}ms'
        )
        return result


def create_api_request_func(client, method='get', path='/', auth_header=None,
                             data=None):
    """Create a request function for load testing with Django test client"""
    def request_func(user_id: int) -> RequestResult:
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

            return RequestResult(
                success=response.status_code < 400,
                latency_ms=latency,
                status_code=response.status_code,
                bytes_sent=len(data) if data else 0,
                bytes_received=len(response.content) if hasattr(response, 'content') else 0,
            )
        except Exception as e:
            latency = (time.time() - start) * 1000
            return RequestResult(
                success=False,
                latency_ms=latency,
                error=str(e),
            )

    return request_func


def create_job_submit_func(client, job_service, user_factory, format_type='WORD_TO_PDF'):
    """Create a job submission function for load testing"""
    def request_func(user_id: int) -> RequestResult:
        start = time.time()
        try:
            user = user_factory(user_id)
            job = job_service.create_job(
                user=user,
                job_type=format_type,
                file_id=f'load-test-{user_id}-{int(time.time())}',
                original_filename=f'test_{user_id}.docx',
                input_format='docx',
                file_size=1024 * 100,
            )
            latency = (time.time() - start) * 1000
            return RequestResult(
                success=True,
                latency_ms=latency,
                status_code=201,
            )
        except Exception as e:
            latency = (time.time() - start) * 1000
            return RequestResult(
                success=False,
                latency_ms=latency,
                error=str(e),
            )

    return request_func
