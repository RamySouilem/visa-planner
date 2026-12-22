import httpx
import pytest

from visa_workers.fetch import Fetcher, FetchError

LAW_URL = "https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html"


def test_fetches_html(client):
    page = Fetcher(client).fetch(LAW_URL)
    assert (page.status, page.content_type) == (200, "text/html")
    assert "Blaue Karte" in page.text


def test_respects_robots_txt(client, pages):
    pages["https://www.gesetze-im-internet.de/robots.txt"] = (
        200,
        "text/plain",
        "User-agent: *\nDisallow: /",
    )
    with pytest.raises(FetchError, match=r"robots\.txt"):
        Fetcher(client).fetch(LAW_URL)


def test_missing_robots_txt_allows_fetching(client, pages):
    del pages["https://www.gesetze-im-internet.de/robots.txt"]
    assert Fetcher(client).fetch(LAW_URL).status == 200


@pytest.mark.parametrize(
    ("url", "message"),
    [
        ("http://www.gesetze-im-internet.de/x.html", "only https"),
        ("https://www.gesetze-im-internet.de/missing.html", "HTTP 404"),
    ],
)
def test_rejects_bad_urls(client, url, message):
    with pytest.raises(FetchError, match=message):
        Fetcher(client).fetch(url)


def test_rejects_pdfs(client, pages):
    pages[LAW_URL] = (200, "application/pdf", "%PDF")
    with pytest.raises(FetchError, match="only HTML"):
        Fetcher(client).fetch(LAW_URL)


def test_unreadable_robots_txt_stops_the_fetch(client, pages):
    pages["https://www.gesetze-im-internet.de/robots.txt"] = (503, "text/plain", "busy")
    with pytest.raises(FetchError, match="could not read"):
        Fetcher(client, sleep=lambda _: None).fetch(LAW_URL)


def test_retries_once_after_a_timeout_and_skips_an_unreachable_host_afterwards():
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        raise httpx.ConnectTimeout("timed out", request=request)

    pauses: list[float] = []
    fetcher = Fetcher(httpx.Client(transport=httpx.MockTransport(handler)), sleep=pauses.append)
    with pytest.raises(FetchError, match="timed out"):
        fetcher.fetch(LAW_URL)
    with pytest.raises(FetchError, match="timed out"):
        fetcher.fetch("https://www.gesetze-im-internet.de/sgb_5/__241.html")
    assert calls == ["https://www.gesetze-im-internet.de/robots.txt"] * 2
    assert pauses == [5.0]


def test_a_retry_that_succeeds_fetches_the_page(client, pages):
    attempts = {"n": 0}
    original = client._transport.handle_request

    def flaky(request: httpx.Request) -> httpx.Response:
        if str(request.url) == LAW_URL and attempts["n"] == 0:
            attempts["n"] += 1
            return httpx.Response(503, text="busy")
        return original(request)

    client._transport.handle_request = flaky
    assert Fetcher(client, sleep=lambda _: None).fetch(LAW_URL).status == 200


def test_rejects_a_redirect_to_http(pages):
    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url) == LAW_URL:
            return httpx.Response(301, headers={"location": "http://example.com/x.html"})
        if request.url.scheme == "http":
            return httpx.Response(200, headers={"content-type": "text/html"}, text="<p>x</p>")
        status, content_type, body = pages[str(request.url)]
        return httpx.Response(status, headers={"content-type": content_type}, text=body)

    client = httpx.Client(transport=httpx.MockTransport(handler), follow_redirects=True)
    with pytest.raises(FetchError, match=r"redirected to http://example\.com"):
        Fetcher(client).fetch(LAW_URL)
