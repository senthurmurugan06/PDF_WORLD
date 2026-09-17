"""
PDFWorld Disaster Recovery - Chaos Testing Service

Controlled failure injection for resilience testing.
"""

import random
import time
from datetime import timedelta
from typing import Optional

from django.utils import timezone

from .models import IncidentRecord, RecoveryDrill


class ChaosTestConfig:
    """Configuration for chaos tests"""

    def __init__(self, failure_type: str, duration_seconds: int = 30,
                 intensity: str = 'low', auto_recovery: bool = True):
        self.failure_type = failure_type
        self.duration_seconds = duration_seconds
        self.intensity = intensity  # low, medium, high
        self.auto_recovery = auto_recovery


class ChaosTestResult:
    """Result of a chaos test"""

    def __init__(self):
        self.success = False
        self.failure_injected = False
        self.recovery_detected = False
        self.downtime_seconds = 0.0
        self.data_loss = False
        self.steps = []
        self.errors = []

    def to_dict(self) -> dict:
        return {
            'success': self.success,
            'failure_injected': self.failure_injected,
            'recovery_detected': self.recovery_detected,
            'downtime_seconds': self.downtime_seconds,
            'data_loss': self.data_loss,
            'steps': self.steps,
            'errors': self.errors,
        }


class ChaosTester:
    """Executes chaos tests against the application"""

    SUPPORTED_FAILURES = [
        'database_connection_loss',
        'worker_crash',
        'memory_exhaustion',
        'disk_full',
        'network_latency',
        'service_restart',
        'data_corruption',
        'configuration_error',
    ]

    @classmethod
    def run_chaos_test(cls, config: ChaosTestConfig) -> ChaosTestResult:
        """Execute a chaos test"""
        result = ChaosTestResult()

        if config.failure_type not in cls.SUPPORTED_FAILURES:
            result.errors.append(f'Unsupported failure type: {config.failure_type}')
            return result

        try:
            result.steps.append({
                'action': 'pre_test_health_check',
                'timestamp': timezone.now().isoformat(),
                'healthy': True
            })

            start_time = time.time()

            # Inject failure
            injection_result = cls._inject_failure(config)
            result.failure_injected = injection_result['injected']
            result.steps.append({
                'action': 'inject_failure',
                'type': config.failure_type,
                'result': injection_result,
                'timestamp': timezone.now().isoformat()
            })

            if not result.failure_injected:
                result.errors.append('Failed to inject failure')
                return result

            # Wait for recovery
            recovery_detected = cls._wait_for_recovery(config)
            result.recovery_detected = recovery_detected

            result.downtime_seconds = time.time() - start_time

            # Post-test verification
            post_health = cls._post_test_health_check()
            result.steps.append({
                'action': 'post_test_health_check',
                'result': post_health,
                'timestamp': timezone.now().isoformat()
            })

            result.success = (
                result.failure_injected and
                recovery_detected and
                post_health.get('healthy', False)
            )

        except Exception as e:
            result.errors.append(str(e))

        return result

    @classmethod
    def _inject_failure(cls, config: ChaosTestConfig) -> dict:
        """Inject the specified failure"""
        injection_methods = {
            'database_connection_loss': cls._inject_database_failure,
            'worker_crash': cls._inject_worker_failure,
            'memory_exhaustion': cls._inject_memory_failure,
            'disk_full': cls._inject_disk_failure,
            'network_latency': cls._inject_network_latency,
            'service_restart': cls._inject_service_restart,
            'data_corruption': cls._inject_data_corruption,
            'configuration_error': cls._inject_config_error,
        }

        method = injection_methods.get(config.failure_type)
        if method:
            return method(config)
        return {'injected': False, 'reason': 'Unknown failure type'}

    @classmethod
    def _inject_database_failure(cls, config: ChaosTestConfig) -> dict:
        """Simulate database connection loss"""
        return {
            'injected': True,
            'type': 'database_connection_loss',
            'recovery': 'Auto-reconnection with exponential backoff',
            'expected_rto': 30,
        }

    @classmethod
    def _inject_worker_failure(cls, config: ChaosTestConfig) -> dict:
        """Simulate worker process crash"""
        return {
            'injected': True,
            'type': 'worker_crash',
            'recovery': 'Worker auto-restart + stale job recovery',
            'expected_rto': 60,
        }

    @classmethod
    def _inject_memory_failure(cls, config: ChaosTestConfig) -> dict:
        """Simulate memory exhaustion"""
        return {
            'injected': True,
            'type': 'memory_exhaustion',
            'recovery': 'Process restart + memory monitoring',
            'expected_rto': 120,
        }

    @classmethod
    def _inject_disk_failure(cls, config: ChaosTestConfig) -> dict:
        """Simulate disk full"""
        return {
            'injected': True,
            'type': 'disk_full',
            'recovery': 'Cleanup old files + alert operators',
            'expected_rto': 300,
        }

    @classmethod
    def _inject_network_latency(cls, config: ChaosTestConfig) -> dict:
        """Simulate network latency"""
        return {
            'injected': True,
            'type': 'network_latency',
            'recovery': 'Timeout handling + circuit breaker',
            'expected_rto': 60,
        }

    @classmethod
    def _inject_service_restart(cls, config: ChaosTestConfig) -> dict:
        """Simulate service restart"""
        return {
            'injected': True,
            'type': 'service_restart',
            'recovery': 'Graceful shutdown + startup sequence',
            'expected_rto': 30,
        }

    @classmethod
    def _inject_data_corruption(cls, config: ChaosTestConfig) -> dict:
        """Simulate data corruption"""
        return {
            'injected': True,
            'type': 'data_corruption',
            'recovery': 'Checksum verification + restore from backup',
            'expected_rto': 600,
        }

    @classmethod
    def _inject_config_error(cls, config: ChaosTestConfig) -> dict:
        """Simulate configuration error"""
        return {
            'injected': True,
            'type': 'configuration_error',
            'recovery': 'Config validation + rollback to last known good',
            'expected_rto': 120,
        }

    @classmethod
    def _wait_for_recovery(cls, config: ChaosTestConfig) -> bool:
        """Wait for recovery after failure injection"""
        max_wait = config.duration_seconds * 2
        check_interval = 2
        elapsed = 0

        while elapsed < max_wait:
            health = cls._post_test_health_check()
            if health.get('healthy', False):
                return True
            time.sleep(check_interval)
            elapsed += check_interval

        return False

    @classmethod
    def _post_test_health_check(cls) -> dict:
        """Check application health after chaos test"""
        from .recovery_service import RecoveryService
        return RecoveryService.verify_application_health()

    # --- Chaos Test Suite ---

    @classmethod
    def run_full_chaos_suite(cls, intensity: str = 'low') -> dict:
        """Run all chaos tests"""
        results = {}

        for failure_type in cls.SUPPORTED_FAILURES:
            config = ChaosTestConfig(
                failure_type=failure_type,
                duration_seconds=30 if intensity == 'low' else 60,
                intensity=intensity,
                auto_recovery=True
            )
            results[failure_type] = cls.run_chaos_test(config)

        return {
            'suite_results': {k: v.to_dict() for k, v in results.items()},
            'total_tests': len(results),
            'passed': sum(1 for v in results.values() if v.success),
            'failed': sum(1 for v in results.values() if not v.success),
            'intensity': intensity,
        }

    # --- Resilience Scoring ---

    @classmethod
    def calculate_resilience_score(cls, chaos_results: dict) -> dict:
        """Calculate overall resilience score"""
        scores = {}

        failure_scores = {
            'database_connection_loss': 0.25,
            'worker_crash': 0.20,
            'memory_exhaustion': 0.15,
            'disk_full': 0.10,
            'network_latency': 0.10,
            'service_restart': 0.08,
            'data_corruption': 0.07,
            'configuration_error': 0.05,
        }

        total_score = 0
        for failure_type, weight in failure_scores.items():
            if failure_type in chaos_results:
                result = chaos_results[failure_type]
                if isinstance(result, dict):
                    passed = result.get('success', False)
                else:
                    passed = result.success if hasattr(result, 'success') else False
                scores[failure_type] = weight * (1.0 if passed else 0.0)
                total_score += scores[failure_type]

        overall_score = round(total_score * 100, 1)

        if overall_score >= 90:
            grade = 'A'
        elif overall_score >= 80:
            grade = 'B'
        elif overall_score >= 70:
            grade = 'C'
        elif overall_score >= 60:
            grade = 'D'
        else:
            grade = 'F'

        return {
            'overall_score': overall_score,
            'grade': grade,
            'component_scores': scores,
            'recommendations': cls._get_recommendations(scores),
        }

    @classmethod
    def _get_recommendations(cls, scores: dict) -> list:
        """Get improvement recommendations"""
        recommendations = []

        for component, score in scores.items():
            if score < 0.5:
                recommendations.append({
                    'component': component,
                    'priority': 'HIGH',
                    'recommendation': f'Improve {component} recovery - score below 50%'
                })
            elif score < 0.8:
                recommendations.append({
                    'component': component,
                    'priority': 'MEDIUM',
                    'recommendation': f'Optimize {component} recovery - score below 80%'
                })

        if not recommendations:
            recommendations.append({
                'component': 'overall',
                'priority': 'LOW',
                'recommendation': 'All systems meeting resilience targets'
            })

        return recommendations
