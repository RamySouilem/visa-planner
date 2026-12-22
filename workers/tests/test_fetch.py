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
        Fetcher(client).fetch(LAW_URL)
