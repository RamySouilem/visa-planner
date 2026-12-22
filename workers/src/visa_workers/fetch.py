"""Polite HTTP fetching of official sources: a clear user agent, robots.txt and timeouts."""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import httpx

DEFAULT_USER_AGENT = "visa-planner-watcher (+https://github.com/RamySouilem/visa-planner)"


@dataclass(frozen=True)
class FetchResult:
    url: str
    status: int
    content_type: str
    text: str


class FetchError(Exception):
    pass


class Fetcher:
    def __init__(
        self,
        client: httpx.Client,
        user_agent: str = DEFAULT_USER_AGENT,
        retry_pause_seconds: float = 5.0,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.client = client
        self.retry_pause_seconds = retry_pause_seconds
        self.sleep = sleep
        self.user_agent = user_agent
        self._robots: dict[str, RobotFileParser] = {}
        # A host whose robots.txt could not be read is not retried for every source in the run.
        self._unreachable: dict[str, str] = {}

    def allowed(self, url: str) -> bool:
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin in self._unreachable:
            raise FetchError(self._unreachable[origin])
        if origin not in self._robots:
            parser = RobotFileParser()
            res = self._get_with_retry(f"{origin}/robots.txt")
            if isinstance(res, str) or res.status_code >= 500:
                reason = res if isinstance(res, str) else f"HTTP {res.status_code}"
                self._unreachable[origin] = f"could not read {origin}/robots.txt: {reason}"
                raise FetchError(self._unreachable[origin])
            # A missing robots.txt (4xx) allows everything.
            lines = res.text.splitlines() if res.status_code == 200 else []
            parser.parse(lines)
            self._robots[origin] = parser
        return self._robots[origin].can_fetch(self.user_agent, url)

    def _get_with_retry(self, url: str) -> httpx.Response | str:
        """GET with one retry after a short pause for timeouts and 5xx answers. Returns the last
        response, or the error text when no response came back."""
        result: httpx.Response | str = "no attempt"
        for attempt in range(2):
            if attempt:
                self.sleep(self.retry_pause_seconds)
            try:
                result = self.client.get(url, headers={"user-agent": self.user_agent})
            except httpx.HTTPError as error:
                result = str(error) or type(error).__name__
                continue
            if result.status_code < 500:
                return result
        return result

    def fetch(self, url: str) -> FetchResult:
        if not url.startswith("https://"):
            raise FetchError(f"only https sources are fetched: {url}")
        if not self.allowed(url):
            raise FetchError(f"robots.txt does not allow fetching {url}")
        res = self._get_with_retry(url)
        if isinstance(res, str):
            raise FetchError(f"{url}: {res}")
        # Redirects are followed, so check where the page actually came from.
        if res.url.scheme != "https":
            raise FetchError(f"{url} redirected to {res.url}; only https sources are fetched")
        content_type = res.headers.get("content-type", "").split(";")[0].strip().lower()
        if res.status_code != 200:
            raise FetchError(f"{url} answered HTTP {res.status_code}")
        if content_type not in ("text/html", "application/xhtml+xml"):
            raise FetchError(f"{url} is {content_type or 'of unknown type'}, only HTML is watched")
        return FetchResult(
            url=str(res.url), status=res.status_code, content_type=content_type, text=res.text
        )


def make_client() -> httpx.Client:
    return httpx.Client(timeout=30.0, follow_redirects=True)
