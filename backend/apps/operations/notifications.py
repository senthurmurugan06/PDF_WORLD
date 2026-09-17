"""
PDFWorld Operations - Notification Abstraction

Abstract notification framework supporting multiple providers.
Email, Slack, Discord, PagerDuty, Webhook providers.
"""

import abc
import json
import logging
from typing import Optional, Dict, Any, List
from datetime import datetime, timezone

logger = logging.getLogger('operations')


class NotificationProvider(abc.ABC):
    """Abstract base class for notification providers"""
    
    @abc.abstractmethod
    def send(self, title: str, message: str, severity: str = 'info',
             details: Optional[Dict[str, Any]] = None) -> bool:
        """Send notification. Returns True if successful."""
        pass
    
    @abc.abstractmethod
    def is_available(self) -> bool:
        """Check if provider is configured and available"""
        pass


class ConsoleNotificationProvider(NotificationProvider):
    """Log notifications to console (always available)"""
    
    def send(self, title, message, severity='info', details=None):
        log_fn = {
            'info': logger.info,
            'warning': logger.warning,
            'error': logger.error,
            'critical': logger.critical,
        }.get(severity, logger.info)
        log_fn(f'NOTIFICATION [{severity.upper()}] {title}: {message}')
        return True
    
    def is_available(self):
        return True


class WebhookNotificationProvider(NotificationProvider):
    """Send notifications via HTTP webhook"""
    
    def __init__(self, url: str, headers: Optional[Dict[str, str]] = None, timeout: int = 10):
        self.url = url
        self.headers = headers or {'Content-Type': 'application/json'}
        self.timeout = timeout
    
    def send(self, title, message, severity='info', details=None):
        import requests
        payload = {
            'title': title,
            'message': message,
            'severity': severity,
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'service': 'pdfworld',
            'details': details or {},
        }
        try:
            resp = requests.post(self.url, json=payload, headers=self.headers, timeout=self.timeout)
            resp.raise_for_status()
            return True
        except Exception as e:
            logger.error(f'Webhook notification failed: {e}')
            return False
    
    def is_available(self):
        return bool(self.url)


class SlackNotificationProvider(NotificationProvider):
    """Send notifications to Slack via webhook"""
    
    def __init__(self, webhook_url: str, channel: Optional[str] = None):
        self.webhook_url = webhook_url
        self.channel = channel
    
    def send(self, title, message, severity='info', details=None):
        import requests
        color_map = {'info': '#36a64f', 'warning': '#ff9900', 'error': '#ff0000', 'critical': '#cc0000'}
        payload = {
            'attachments': [{
                'color': color_map.get(severity, '#999'),
                'title': f'[{severity.upper()}] {title}',
                'text': message,
                'ts': int(datetime.now(timezone.utc).timestamp()),
                'fields': [{'title': k, 'value': str(v), 'short': True} for k, v in (details or {}).items()],
            }]
        }
        if self.channel:
            payload['channel'] = self.channel
        try:
            resp = requests.post(self.webhook_url, json=payload, timeout=10)
            resp.raise_for_status()
            return True
        except Exception as e:
            logger.error(f'Slack notification failed: {e}')
            return False
    
    def is_available(self):
        return bool(self.webhook_url)


class DiscordNotificationProvider(NotificationProvider):
    """Send notifications to Discord via webhook"""
    
    def __init__(self, webhook_url: str):
        self.webhook_url = webhook_url
    
    def send(self, title, message, severity='info', details=None):
        import requests
        color_map = {'info': 0x36a64f, 'warning': 0xff9900, 'error': 0xff0000, 'critical': 0xcc0000}
        fields = [{'name': k, 'value': str(v), 'inline': True} for k, v in (details or {}).items()]
        payload = {
            'embeds': [{
                'title': f'[{severity.upper()}] {title}',
                'description': message,
                'color': color_map.get(severity, 0x999999),
                'fields': fields,
                'timestamp': datetime.now(timezone.utc).isoformat(),
            }]
        }
        try:
            resp = requests.post(self.webhook_url, json=payload, timeout=10)
            resp.raise_for_status()
            return True
        except Exception as e:
            logger.error(f'Discord notification failed: {e}')
            return False
    
    def is_available(self):
        return bool(self.webhook_url)


class PagerDutyNotificationProvider(NotificationProvider):
    """Send notifications to PagerDuty via Events API v2"""
    
    def __init__(self, routing_key: str):
        self.routing_key = routing_key
        self.url = 'https://events.pagerduty.com/v2/enqueue'
    
    def send(self, title, message, severity='info', details=None):
        import requests
        severity_map = {'info': 'info', 'warning': 'warning', 'error': 'error', 'critical': 'critical'}
        payload = {
            'routing_key': self.routing_key,
            'event_action': 'trigger',
            'payload': {
                'summary': f'{title}: {message}',
                'severity': severity_map.get(severity, 'info'),
                'source': 'pdfworld',
                'component': 'operations',
                'custom_details': details or {},
            },
        }
        try:
            resp = requests.post(self.url, json=payload, timeout=10)
            resp.raise_for_status()
            return True
        except Exception as e:
            logger.error(f'PagerDuty notification failed: {e}')
            return False
    
    def is_available(self):
        return bool(self.routing_key)


class NotificationManager:
    """Manages notification providers and dispatches notifications"""
    
    def __init__(self):
        self._providers: List[NotificationProvider] = []
        self._cooldown: Dict[str, datetime] = {}
        self._cooldown_seconds = 300  # 5 minutes
    
    def add_provider(self, provider: NotificationProvider):
        """Register a notification provider"""
        self._providers.append(provider)
    
    def set_cooldown(self, seconds: int):
        """Set cooldown between duplicate notifications"""
        self._cooldown_seconds = seconds
    
    def send(self, title: str, message: str, severity: str = 'info',
             details: Optional[Dict[str, Any]] = None, dedup_key: Optional[str] = None) -> Dict[str, bool]:
        """Send notification to all providers. Returns success per provider."""
        # Deduplication
        if dedup_key:
            now = datetime.now(timezone.utc)
            last_sent = self._cooldown.get(dedup_key)
            if last_sent and (now - last_sent).total_seconds() < self._cooldown_seconds:
                return {}
            self._cooldown[dedup_key] = now
        
        results = {}
        for provider in self._providers:
            if not provider.is_available():
                results[type(provider).__name__] = False
                continue
            try:
                success = provider.send(title, message, severity, details)
                results[type(provider).__name__] = success
            except Exception as e:
                logger.error(f'Notification to {type(provider).__name__} failed: {e}')
                results[type(provider).__name__] = False
        
        return results
    
    def send_alert(self, alert_type: str, message: str, severity: str = 'warning',
                   details: Optional[Dict[str, Any]] = None):
        """Send an alert notification"""
        return self.send(
            title=f'PDFWorld Alert: {alert_type}',
            message=message,
            severity=severity,
            details=details,
            dedup_key=f'alert:{alert_type}',
        )
    
    def send_recovery(self, alert_type: str, message: str):
        """Send a recovery notification"""
        return self.send(
            title=f'PDFWorld Recovery: {alert_type}',
            message=message,
            severity='info',
            dedup_key=f'recovery:{alert_type}',
        )
    
    def get_status(self) -> Dict[str, Any]:
        return {
            'providers': [
                {'type': type(p).__name__, 'available': p.is_available()}
                for p in self._providers
            ],
            'cooldown_seconds': self._cooldown_seconds,
        }


# Global notification manager
notification_manager = NotificationManager()
