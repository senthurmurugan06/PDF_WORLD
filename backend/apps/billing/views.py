"""
PDFWorld Billing - Views

Checkout, subscription management, billing history, and admin controls.
"""

import json
import logging

from django.conf import settings
from django.contrib.auth.models import User
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from .entitlement_service import EntitlementService
from .models import (
    BillingAuditLog,
    FeatureEntitlement,
    Invoice,
    Plan,
    PlanLimit,
    Subscription,
    WebhookEvent,
)
from .payment_provider import get_payment_provider
from .quota_service import BillingQuotaService
from .webhook_service import WebhookService

logger = logging.getLogger('billing')


def _get_client_ip(request):
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '')


# --- Public Plan Endpoints ---

@api_view(['GET'])
@permission_classes([])
def plan_list(request):
    """List active plans"""
    plans = Plan.objects.filter(active=True).prefetch_related('limits', 'feature_entitlements')
    data = []
    for plan in plans:
        limits = PlanLimit.objects.filter(plan=plan).first()
        entitlements = FeatureEntitlement.objects.filter(plan=plan)
        data.append({
            'id': str(plan.id),
            'name': plan.name,
            'slug': plan.slug,
            'description': plan.description,
            'price': str(plan.price),
            'currency': plan.currency,
            'billing_interval': plan.billing_interval,
            'limits': {
                'max_file_size': limits.max_file_size if limits else 0,
                'daily_conversions': limits.daily_conversions if limits else 0,
                'monthly_conversions': limits.monthly_conversions if limits else 0,
                'daily_downloads': limits.daily_downloads if limits else 0,
                'monthly_downloads': limits.monthly_downloads if limits else 0,
                'storage_limit': limits.storage_limit if limits else 0,
                'max_concurrent_jobs': limits.max_concurrent_jobs if limits else 1,
                'max_files_per_batch': limits.max_files_per_batch if limits else 1,
                'max_pages_per_document': limits.max_pages_per_document if limits else 50,
            } if limits else None,
            'features': [
                {'key': e.feature_key, 'access': e.access_level}
                for e in entitlements
            ],
        })
    return Response({'plans': data})


@api_view(['GET'])
@permission_classes([])
def plan_detail(request, slug):
    """Get plan details by slug"""
    try:
        plan = Plan.objects.get(slug=slug, active=True)
    except Plan.DoesNotExist:
        return Response({'error': 'Plan not found'}, status=404)

    limits = PlanLimit.objects.filter(plan=plan).first()
    entitlements = FeatureEntitlement.objects.filter(plan=plan)

    return Response({
        'id': str(plan.id),
        'name': plan.name,
        'slug': plan.slug,
        'description': plan.description,
        'price': str(plan.price),
        'currency': plan.currency,
        'billing_interval': plan.billing_interval,
        'limits': {
            'max_file_size': limits.max_file_size if limits else 0,
            'daily_conversions': limits.daily_conversions if limits else 0,
            'monthly_conversions': limits.monthly_conversions if limits else 0,
        } if limits else None,
        'features': [
            {'key': e.feature_key, 'access': e.access_level}
            for e in entitlements
        ],
    })


