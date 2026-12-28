"""Phase 52 multi-engine tests: routing, licence gate, structured errors.

Real-file conversion tests run when PDFWORLD_TEST_PDF points at a
born-digital PDF with a table (e.g. the Phase 52 benchmark sample).
"""

import base64
import os

import pytest
from fastapi.testclient import TestClient

from app.engines.base import EngineError
from app.engines.registry import resolve_engine
from app.main import create_app


@pytest.fixture(scope="module")
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def test_routing():
    assert resolve_engine("docx", "pdf") == "libreoffice"
    assert resolve_engine("pdf", "docx") == "pdf2docx"
    assert resolve_engine("pdf", "pptx-visual") == "pptx-visual"
    assert resolve_engine("pdf", "pptx-editable") == "pptx-editable"
    assert resolve_engine("pdf", "xlsx") == "pdfplumber-excel"
    with pytest.raises(EngineError) as exc:
        resolve_engine("pdf", "pdf")
    assert exc.value.code == "UNSUPPORTED_CONVERSION"
    with pytest.raises(EngineError):
        resolve_engine("exe", "pdf")


def test_health_engines_and_licence(client):
    body = client.get("/api/health").json()
    assert body["status"] in ("healthy", "degraded")
    for name in ("libreoffice", "pdf2docx", "pptx-visual",
                 "pptx-editable", "pdfplumber-excel", "ocr"):
        engine = body["engines"][name]
        assert set(engine) >= {"available", "licence", "gated", "detail"}
    assert body["engines"]["pdf2docx"]["gated"] is True
    assert body["engines"]["pptx-visual"]["gated"] is False
    assert body["warnings"]


def test_invalid_and_unsupported_are_structured(client):
    garbage = base64.b64encode(b"not a pdf").decode()
    resp = client.post("/api/convert", json={
        "file": garbage, "fileName": "bad.pdf", "targetFormat": "docx"})
    assert resp.status_code == 400
    assert resp.json()["errorCode"] == "INVALID_FILE"
    assert resp.json()["success"] is False

    resp = client.post("/api/convert", json={
        "file": garbage, "fileName": "bad.docx", "targetFormat": "docx"})
    assert resp.status_code == 422
    assert resp.json()["errorCode"] == "UNSUPPORTED_CONVERSION"


def test_licence_gate_disables_pdf2docx(client, monkeypatch):
    monkeypatch.setenv("ENABLE_AGPL_ENGINES", "false")
    body = client.get("/api/health").json()
    assert body["engines"]["pdf2docx"]["available"] is False
    assert body["engines"]["pdf2docx"]["gated"] is True

    pdf_path = os.getenv("PDFWORLD_TEST_PDF")
    if pdf_path and os.path.exists(pdf_path):
        payload = base64.b64encode(open(pdf_path, "rb").read()).decode()
        resp = client.post("/api/convert", json={
            "file": payload, "fileName": "sample.pdf", "targetFormat": "docx"})
        assert resp.status_code == 503
        assert resp.json()["errorCode"] == "ENGINE_DISABLED_LICENCE"
        # Licence-clean engines keep working while the gate is off.
        resp = client.post("/api/convert", json={
            "file": payload, "fileName": "sample.pdf", "targetFormat": "xlsx"})
        assert resp.status_code == 200
        assert resp.json()["engine"] == "pdfplumber-excel"


@pytest.mark.skipif(
    not os.getenv("PDFWORLD_TEST_PDF"),
    reason="set PDFWORLD_TEST_PDF to a born-digital PDF with a table",
)
def test_pdf_targets(client):
    pdf_path = os.environ["PDFWORLD_TEST_PDF"]
    payload = base64.b64encode(open(pdf_path, "rb").read()).decode()
    expected = {
        "docx": "pdf2docx",
        "pptx-visual": "pptx-visual",
        "pptx-editable": "pptx-editable",
        "xlsx": "pdfplumber-excel",
    }
    for target, engine in expected.items():
        resp = client.post("/api/convert", json={
            "file": payload, "fileName": "sample.pdf", "targetFormat": target})
        body = resp.json()
        assert resp.status_code == 200, (target, body)
        assert body["success"] is True
        assert body["engine"] == engine
        assert body["fallback"] is False
        assert base64.b64decode(body["file"])
