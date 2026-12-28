"""Licence gate for AGPL-dependent engines (Phase 52).

PyMuPDF is dual-licensed AGPL-3.0 / Artifex Commercial, and pdf2docx
(MIT) depends on PyMuPDF, so the PDF->Word engine carries an
AGPL-or-commercial-licence decision before any commercial SaaS
deployment.  See LICENSES.md at the repository root.

``ENABLE_AGPL_ENGINES`` defaults to ``"true"`` for local/dev use.
Set it to ``"false"`` to disable every gated engine: gated engines
then report unavailable in /api/health and conversion requests return
a structured ENGINE_DISABLED_LICENCE error (never a silent fallback).
The production Dockerfile ships with the gate OFF until the owner
records the licensing decision.
"""

from __future__ import annotations

import os

AGPL_ENABLED_WARNING = (
    "LICENCE WARNING: ENABLE_AGPL_ENGINES is ON. The pdf2docx engine "
    "depends on PyMuPDF, which is dual-licensed AGPL-3.0 / Artifex "
    "Commercial. Commercial SaaS deployment requires either AGPL "
    "compliance (offering corresponding source to network users) or a "
    "paid Artifex commercial licence, recorded by the owner. See "
    "LICENSES.md. Set ENABLE_AGPL_ENGINES=false to disable gated engines."
)

AGPL_DISABLED_WARNING = (
    "AGPL-gated engines (pdf2docx / PyMuPDF) are disabled via "
    "ENABLE_AGPL_ENGINES=false pending the owner's recorded licensing "
    "decision (AGPL compliance vs Artifex commercial licence). "
    "PDF->Word will return ENGINE_DISABLED_LICENCE. See LICENSES.md."
)

_FALSE_VALUES = {"0", "false", "no", "off", ""}


def agpl_engines_enabled() -> bool:
    """Read the gate dynamically so health/convert always reflect env."""
    return os.getenv("ENABLE_AGPL_ENGINES", "true").strip().lower() not in _FALSE_VALUES


def licence_warnings() -> list[str]:
    return [AGPL_ENABLED_WARNING if agpl_engines_enabled() else AGPL_DISABLED_WARNING]