# --- Subscription Endpoints ---

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def subscription_status(request):
    """Get user's subscription status"""
    sub = EntitlementService.get_active_subscription(request.user)
    if not sub:
        return Response({
            'subscribed': False,
            'plan': None,
            'status': None,
        })

    return Response({
        'subscribed': True,
        'plan': {
            'name': sub.plan.name,
            'slug': sub.plan.slug,
            'price': str(sub.plan.price),
        },
        'status': sub.status,
        'current_period_end': sub.current_period_end.isoformat() if sub.current_period_end else None,
        'cancel_at_period_end': sub.cancel_at_period_end,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_checkout(request):
    """Create checkout session"""
    plan_slug = request.data.get('plan_slug')
    if not plan_slug:
        return Response({'error': 'plan_slug required'}, status=400)

    try:
        plan = Plan.objects.get(slug=plan_slug, active=True)
    except Plan.DoesNotExist:
        return Response({'error': 'Plan not found'}, status=404)

    provider = get_payment_provider()
    result = provider.create_checkout_session(
        user_id=str(request.user.id),
        plan_slug=plan_slug,
        success_url=request.data.get('success_url', 'http://localhost:3000/billing/success'),
        cancel_url=request.data.get('cancel_url', 'http://localhost:3000/billing/cancel'),
    )

    if 'error' in result:
        return Response({'error': result['error']}, status=400)

    BillingAuditLog.objects.create(
        action=BillingAuditLog.Action.CHECKOUT_CREATED,
        user=request.user,
        detail={'plan': plan_slug, 'session_id': result.get('session_id')},
        ip_address=_get_client_ip(request),
    )

    return Response(result)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def cancel_subscription(request):
    """Cancel subscription"""
    sub = EntitlementService.get_active_subscription(request.user)
    if not sub:
        return Response({'error': 'No active subscription'}, status=404)

    at_period_end = request.data.get('at_period_end', True)

    provider = get_payment_provider()
    if sub.provider_subscription_id:
        success = provider.cancel_subscription(
            sub.provider_subscription_id, at_period_end=at_period_end
        )
        if not success:
            return Response({'error': 'Failed to cancel with provider'}, status=500)

    if at_period_end:
        sub.cancel_at_period_end = True
    else:
        sub.status = Subscription.Status.CANCELED
        sub.canceled_at = timezone.now()
    sub.save()

    BillingAuditLog.objects.create(
        action=BillingAuditLog.Action.SUBSCRIPTION_CANCELED,
        user=request.user,
        subscription=sub,
        detail={'at_period_end': at_period_end},
        ip_address=_get_client_ip(request),
    )

    return Response({'status': 'canceled', 'at_period_end': at_period_end})


# --- Entitlement & Quota Endpoints ---

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def entitlements(request):
    """Get user's entitlements"""
    features = {}
    plan = EntitlementService.get_current_plan(request.user)
    if plan:
        for e in FeatureEntitlement.objects.filter(plan=plan):
            features[e.feature_key] = {
                'access': e.access_level,
                'daily_limit': e.daily_limit,
                'monthly_limit': e.monthly_limit,
            }

    return Response({
        'plan': plan.slug if plan else 'free',
        'features': features,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def quota_status(request):
    """Get quota status"""
    quota = BillingQuotaService.get_quota_summary(request.user)
    return Response(quota)


# --- Invoice Endpoints ---

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def invoice_list(request):
    """List user's invoices"""
    invoices = Invoice.objects.filter(user=request.user)[:20]
    return Response({
        'invoices': [{
            'id': str(inv.id),
            'amount': str(inv.amount),
            'currency': inv.currency,
            'status': inv.status,
            'invoice_date': inv.invoice_date.isoformat(),
            'hosted_invoice_url': inv.hosted_invoice_url,
            'invoice_pdf_url': inv.invoice_pdf_url,
        } for inv in invoices]
    })


# --- Webhook Endpoint ---

@csrf_exempt
@require_http_methods(["POST"])
def webhook_endpoint(request, provider=None):
    """Handle payment provider webhooks"""
    if not provider:
        provider = request.GET.get('provider', 'stripe')

    try:
        payload = json.loads(request.body)
    except json.JSONDecodeError:
        return JsonResponse({'error': 'Invalid payload'}, status=400)

    event_id = payload.get('id', '')
    event_type = payload.get('type', '')
    signature = request.headers.get('Stripe-Signature', '')

    processed, message = WebhookService.receive_event(
        provider=provider,
        event_id=event_id,
        event_type=event_type,
        payload=payload,
        signature=signature,
    )

    if processed:
        return JsonResponse({'status': 'ok'})
    return JsonResponse({'error': message}, status=400)


# --- Admin Endpoints ---

@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_subscriptions(request):
    """Admin: List all subscriptions"""
    subs = Subscription.objects.select_related('user', 'plan').all()[:50]
    return Response({
        'subscriptions': [{
            'id': str(s.id),
            'user': s.user.username,
            'plan': s.plan.name,
            'status': s.status,
            'provider': s.provider,
            'current_period_end': s.current_period_end.isoformat() if s.current_period_end else None,
            'created_at': s.created_at.isoformat(),
        } for s in subs]
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_webhook_events(request):
    """Admin: List webhook events"""
    events = WebhookEvent.objects.all()[:50]
    return Response({
        'events': [{
            'id': str(e.id),
            'provider': e.provider,
            'event_type': e.event_type,
            'event_id': e.event_id,
            'status': e.status,
            'received_at': e.received_at.isoformat(),
            'processed_at': e.processed_at.isoformat() if e.processed_at else None,
        } for e in events]
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_billing_audit(request):
    """Admin: Billing audit log"""
    logs = BillingAuditLog.objects.all()[:50]
    return Response({
        'audit_logs': [{
            'id': str(l.id),
            'action': l.action,
            'user': l.user_id,
            'detail': l.detail,
            'created_at': l.created_at.isoformat(),
        } for l in logs]
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_billing_health(request):
    """Admin: Billing system health"""
    return Response({
        'plans': Plan.objects.filter(active=True).count(),
        'subscriptions': Subscription.objects.count(),
        'active_subscriptions': Subscription.objects.filter(
            status=Subscription.Status.ACTIVE
        ).count(),
        'webhook_events': WebhookEvent.objects.count(),
        'failed_webhooks': WebhookEvent.objects.filter(
            status=WebhookEvent.Status.FAILED
        ).count(),
        'invoices': Invoice.objects.count(),
    })
