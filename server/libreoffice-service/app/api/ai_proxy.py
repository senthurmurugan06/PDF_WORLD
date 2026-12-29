"""
Website-owner AI proxy (Groq).

    POST /api/ai/chat
        <- {"model": "openai/gpt-oss-120b",
            "messages": [{"role": "user", "content": "..."}],
            "temperature": 0.3, "max_tokens": 4096, "stream": false}
        -> OpenAI-shaped chat-completion JSON (pass-through), or SSE
           stream when "stream": true.
        -> errors: {"success": false, "errorCode": ..., "errors": [str]}

The Groq API key belongs to the website owner and lives ONLY in the
server environment (GROQ_API_KEY, e.g. server/libreoffice-service/.env,
which is gitignored). It is never sent to the browser, never logged,
and never included in error responses. Visitors use the AI tools
without entering any key.

Abuse/cost protections (owner pays per token):
  - model allowlist (no arbitrary/expensive models)
  - max_tokens cap, total message-size cap, message-count cap
  - per-IP in-memory token-bucket rate limit
  - upstream timeout; upstream errors mapped to readable messages
    without echoing the key or raw upstream auth detail

Note: Groq (console.groq.com, gsk_ keys, api.groq.com) is a different
company from xAI Grok (console.x.ai). This proxy is Groq only.
"""

from __future__ import annotations

import asyncio
import os
import time
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone
from typing import Any, Optional

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from ..utils.logger import ServiceLogger

router = APIRouter()
logger = ServiceLogger("libreoffice-service.api.ai_proxy")

GROQ_UPSTREAM_URL = "https://api.groq.com/openai/v1/chat/completions"

# Verified against Groq docs/pricing 2026-12-29. llama-3.3-70b-versatile
# moved to Enterprise-only, so production defaults are the GPT-OSS pair.
ALLOWED_MODELS = {
    "openai/gpt-oss-120b",  # quality default, 131K context
    "openai/gpt-oss-20b",   # fast/cheap option, 131K context
}
DEFAULT_MODEL = "openai/gpt-oss-120b"

MAX_TOKENS_CAP = 4096
MAX_MESSAGES = 40
MAX_TOTAL_CHARS = 120_000  # ~30K tokens of input; chunking keeps prompts below this
UPSTREAM_TIMEOUT_SECONDS = 120.0

# Per-IP rate limit: burst + sustained. Owner-key cost protection;
# tune via env if the site grows (a shared store is needed multi-instance).
RATE_LIMIT_BURST = int(os.environ.get("AI_RATE_LIMIT_BURST", "10"))
RATE_LIMIT_PER_MINUTE = float(os.environ.get("AI_RATE_LIMIT_PER_MINUTE", "20"))

# Upstream 429 resilience. Groq free plan (verified 2026-12-29) is only
# 10 RPM / 100 RPD / 8K TPM / 200K TPD per GPT-OSS model, so brief
# bursts hit 429 even for one user. Retry honoring Retry-After, then
# optionally fall back once to the smaller model (its limits are a
# separate per-model bucket). GROQ_FALLBACK_MODEL="" / "off" disables.
RETRY_MAX = int(os.environ.get("GROQ_RETRY_MAX", "2"))
RETRY_TOTAL_WAIT_CAP = float(os.environ.get("GROQ_RETRY_TOTAL_WAIT_CAP", "30"))


def _fallback_model() -> Optional[str]:
    value = os.environ.get("GROQ_FALLBACK_MODEL", "openai/gpt-oss-20b").strip()
    if not value or value.lower() in ("off", "none", "false"):
        return None
    return value if value in ALLOWED_MODELS else None


