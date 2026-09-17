"""
PDFWorld Operations - Graceful Degradation

Circuit breaker pattern and graceful degradation for dependencies.
"""

import time
import logging
from enum import Enum
from typing import Callable, Any, Optional, Dict
from functools import wraps
from threading import Lock

logger = logging.getLogger('operations')


class CircuitState(Enum):
    CLOSED = 'closed'       # Normal operation
    OPEN = 'open'           # Failing, reject calls
    HALF_OPEN = 'half_open' # Testing if service recovered


class CircuitBreaker:
    """Circuit breaker for dependency protection"""
    
    def __init__(self, name: str, failure_threshold: int = 5,
                 recovery_timeout: int = 60, half_open_max: int = 3):
        self.name = name
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.half_open_max = half_open_max
        
        self._state = CircuitState.CLOSED
        self._failure_count = 0
        self._success_count = 0
        self._last_failure_time = 0
        self._lock = Lock()
    
    @property
    def state(self) -> CircuitState:
        with self._lock:
            if self._state == CircuitState.OPEN:
                if time.time() - self._last_failure_time >= self.recovery_timeout:
                    self._state = CircuitState.HALF_OPEN
                    self._success_count = 0
            return self._state
    
    def record_success(self):
        with self._lock:
            if self._state == CircuitState.HALF_OPEN:
                self._success_count += 1
                if self._success_count >= self.half_open_max:
                    self._state = CircuitState.CLOSED
                    self._failure_count = 0
                    logger.info(f'Circuit breaker {self.name}: CLOSED (recovered)')
            elif self._state == CircuitState.CLOSED:
                self._failure_count = 0
    
    def record_failure(self):
        with self._lock:
            self._failure_count += 1
            self._last_failure_time = time.time()
            if self._failure_count >= self.failure_threshold:
                if self._state != CircuitState.OPEN:
                    self._state = CircuitState.OPEN
                    logger.warning(f'Circuit breaker {self.name}: OPEN (failures={self._failure_count})')
    
    def allow_request(self) -> bool:
        state = self.state
        if state == CircuitState.CLOSED:
            return True
        if state == CircuitState.HALF_OPEN:
            return True
        return False
    
    def get_status(self) -> Dict[str, Any]:
        return {
            'name': self.name,
            'state': self.state.value,
            'failure_count': self._failure_count,
            'failure_threshold': self.failure_threshold,
            'recovery_timeout': self.recovery_timeout,
        }
    
    def reset(self):
        with self._lock:
            self._state = CircuitState.CLOSED
            self._failure_count = 0
            self._success_count = 0


class CircuitBreakerRegistry:
    """Registry of all circuit breakers"""
    
    def __init__(self):
        self._breakers: Dict[str, CircuitBreaker] = {}
        self._lock = Lock()
    
    def get_or_create(self, name: str, **kwargs) -> CircuitBreaker:
        with self._lock:
            if name not in self._breakers:
                self._breakers[name] = CircuitBreaker(name, **kwargs)
            return self._breakers[name]
    
    def get_all_status(self) -> Dict[str, Dict]:
        return {name: b.get_status() for name, b in self._breakers.items()}
    
    def reset_all(self):
        for b in self._breakers.values():
            b.reset()


circuit_registry = CircuitBreakerRegistry()


def circuit_protected(service_name: str, fallback: Any = None, **breaker_kwargs):
    """Decorator to protect a function with a circuit breaker"""
    def decorator(func: Callable) -> Callable:
        breaker = circuit_registry.get_or_create(service_name, **breaker_kwargs)
        
        @wraps(func)
        def wrapper(*args, **kwargs):
            if not breaker.allow_request():
                logger.warning(f'Circuit breaker OPEN for {service_name}, using fallback')
                if callable(fallback):
                    return fallback(*args, **kwargs)
                return fallback
            
            try:
                result = func(*args, **kwargs)
                breaker.record_success()
                return result
            except Exception as e:
                breaker.record_failure()
                raise
        
        return wrapper
    return decorator


# Default circuit breakers for known services
def get_default_breakers():
    """Create default circuit breakers for PDFWorld services"""
    return {
        'database': circuit_registry.get_or_create('database', failure_threshold=5, recovery_timeout=30),
        'redis': circuit_registry.get_or_create('redis', failure_threshold=3, recovery_timeout=30),
        'celery': circuit_registry.get_or_create('celery', failure_threshold=3, recovery_timeout=60),
        'libreoffice': circuit_registry.get_or_create('libreoffice', failure_threshold=3, recovery_timeout=120),
        'storage': circuit_registry.get_or_create('storage', failure_threshold=3, recovery_timeout=60),
        'billing': circuit_registry.get_or_create('billing', failure_threshold=3, recovery_timeout=120),
    }
