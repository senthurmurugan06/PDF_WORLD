"""Groq owner-AI proxy tests. Upstream mocked; no real key used."""

import os
import sys
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.api import ai_proxy  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app, raise_server_exceptions=False)
BODY = {
    "model": "openai/gpt-oss-120b",
    "messages": [{"role": "user", "content": "Summarize this."}],
    "temperature": 0.3,
    "max_tokens": 99999,
}


@pytest.fixture(autouse=True)
def _reset(monkeypatch):
    ai_proxy._rate_limiter.reset()
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    yield
    ai_proxy._rate_limiter.reset()


def _mock_upstream(monkeypatch, status=200, payload=None, capture=None):
    async def fake(payload_arg, api_key):
        if capture is not None:
            capture["payload"] = payload_arg
            capture["key"] = api_key
        return httpx.Response(status, json=payload or {})

    monkeypatch.setattr(ai_proxy, "_call_groq", fake)


def test_missing_key_is_clear_503():
    r = client.post("/api/ai/chat", json=BODY)
    assert r.status_code == 503
    assert r.json()["errorCode"] == "AI_NOT_CONFIGURED"
    assert client.get("/api/ai/health").json()["configured"] is False


def test_success_passthrough_and_caps(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    capture = {}
    _mock_upstream(
        monkeypatch,
        payload={"choices": [{"message": {"content": "A summary."}}]},
        capture=capture,
    )
    r = client.post("/api/ai/chat", json=BODY)
    assert r.status_code == 200
    assert r.json()["choices"][0]["message"]["content"] == "A summary."
    assert capture["payload"]["max_tokens"] == ai_proxy.MAX_TOKENS_CAP
    assert "test-key-not-real" not in r.text
    assert client.get("/api/ai/health").json()["configured"] is True


def test_model_not_allowed(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    r = client.post("/api/ai/chat", json={**BODY, "model": "some/expensive-model"})
    assert r.status_code == 400
    assert r.json()["errorCode"] == "AI_MODEL_NOT_ALLOWED"


def test_oversized_request(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    big = {**BODY, "messages": [{"role": "user", "content": "x" * 200_000}]}
    r = client.post("/api/ai/chat", json=big)
    assert r.status_code == 413
    assert r.json()["errorCode"] == "AI_REQUEST_TOO_LARGE"


def test_rate_limit(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    _mock_upstream(monkeypatch, payload={"choices": [{"message": {"content": "ok"}}]})
    codes = [client.post("/api/ai/chat", json=BODY).status_code for _ in range(15)]
    assert 429 in codes
    assert codes[0] == 200


def test_upstream_auth_error_mapped_without_key(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    _mock_upstream(monkeypatch, status=401, payload={"error": {"message": "bad key detail"}})
    r = client.post("/api/ai/chat", json=BODY)
    assert r.status_code == 502
    assert r.json()["errorCode"] == "AI_UPSTREAM_AUTH"
    assert "bad key detail" not in r.text
    assert "test-key-not-real" not in r.text


def _no_sleep(monkeypatch, waits=None):
    async def fake_sleep(seconds):
        if waits is not None:
            waits.append(seconds)
    monkeypatch.setattr(ai_proxy, "_sleep", fake_sleep)


def _mock_sequence(monkeypatch, responses, capture=None):
    """responses: list of (status, payload, headers)."""
    calls = {"n": 0}
    async def fake(payload_arg, api_key):
        if capture is not None:
            capture.setdefault("models", []).append(payload_arg["model"])
        status, payload, headers = responses[min(calls["n"], len(responses) - 1)]
        calls["n"] += 1
        return httpx.Response(status, json=payload, headers=headers)
    monkeypatch.setattr(ai_proxy, "_call_groq", fake)
    return calls


OK = {"choices": [{"message": {"content": "ok"}}]}
RL = {"error": {"message": "slow down"}}


def test_upstream_429_exhausted_mapped_with_retry_after(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    monkeypatch.setenv("GROQ_FALLBACK_MODEL", "off")
    _no_sleep(monkeypatch)
    _mock_sequence(monkeypatch, [(429, RL, {"retry-after": "17"})])
    r = client.post("/api/ai/chat", json=BODY)
    assert r.status_code == 429
    assert r.json()["errorCode"] == "AI_RATE_LIMITED"
    assert r.json()["retry_after"] == 17
    assert r.headers["retry-after"] == "17"
    assert "17 seconds" in r.json()["errors"][0]


def test_429_retry_after_honored_then_success(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    waits = []
    _no_sleep(monkeypatch, waits)
    calls = _mock_sequence(monkeypatch, [(429, RL, {"retry-after": "3"}), (200, OK, {})])
    r = client.post("/api/ai/chat", json=BODY)
    assert r.status_code == 200
    assert calls["n"] == 2
    assert waits == [3.0]


def test_429_fallback_to_20b_after_retries(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    monkeypatch.delenv("GROQ_FALLBACK_MODEL", raising=False)
    _no_sleep(monkeypatch)
    capture = {}
    # 1 initial + 2 retries on 120b all 429, then fallback 20b succeeds
    _mock_sequence(monkeypatch, [(429, RL, {"retry-after": "1"})] * 3 + [(200, OK, {})], capture)
    r = client.post("/api/ai/chat", json=BODY)
    assert r.status_code == 200
    assert capture["models"] == ["openai/gpt-oss-120b"] * 3 + ["openai/gpt-oss-20b"]
    assert r.headers["x-pdfworld-ai-fallback"] == "true"
    assert r.headers["x-pdfworld-ai-model"] == "openai/gpt-oss-20b"


def test_429_long_retry_after_skips_wait_to_fallback(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    waits = []
    _no_sleep(monkeypatch, waits)
    capture = {}
    _mock_sequence(monkeypatch, [(429, RL, {"retry-after": "3600"}), (200, OK, {})], capture)
    r = client.post("/api/ai/chat", json=BODY)
    assert r.status_code == 200
    assert waits == []  # daily-limit wait not slept through
    assert capture["models"] == ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]


def test_no_fallback_when_20b_explicitly_chosen(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-not-real")
    _no_sleep(monkeypatch)
    capture = {}
    _mock_sequence(monkeypatch, [(429, RL, {"retry-after": "1"})], capture)
    r = client.post("/api/ai/chat", json={**BODY, "model": "openai/gpt-oss-20b"})
    assert r.status_code == 429
    assert set(capture["models"]) == {"openai/gpt-oss-20b"}
