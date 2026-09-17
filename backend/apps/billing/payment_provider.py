"""
PDFWorld Billing - Payment Provider Abstraction

Provider-agnostic interface for payment processing.
"""

import hashlib
import logging
from abc import ABC, abstractmethod
from typing import Optional, Dict, Any

logger = logging.getLogger('billing')


class PaymentProvider(ABC):
    """Abstract payment provider interface"""

    @abstractmethod
    def create_checkout_session(
        self, user_id: str, plan_slug: str, success_url: str, cancel_url: str
    ) -> Dict[str, Any]:
        """Create a checkout session. Returns {session_id, url}"""
        pass

    @abstractmethod
    def retrieve_subscription(self, provider_subscription_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve subscription from provider"""
        pass

    @abstractmethod
    def cancel_subscription(self, provider_subscription_id: str, at_period_end: bool = True) -> bool:
        """Cancel subscription"""
        pass

    @abstractmethod
    def resume_subscription(self, provider_subscription_id: str) -> bool:
        """Resume a canceled subscription"""
        pass

    @abstractmethod
    def create_portal_session(self, provider_subscription_id: str, return_url: str) -> Optional[str]:
        """Create customer portal session. Returns URL"""
        pass

    @abstractmethod
    def verify_webhook(self, payload: bytes, signature: str, secret: str) -> bool:
        """Verify webhook signature"""
        pass

    @abstractmethod
    def retrieve_invoice(self, provider_invoice_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve invoice"""
        pass

    @abstractmethod
    def create_refund(self, provider_invoice_id: str, amount: Optional[int] = None) -> Optional[Dict[str, Any]]:
        """Create a refund. amount in cents, None for full refund"""
        pass


class StripeProvider(PaymentProvider):
    """Stripe payment provider implementation"""

    def __init__(self):
        self._client = None

    def _get_client(self):
        if self._client is None:
            try:
                import stripe
                stripe.api_key = getattr(settings, 'STRIPE_SECRET_KEY', '')
                self._client = stripe
            except ImportError:
                logger.error('STRIPE_LIBRARY_NOT_INSTALLED')
                return None
        return self._client

    def create_checkout_session(self, user_id, plan_slug, success_url, cancel_url):
        from .models import Plan
        try:
            plan = Plan.objects.get(slug=plan_slug, active=True)
        except Plan.DoesNotExist:
            return {'error': 'Plan not found'}

        stripe = self._get_client()
        if not stripe:
            return {'error': 'Payment provider unavailable'}

        try:
            session = stripe.checkout.Session.create(
                mode='subscription',
                payment_method_types=['card'],
                line_items=[{
                    'price_data': {
                        'currency': plan.currency.lower(),
                        'product_data': {'name': plan.name},
                        'unit_amount': int(plan.price * 100),
                        'recurring': {'interval': plan.billing_interval},
                    },
                    'quantity': 1,
                }],
                metadata={'user_id': str(user_id), 'plan_slug': plan_slug},
                success_url=success_url,
                cancel_url=cancel_url,
            )
            return {'session_id': session.id, 'url': session.url}
        except Exception as e:
            logger.error(f'CHECKOUT_CREATION_FAILED: {e}')
            return {'error': str(e)}

    def retrieve_subscription(self, provider_subscription_id):
        stripe = self._get_client()
        if not stripe:
            return None
        try:
            sub = stripe.Subscription.retrieve(provider_subscription_id)
            return {
                'id': sub.id,
                'status': sub.status,
                'current_period_start': sub.current_period_start,
                'current_period_end': sub.current_period_end,
                'cancel_at_period_end': sub.cancel_at_period_end,
            }
        except Exception:
            return None

    def cancel_subscription(self, provider_subscription_id, at_period_end=True):
        stripe = self._get_client()
        if not stripe:
            return False
        try:
            stripe.Subscription.modify(
                provider_subscription_id,
                cancel_at_period_end=at_period_end,
            )
            return True
        except Exception:
            return False

    def resume_subscription(self, provider_subscription_id):
        stripe = self._get_client()
        if not stripe:
            return False
        try:
            stripe.Subscription.modify(
                provider_subscription_id,
                cancel_at_period_end=False,
            )
            return True
        except Exception:
            return False

    def create_portal_session(self, provider_subscription_id, return_url):
        stripe = self._get_client()
        if not stripe:
            return None
        try:
            session = stripe.billing_portal.Session.create(
                return_url=return_url,
            )
            return session.url
        except Exception:
            return None

    def verify_webhook(self, payload, signature, secret):
        stripe = self._get_client()
        if not stripe:
            return False
        try:
            stripe.Webhook.construct_event(payload, signature, secret)
            return True
        except Exception:
            return False

    def retrieve_invoice(self, provider_invoice_id):
        stripe = self._get_client()
        if not stripe:
            return None
        try:
            inv = stripe.Invoice.retrieve(provider_invoice_id)
            return {
                'id': inv.id,
                'amount_due': inv.amount_due,
                'currency': inv.currency,
                'status': inv.status,
                'hosted_invoice_url': inv.hosted_invoice_url,
                'invoice_pdf': inv.invoice_pdf,
            }
        except Exception:
            return None

    def create_refund(self, provider_invoice_id, amount=None):
        stripe = self._get_client()
        if not stripe:
            return None
        try:
            refund_data = {'payment_intent': provider_invoice_id}
            if amount:
                refund_data['amount'] = amount
            refund = stripe.Refund.create(**refund_data)
            return {'id': refund.id, 'status': refund.status}
        except Exception:
            return None


class MockPaymentProvider(PaymentProvider):
    """Mock provider for testing"""

    def create_checkout_session(self, user_id, plan_slug, success_url, cancel_url):
        return {'session_id': f'mock_session_{user_id}', 'url': f'{cancel_url}?mock=true'}

    def retrieve_subscription(self, provider_subscription_id):
        return {'id': provider_subscription_id, 'status': 'active'}

    def cancel_subscription(self, provider_subscription_id, at_period_end=True):
        return True

    def resume_subscription(self, provider_subscription_id):
        return True

    def create_portal_session(self, provider_subscription_id, return_url):
        return f'{return_url}?portal=mock'

    def verify_webhook(self, payload, signature, secret):
        return hashlib.sha256(payload).hexdigest() == signature

    def retrieve_invoice(self, provider_invoice_id):
        return {'id': provider_invoice_id, 'amount_due': 0, 'status': 'paid'}

    def create_refund(self, provider_invoice_id, amount=None):
        return {'id': 'mock_refund', 'status': 'succeeded'}


def get_payment_provider() -> PaymentProvider:
    """Get configured payment provider"""
    provider_name = getattr(settings, 'BILLING_PROVIDER', 'mock')

    if provider_name == 'stripe':
        return StripeProvider()
    else:
        return MockPaymentProvider()


# Need to import settings
from django.conf import settings
