"""Stable fingerprints of source documents, used to detect real content changes."""

from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass

_WHITESPACE = re.compile(r"\s+")


def normalize_text(text: str) -> str:
    """Normalize extracted text so that layout-only differences do not count as changes.

    Applies Unicode NFKC (for example, non-breaking spaces become plain spaces) and collapses
    all runs of whitespace into a single space.
    """
    return _WHITESPACE.sub(" ", unicodedata.normalize("NFKC", text)).strip()


def fingerprint(text: str) -> str:
    """Return the SHA-256 hex digest of the normalized text."""
    return hashlib.sha256(normalize_text(text).encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class ChangeCheck:
    changed: bool
    previous: str | None
    current: str


def check_for_change(previous_fingerprint: str | None, text: str) -> ChangeCheck:
    """Compare a new document against the last stored fingerprint.

    The first snapshot of a source is not reported as a change.
    """
    current = fingerprint(text)
    changed = previous_fingerprint is not None and previous_fingerprint != current
    return ChangeCheck(changed=changed, previous=previous_fingerprint, current=current)