class _TokenBucket:
    """Simple in-memory per-IP token bucket."""

    def __init__(self, burst: int, per_minute: float) -> None:
        self.burst = burst
        self.refill_per_sec = per_minute / 60.0
        self._state: dict[str, tuple[float, float]] = {}

    def allow(self, key: str, now: Optional[float] = None) -> bool:
        now = time.monotonic() if now is None else now
        tokens, last = self._state.get(key, (float(self.burst), now))
        tokens = min(float(self.burst), tokens + (now - last) * self.refill_per_sec)
        if tokens < 1.0:
            self._state[key] = (tokens, now)
            return False
        self._state[key] = (tokens - 1.0, now)
        return True

    def retry_after(self, key: str, now: Optional[float] = None) -> float:
        now = time.monotonic() if now is None else now
        tokens, last = self._state.get(key, (float(self.burst), now))
        tokens = min(float(self.burst), tokens + (now - last) * self.refill_per_sec)
        if tokens >= 1.0 or self.refill_per_sec <= 0:
            return 0.0
        return (1.0 - tokens) / self.refill_per_sec

    def reset(self) -> None:
        self._state.clear()


_rate_limiter = _TokenBucket(RATE_LIMIT_BURST, RATE_LIMIT_PER_MINUTE)


class AiChatMessage(BaseModel):
    role: str = Field(..., pattern="^(system|user|assistant)$")
    content: str


