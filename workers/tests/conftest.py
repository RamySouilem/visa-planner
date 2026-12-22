from __future__ import annotations

import httpx
import pytest

LAW_PAGE = """<!doctype html><html><head><title>§ 18g AufenthG</title>
<script>var tracking = 1;</script><style>.x{}</style></head><body>
<header><nav><a href="/">Startseite</a> <a href="/aktuell">Neu</a></nav></header>
<div id="container"><div class="jnnorm" title="Einzelnorm">
<h1>§ 18g Blaue Karte EU</h1>
<div class="jurAbsatz">(1) Einer Ausländerin wird eine Blaue Karte EU erteilt, wenn das Gehalt
mindestens {pct} Prozent der jährlichen Bezugsgröße beträgt.</div>
<div class="jurAbsatz">(2) Absatz 2 bleibt.</div>
</div></div>
<footer>Impressum · Datenschutz</footer></body></html>"""


def law_page(pct: str = "50") -> str:
    return LAW_PAGE.replace("{pct}", pct)


@pytest.fixture
def pages() -> dict[str, tuple[int, str, str]]:
    """URL → (status, content type, body), served by the fake transport."""
    return {
        "https://www.gesetze-im-internet.de/robots.txt": (
            200,
            "text/plain",
            "User-agent: *\nAllow: /\n",
        ),
        "https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html": (
            200,
            "text/html; charset=utf-8",
            law_page(),
        ),
    }


@pytest.fixture
def client(pages) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        status, content_type, body = pages.get(str(request.url), (404, "text/plain", "not found"))
        return httpx.Response(status, headers={"content-type": content_type}, text=body)

    return httpx.Client(transport=httpx.MockTransport(handler))
