"""Polite HTTP fetching of official sources: a clear user agent, robots.txt and timeouts."""

from __future__ import annotations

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
    def __init__(self, client: httpx.Client, user_agent: str = DEFAULT_USER_AGENT) -> None:
        self.client = client
        self.user_agent = user_agent
        self._robots: dict[str, RobotFileParser] = {}

    def allowed(self, url: str) -> bool:
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin not in self._robots:
            parser = RobotFileParser()
            try:
                res = self.client.get(
                    f"{origin}/robots.txt", headers={"user-agent": self.user_agent}
                )
            except httpx.HTTPError as error:
                raise FetchError(f"could not read {origin}/robots.txt: {error}") from error
            if res.status_code >= 500:
                raise FetchError(f"could not read {origin}/robots.txt: HTTP {res.status_code}")
            # A missing robots.txt (4xx) allows everything.
            lines = res.text.splitlines() if res.status_code == 200 else []
            parser.parse(lines)
            self._robots[origin] = parser
        return self._robots[origin].can_fetch(self.user_agent, url)

    def fetch(self, url: str) -> FetchResult:
        if not url.startswith("https://"):
            raise FetchError(f"only https sources are fetched: {url}")
        if not self.allowed(url):
            raise FetchError(f"robots.txt does not allow fetching {url}")
        try:
            res = self.client.get(url, headers={"user-agent": self.user_agent})
        except httpx.HTTPError as error:
            raise FetchError(f"{url}: {error}") from error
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