class AiChatRequest(BaseModel):
    model: Optional[str] = None
    messages: list[AiChatMessage]
    temperature: Optional[float] = Field(default=0.3, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(default=2048, ge=1)
    stream: bool = False


def _error(
    status: int, code: str, message: str, retry_after: Optional[float] = None
) -> JSONResponse:
    content: dict[str, Any] = {"success": False, "errorCode": code, "errors": [message]}
    headers = {}
    if retry_after is not None:
        secs = max(1, int(round(retry_after)))
        content["retry_after"] = secs
        headers["Retry-After"] = str(secs)
    return JSONResponse(status_code=status, content=content, headers=headers)


def _load_service_dotenv() -> None:
    """Load server/libreoffice-service/.env (gitignored) if present.

    Real environment variables win. Tiny parser, no extra dependency,
    so the owner can just create .env and restart uvicorn normally.
    Values are never logged.
    """
    from pathlib import Path

    env_path = Path(__file__).resolve().parents[2] / ".env"
    try:
        lines = env_path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, _, value = line.partition("=")
        name = name.strip()
        value = value.strip().strip('"').strip("'")
        if name and name not in os.environ:
            os.environ[name] = value


_load_service_dotenv()


def _groq_api_key() -> Optional[str]:
    key = os.environ.get("GROQ_API_KEY", "").strip()
    return key or None


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def _call_groq(payload: dict[str, Any], api_key: str) -> httpx.Response:
    """Single upstream call; isolated so tests can mock it."""
    async with httpx.AsyncClient(timeout=UPSTREAM_TIMEOUT_SECONDS) as client:
        return await client.post(
            GROQ_UPSTREAM_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json=payload,
        )



def _parse_retry_after(response: httpx.Response) -> Optional[float]:
    """Retry-After (seconds or HTTP-date); Groq sends seconds on 429."""
    raw = response.headers.get("retry-after")
    if not raw:
        return None
    try:
        return max(0.0, float(raw))
    except ValueError:
        pass
    try:
        when = parsedate_to_datetime(raw)
        if when is not None:
            if when.tzinfo is None:
                when = when.replace(tzinfo=timezone.utc)
            return max(0.0, (when - datetime.now(timezone.utc)).total_seconds())
    except (TypeError, ValueError):
        pass
    return None


async def _sleep(seconds: float) -> None:
    """Isolated so tests can patch out real waiting."""
    await asyncio.sleep(seconds)


def _attempt_models(model: str) -> list[str]:
    """Primary model, then one fallback attempt if eligible.

    Fallback only when the requested model is the default (120b):
    a user who explicitly picked 20b gets exactly that model.
    """
    models = [model]
    fallback = _fallback_model()
    if model == DEFAULT_MODEL and fallback and fallback != model:
        models.append(fallback)
    return models


def _map_upstream_error(status: int, retry_after: Optional[float] = None) -> JSONResponse:
    # Never echo upstream body: it can contain account/auth detail.
    if status in (401, 403):
        return _error(
            502,
            "AI_UPSTREAM_AUTH",
            "PDF World AI is misconfigured on the server (provider rejected "
            "the server key). Please contact the administrator.",
        )
    if status == 429:
        wait = f" Please wait about {max(1, int(round(retry_after)))} seconds and try again." if retry_after else " Please wait a minute and try again."
        return _error(
            429,
            "AI_RATE_LIMITED",
            "PDF World AI is busy right now (provider rate limit)." + wait,
            retry_after=retry_after if retry_after else 60,
        )
    if status == 400:
        return _error(
            400,
            "AI_BAD_REQUEST",
            "PDF World AI could not process this request. Try a smaller "
            "document or a different model.",
        )
    return _error(
        502,
        "AI_UPSTREAM_ERROR",
        f"PDF World AI provider error ({status}). Please try again shortly.",
    )


async def _stream_groq(payload: dict[str, Any], api_key: str, model: str):
    """SSE pass-through with 429 retry/fallback before the first byte.

    Once streaming starts a 429 can no longer occur (status already
    200), so all retrying happens while opening the upstream response.
    """
    waited = 0.0
    last_retry_after: Optional[float] = None
    models = _attempt_models(model)
    for model_index, attempt_model in enumerate(models):
        attempt_payload = {**payload, "model": attempt_model}
        retries = RETRY_MAX if model_index == 0 else 0
        for attempt in range(retries + 1):
            client = httpx.AsyncClient(timeout=UPSTREAM_TIMEOUT_SECONDS)
            try:
                request = client.build_request(
                    "POST",
                    GROQ_UPSTREAM_URL,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json=attempt_payload,
                )
                upstream = await client.send(request, stream=True)
            except httpx.TimeoutException:
                await client.aclose()
                return _error(504, "AI_TIMEOUT", "PDF World AI took too long to respond. Please try again.")
            except httpx.HTTPError:
                await client.aclose()
                return _error(
                    502,
                    "AI_UPSTREAM_UNREACHABLE",
                    "Could not reach the PDF World AI provider. Please try again shortly.",
                )

            if upstream.status_code == 200:
                async def _chunks(up=upstream, cl=client):
                    try:
                        async for chunk in up.aiter_bytes():
                            yield chunk
                    finally:
                        await up.aclose()
                        await cl.aclose()

                headers = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no",
                           "X-PDFWorld-AI-Model": attempt_model}
                if attempt_model != model:
                    headers["X-PDFWorld-AI-Fallback"] = "true"
                return StreamingResponse(_chunks(), media_type="text/event-stream", headers=headers)

            status = upstream.status_code
            retry_after = _parse_retry_after(upstream) if status == 429 else None
            await upstream.aclose()
            await client.aclose()
            if status != 429:
                logger.warning(f"Groq upstream error status={status} model={attempt_model}")
                return _map_upstream_error(status)
            last_retry_after = retry_after
            wait = retry_after if retry_after is not None else min(2.0 * (2 ** attempt), 10.0)
            if attempt < retries and waited + wait <= RETRY_TOTAL_WAIT_CAP:
                logger.warning(f"Groq 429 model={attempt_model} retry in {wait:.1f}s")
                await _sleep(wait)
                waited += wait
                continue
            break  # retries exhausted / wait too long: try fallback model
    logger.warning(f"Groq 429 exhausted model={model}")
    return _map_upstream_error(429, retry_after=last_retry_after)


@router.get("/api/ai/health")
async def ai_health():
    """Whether owner AI is configured (never reveals the key)."""
    return {
        "configured": _groq_api_key() is not None,
        "provider": "groq",
        "models": sorted(ALLOWED_MODELS),
        "defaultModel": DEFAULT_MODEL,
    }


