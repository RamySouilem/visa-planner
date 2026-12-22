"""Change alerts. In GitHub Actions they become issues, which costs nothing."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Protocol

import httpx

from .store import WatchedSource


@dataclass(frozen=True)
class ChangeAlert:
    source: WatchedSource
    summary: str
    change_id: str
    extracted_from: str

    @property
    def title(self) -> str:
        return f"Official source changed: {self.source.title}"

    @property
    def body(self) -> str:
        lines = [
            f"The watcher found a content change in **{self.source.title}**"
            f" ({self.source.publisher}).",
            "",
            f"Source: {self.source.url}",
            f"Key: `{self.source.key}`",
            f"Change id: `{self.change_id}`",
            "",
        ]
        if self.extracted_from != "region":
            lines += [
                f"> The text came from the page's `<{self.extracted_from}>`, not its content"
                " element, so the page layout may have changed. Check the selector in"
                " `workers/src/visa_workers/extract.py`.",
                "",
            ]
        # The diff is text from a web page: a fence longer than any backtick run in it keeps that
        # text from closing the code block and being rendered as Markdown (links, @mentions).
        fence = "`" * max(
            3, 1 + max((len(run) for run in re.findall(r"`+", self.summary)), default=0)
        )
        lines += [
            f"{fence}diff",
            self.summary,
            fence,
            "",
            "Review checklist:",
            "- [ ] Read the change on the official page",
            "- [ ] If a threshold, rate or rule that cites this source changes, add a new row with"
            " its own `validFrom` in `apps/api/prisma/seed-data.ts` (never edit the old row)",
            "- [ ] Set the change's status to REVIEWED, APPLIED or IGNORED",
        ]
        return "\n".join(lines) + "\n"


class Notifier(Protocol):
    def send(self, alert: ChangeAlert) -> None: ...


class PrintNotifier:
    def __init__(self) -> None:
        self.sent: list[ChangeAlert] = []

    def send(self, alert: ChangeAlert) -> None:
        self.sent.append(alert)
        print(f"\n== {alert.title}\n{alert.body}")


class GitHubIssueNotifier:
    """Opens one issue per change with the `source-change` label. Needs a token with
    `issues: write`; in Actions that is the built-in GITHUB_TOKEN, so no secret is stored."""

    def __init__(self, client: httpx.Client, repository: str, token: str) -> None:
        self.client = client
        self.repository = repository
        self.token = token

    def send(self, alert: ChangeAlert) -> None:
        res = self.client.post(
            f"https://api.github.com/repos/{self.repository}/issues",
            headers={
                "authorization": f"Bearer {self.token}",
                "accept": "application/vnd.github+json",
                "x-github-api-version": "2022-11-28",
            },
            json={"title": alert.title, "body": alert.body, "labels": ["source-change"]},
        )
        res.raise_for_status()
