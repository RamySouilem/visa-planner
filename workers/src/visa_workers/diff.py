"""Short, human-readable summary of what changed between two snapshots."""

from __future__ import annotations

import difflib
import re

_NUMBER = re.compile(r"\d[\d.,]*\d|\d")


def summarize_diff(old: str, new: str, max_lines: int = 40) -> str:
    """List removed and added lines, then the numbers that appear only in the new text, since a
    changed amount or percentage is what usually needs a threshold update."""
    old_lines, new_lines = old.splitlines(), new.splitlines()
    removed: list[str] = []
    added: list[str] = []
    matcher = difflib.SequenceMatcher(a=old_lines, b=new_lines, autojunk=False)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag in ("replace", "delete"):
            removed.extend(old_lines[i1:i2])
        if tag in ("replace", "insert"):
            added.extend(new_lines[j1:j2])

    out: list[str] = [f"- {line}" for line in removed] + [f"+ {line}" for line in added]
    hidden = len(out) - max_lines
    out = out[:max_lines]
    if hidden > 0:
        out.append(f"… {hidden} more changed lines")

    old_numbers = set(_NUMBER.findall(old))
    new_numbers = [n for n in dict.fromkeys(_NUMBER.findall(new)) if n not in old_numbers]
    if new_numbers:
        out.append("")
        out.append("New numbers: " + ", ".join(new_numbers[:20]))
    return "\n".join(out) if out else "Only whitespace or layout changed."