@router.post("/api/ai/chat")
async def ai_chat(body: AiChatRequest, request: Request):
    api_key = _groq_api_key()
    if api_key is None:
        return _error(
            503,
            "AI_NOT_CONFIGURED",
            "PDF World AI is not configured on the server yet. The site "
            "owner needs to set GROQ_API_KEY in the server environment.",
        )

    model = body.model or DEFAULT_MODEL
    if model not in ALLOWED_MODELS:
        return _error(
            400,
            "AI_MODEL_NOT_ALLOWED",
            f"Model '{model}' is not available in PDF World AI. "
            f"Choose one of: {', '.join(sorted(ALLOWED_MODELS))}.",
        )

    if not body.messages or len(body.messages) > MAX_MESSAGES:
        return _error(400, "AI_BAD_REQUEST", "Invalid AI request (message count).")
    total_chars = sum(len(m.content) for m in body.messages)
    if total_chars > MAX_TOTAL_CHARS:
        return _error(
            413,
            "AI_REQUEST_TOO_LARGE",
            "This document section is too large for PDF World AI in one "
            "request. Try a smaller document.",
        )

    client_ip = _client_ip(request)
    if not _rate_limiter.allow(client_ip):
        wait = _rate_limiter.retry_after(client_ip)
        return _error(
            429,
            "AI_RATE_LIMITED",
            f"Too many AI requests. Please wait about {max(1, int(round(wait)))} seconds and try again.",
            retry_after=wait,
        )

    payload: dict[str, Any] = {
        "model": model,
        "messages": [m.model_dump() for m in body.messages],
        "temperature": body.temperature if body.temperature is not None else 0.3,
        "max_tokens": min(body.max_tokens or 2048, MAX_TOKENS_CAP),
        "stream": body.stream,
    }

    if body.stream:
        return await _stream_groq(payload, api_key, model)

    waited = 0.0
    last_retry_after: Optional[float] = None
    models = _attempt_models(model)
    for model_index, attempt_model in enumerate(models):
        attempt_payload = {**payload, "model": attempt_model}
        retries = RETRY_MAX if model_index == 0 else 0
        for attempt in range(retries + 1):
            try:
                upstream = await _call_groq(attempt_payload, api_key)
            except httpx.TimeoutException:
                return _error(
                    504, "AI_TIMEOUT", "PDF World AI took too long to respond. Please try again."
                )
            except httpx.HTTPError:
                return _error(
                    502,
                    "AI_UPSTREAM_UNREACHABLE",
                    "Could not reach the PDF World AI provider. Please try again shortly.",
                )

            if upstream.status_code == 200:
                try:
                    data = upstream.json()
                except ValueError:
                    return _error(502, "AI_UPSTREAM_ERROR", "PDF World AI returned an unreadable response.")
                headers = {"X-PDFWorld-AI-Model": attempt_model}
                if attempt_model != model:
                    headers["X-PDFWorld-AI-Fallback"] = "true"
                return JSONResponse(status_code=200, content=data, headers=headers)

            if upstream.status_code != 429:
                logger.warning(f"Groq upstream error status={upstream.status_code} model={attempt_model}")
                return _map_upstream_error(upstream.status_code)

            retry_after = _parse_retry_after(upstream)
            last_retry_after = retry_after
            wait = retry_after if retry_after is not None else min(2.0 * (2 ** attempt), 10.0)
            if attempt < retries and waited + wait <= RETRY_TOTAL_WAIT_CAP:
                logger.warning(f"Groq 429 model={attempt_model} retry in {wait:.1f}s")
                await _sleep(wait)
                waited += wait
                continue
            break  # retries exhausted / wait too long: try fallback model

    logger.warning(f"Groq 429 exhausted model={model}")
    return _map_upstream_error(429, retry_after=last_retry_after)
