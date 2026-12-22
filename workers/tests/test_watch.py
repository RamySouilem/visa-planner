import json

import httpx
from conftest import law_page

from visa_workers.alerts import ChangeAlert, GitHubIssueNotifier, PrintNotifier
from visa_workers.fetch import Fetcher
from visa_workers.store import MemoryStore, WatchedSource
from visa_workers.watch import watch_sources

LAW_URL = "https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html"
SOURCE = WatchedSource("s1", "de-aufenthg-18g", LAW_URL, "§ 18g AufenthG", "BMJ")


def run(client, store, notifier):
    return watch_sources(store, Fetcher(client), notifier)


def test_first_run_stores_a_snapshot_without_alerting(client):
    store, notifier = MemoryStore(sources=[SOURCE]), PrintNotifier()
    report = run(client, store, notifier)
    assert report.first_snapshots == ["de-aufenthg-18g"]
    assert len(store.snapshots["s1"]) == 1
    assert notifier.sent == []


def test_unchanged_page_stores_nothing_new(client):
    store, notifier = MemoryStore(sources=[SOURCE]), PrintNotifier()
    run(client, store, notifier)
    report = run(client, store, notifier)
    assert report.unchanged == ["de-aufenthg-18g"]
    assert len(store.snapshots["s1"]) == 1


def test_layout_change_outside_the_law_text_is_ignored(client, pages):
    store, notifier = MemoryStore(sources=[SOURCE]), PrintNotifier()
    run(client, store, notifier)
    pages[LAW_URL] = (200, "text/html", law_page().replace("Impressum", "Kontakt · Impressum"))
    assert run(client, store, notifier).unchanged == ["de-aufenthg-18g"]


def test_content_change_records_a_change_and_alerts(client, pages):
    store, notifier = MemoryStore(sources=[SOURCE]), PrintNotifier()
    run(client, store, notifier)
    pages[LAW_URL] = (200, "text/html", law_page("52"))
    report = run(client, store, notifier)

    assert report.changed == ["de-aufenthg-18g"]
    assert len(store.snapshots["s1"]) == 2
    (_, prev_id, new_id, summary) = store.changes[0]
    assert (prev_id, new_id) == (store.snapshots["s1"][0].id, store.snapshots["s1"][1].id)
    assert (
        "+ (1) Einer Ausländerin wird eine Blaue Karte EU erteilt, wenn das Gehalt mindestens 52"
        in summary
    )
    assert summary.endswith("New numbers: 52")
    assert notifier.sent[0].title == "Official source changed: § 18g AufenthG"


def test_fetch_errors_are_reported_and_other_sources_continue(client):
    broken = WatchedSource(
        "s2", "broken", "https://www.gesetze-im-internet.de/gone.html", "Gone", "BMJ"
    )
    store = MemoryStore(sources=[broken, SOURCE])
    report = run(client, store, PrintNotifier())
    assert report.errors == [
        "broken: https://www.gesetze-im-internet.de/gone.html answered HTTP 404"
    ]
    assert report.first_snapshots == ["de-aufenthg-18g"]


def test_github_notifier_opens_a_labelled_issue():
    requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(201, json={"number": 1})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    alert = ChangeAlert(source=SOURCE, summary="+ new", change_id="c1", extracted_from="main")
    GitHubIssueNotifier(client, "owner/repo", "test-token").send(alert)

    (request,) = requests
    assert str(request.url) == "https://api.github.com/repos/owner/repo/issues"
    assert request.headers["authorization"] == "Bearer test-token"
    payload = json.loads(request.content)
    assert payload["labels"] == ["source-change"]
    assert "```diff\n+ new\n```" in payload["body"]
    assert "page layout may have changed" in payload["body"]


def test_alert_body_keeps_backticks_from_the_page_inside_the_code_block():
    summary = "+ ```\n+ [click](https://example.com) @someone"
    body = ChangeAlert(source=SOURCE, summary=summary, change_id="c1", extracted_from="region").body
    assert f"````diff\n{summary}\n````\n" in body
