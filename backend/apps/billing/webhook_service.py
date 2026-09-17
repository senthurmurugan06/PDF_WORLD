"""
PDFWorld Billing - Webhook Service

Secure, idempotent webhook processing.
"""

import hashlib
import json
import logging
from typing import Dict, Any, Optional, Tuple

from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone

from .models import (
    BillingAuditLog,
    Invoice,
    Plan,
    Subscription,
    WebhookEvent,
)
from .payment_provider import get_payment_provider

logger = logging.getLogger('billing')


class WebhookService:
    """Process payment webhook events idempotently"""

    @staticmethod
    def receive_event(
        provider: str,
        event_id: str,
        event_type: str,
        payload: Dict[str, Any],
        signature: str = '',
    ) -> Tuple[bool, str]:
        """
        Receive and process a webhook event.
        Returns (processed, message)
        """
        # Idempotency check
        existing = WebhookEvent.objects.filter(
            provider=provider, event_id=event_id
        ).first()

        if existing:
            if existing.status == WebhookEvent.Status.PROCESSED:
                return True, 'Already processed'
            if existing.status == WebhookEvent.Status.PROCESSING:
                return False, 'Already processing'

        # Verify signature if secret configured
        secret = _get_webhook_secret(provider)
        if secret and signature:
            provider_obj = get_payment_provider()
            raw_payload = json.dumps(payload, sort_keys=True).encode()
            if not provider_obj.verify_webhook(raw_payload, signature, secret):
                logger.warning(f'WEBHOOK_SIGNATURE_INVALID: {provider}:{event_id}')
                return False, 'Invalid signature'

        # Create event record
        payload_hash = hashlib.sha256(
            json.dumps(payload, sort_keys=True).encode()
        ).hexdigest()

        webhook_event, created = WebhookEvent.objects.get_or_create(
            provider=provider,
            event_id=event_id,
            defaults={
                'event_type': event_type,
                'payload_hash': payload_hash,
            }
        )

        if not created:
            if webhook_event.status in (
                WebhookEvent.Status.PROCESSED,
                WebhookEvent.Status.IGNORED
            ):
                return True, 'Already processed'

        # Process event
        webhook_event.status = WebhookEvent.Status.PROCESSING
        webhook_event.save(update_fields=['status'])

        try:
            WebhookService._process_event(provider, event_type, payload, webhook_event)
            webhook_event.status = WebhookEvent.Status.PROCESSED
            webhook_event.processed_at = timezone.now()
            webhook_event.save(update_fields=['status', 'processed_at'])

            BillingAuditLog.objects.create(
                action=BillingAuditLog.Action.WEBHOOK_PROCESSED,
                detail={'provider': provider, 'event_type': event_type, 'event_id': event_id},
            )

            return True, 'Processed'
        except Exception as e:
            webhook_event.status = WebhookEvent.Status.FAILED
            webhook_event.error_message = str(e)[:500]
            webhook_event.retry_count += 1
            webhook_event.save(update_fields=['status', 'error_message', 'retry_count'])

            logger.error(f'WEBHOOK_PROCESSING_FAILED: {provider}:{event_type}: {e}')
            return False, str(e)

    @staticmethod
    @transaction.atomic
    def _process_event(provider, event_type, payload, webhook_event):
        """Process a verified webhook event"""
        data = payload.get('data', {})
        obj = data.get('object', {})

        if event_type == 'checkout.session.completed':
            WebhookService._handle_checkout_completed(obj)
        elif event_type in ('customer.subscription.created', 'customer.subscription.updated'):
            WebhookService._handle_subscription_updated(obj)
        elif event_type == 'customer.subscription.deleted':
            WebhookService._handle_subscription_deleted(obj)
        elif event_type == 'invoice.paid':
            WebhookService._handle_invoice_paid(obj)
        elif event_type == 'invoice.payment_failed':
            WebhookService._handle_invoice_payment_failed(obj)
        elif event_type == 'charge.refunded':
            WebhookService._handle_charge_refunded(obj)
        else:
            logger.info(f'UNHANDLED_WEBHOOK_EVENT: {event_type}')
            webhook_event.status = WebhookEvent.Status.IGNORED

    @staticmethod
    def _handle_checkout_completed(session):
        """Activate subscription from checkout"""
        user_id = session.get('metadata', {}).get('user_id')
        plan_slug = session.get('metadata', {}).get('plan_slug')
        subscription_id = session.get('subscription')

        if not user_id or not plan_slug:
            return

        try:
            user = User.objects.get(id=user_id)
            plan = Plan.objects.get(slug=plan_slug, active=True)
        except (User.DoesNotExist, Plan.DoesNotExist):
            return

        Subscription.objects.update_or_create(
            user=user,
            provider_subscription_id=subscription_id,
            defaults={
                'plan': plan,
                'provider': 'stripe',
                'status': Subscription.Status.ACTIVE,
                'current_period_start': timezone.now(),
                'current_period_end': timezone.now() + timezone.timedelta(days=30),
            }
        )

        BillingAuditLog.objects.create(
            action=BillingAuditLog.Action.SUBSCRIPTION_CREATED,
            user=user,
            detail={'plan': plan_slug, 'provider': 'stripe'},
        )

    @staticmethod
    def _handle_subscription_updated(subscription_obj):
        """Update subscription state"""
        provider_sub_id = subscription_obj.get('id')
        status = subscription_obj.get('status')

        status_map = {
            'active': Subscription.Status.ACTIVE,
            'past_due': Subscription.Status.PAST_DUE,
            'canceled': Subscription.Status.CANCELED,
            'trialing': Subscription.Status.TRIALING,
            'unpaid': Subscription.Status.PAST_DUE,
        }

        try:
            sub = Subscription.objects.get(provider_subscription_id=provider_sub_id)
            sub.status = status_map.get(status, sub.status)
            sub.cancel_at_period_end = subscription_obj.get('cancel_at_period_end', False)
            sub.save()
        except Subscription.DoesNotExist:
            pass

    @staticmethod
    def _handle_subscription_deleted(subscription_obj):
        """Handle subscription cancellation"""
        provider_sub_id = subscription_obj.get('id')
        try:
            sub = Subscription.objects.get(provider_subscription_id=provider_sub_id)
            sub.status = Subscription.Status.CANCELED
            sub.canceled_at = timezone.now()
            sub.save()

            BillingAuditLog.objects.create(
                action=BillingAuditLog.Action.SUBSCRIPTION_CANCELED,
                user=sub.user,
                subscription=sub,
                detail={'provider': 'stripe'},
            )
        except Subscription.DoesNotExist:
            pass

    @staticmethod
    def _handle_invoice_paid(invoice_obj):
        """Record paid invoice"""
        subscription_id = invoice_obj.get('subscription')
        amount = invoice_obj.get('amount_paid', 0) / 100

        try:
            sub = Subscription.objects.get(provider_subscription_id=subscription_id)
            Invoice.objects.create(
                user=sub.user,
                subscription=sub,
                provider='stripe',
                provider_invoice_id=invoice_obj.get('id', ''),
                amount=amount,
                currency=invoice_obj.get('currency', 'usd').upper(),
                total=amount,
                status=Invoice.Status.PAID,
                hosted_invoice_url=invoice_obj.get('hosted_invoice_url', ''),
                invoice_pdf_url=invoice_obj.get('invoice_pdf', ''),
            )
        except Subscription.DoesNotExist:
            pass

    @staticmethod
    def _handle_invoice_payment_failed(invoice_obj):
        """Handle failed payment"""
        subscription_id = invoice_obj.get('subscription')
        try:
            sub = Subscription.objects.get(provider_subscription_id=subscription_id)
            sub.status = Subscription.Status.PAST_DUE
            sub.save()

            BillingAuditLog.objects.create(
                action=BillingAuditLog.Action.PAYMENT_FAILED,
                user=sub.user,
                subscription=sub,
                detail={'invoice_id': invoice_obj.get('id')},
            )
        except Subscription.DoesNotExist:
            pass

    @staticmethod
    def _handle_charge_refunded(charge_obj):
        """Handle refund"""
        invoice_id = charge_obj.get('invoice')
        amount = charge_obj.get('amount_refunded', 0) / 100

        if invoice_id:
            Invoice.objects.filter(
                provider_invoice_id=invoice_id
            ).update(
                refund_amount=amount,
                status=Invoice.Status.REFUNDED,
            )


def _get_webhook_secret(provider: str) -> str:
    """Get webhook signing secret for provider"""
    if provider == 'stripe':
        return getattr(settings, 'STRIPE_WEBHOOK_SECRET', '')
    return ''
