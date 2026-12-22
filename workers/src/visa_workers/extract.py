"""Extract the readable text of an official source page, without navigation and scripts."""

from __future__ import annotations

import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

# Tags whose text is never content.
_SKIP = {"script", "style", "noscript", "template", "svg", "nav", "header", "footer", "form"}
# Tags that end a line of text.
_BLOCK = {
    "p", "div", "li", "tr", "br", "h1", "h2", "h3", "h4", "h5", "h6", "dt", "dd", "table",
    "section", "article", "main", "td", "th",
}  # fmt: skip
_VOID = {
    "br",
    "img",
    "hr",
    "meta",
    "link",
    "input",
    "area",
    "base",
    "col",
    "embed",
    "source",
    "wbr",
}

# The element that holds the content on each publisher's pages, as (attribute, value). The watcher
# falls back to <main> and then to the whole body when the element is missing, so a redesign
# produces one noisy alert instead of silence.
CONTENT_REGIONS: dict[str, tuple[str, str]] = {
    "www.gesetze-im-internet.de": ("class", "jnnorm"),
    "www.deutsche-rentenversicherung.de": ("id", "content"),
    "www.destatis.de": ("id", "content"),
}


class _TextCollector(HTMLParser):
    def __init__(self, region: tuple[str, str] | None) -> None:
        super().__init__(convert_charrefs=True)
        self.region = region
        self.skip_depth = 0
        self.region_depth = 0  # >0 while inside the content region
        self.main_depth = 0
        self.found_region = False
        self.parts: dict[str, list[str]] = {"region": [], "main": [], "body": []}

    def _matches_region(self, attrs: list[tuple[str, str | None]]) -> bool:
        if self.region is None:
            return False
        name, wanted = self.region
        for key, value in attrs:
            if key == name and value is not None:
                if name == "class" and wanted in value.split():
                    return True
                if name != "class" and value == wanted:
                    return True
        return False

    def _newline(self) -> None:
        for key in self._active():
            self.parts[key].append("\n")

    def _active(self) -> list[str]:
        active = ["body"]
        if self.main_depth:
            active.append("main")
        if self.region_depth:
            active.append("region")
        return active

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in _VOID:
            if tag == "br":
                self._newline()
            return
        if self.skip_depth or tag in _SKIP:
            self.skip_depth += 1
            return
        if self.region_depth:
            self.region_depth += 1
        elif self._matches_region(attrs):
            self.region_depth = 1
            self.found_region = True
        if self.main_depth:
            self.main_depth += 1
        elif tag == "main":
            self.main_depth = 1
        if tag in _BLOCK:
            self._newline()

    def handle_endtag(self, tag: str) -> None:
        if tag in _VOID:
            return
        if self.skip_depth:
            self.skip_depth -= 1
            return
        if tag in _BLOCK:
            self._newline()
        if self.region_depth:
            self.region_depth -= 1
        if self.main_depth:
            self.main_depth -= 1

    def handle_data(self, data: str) -> None:
        if self.skip_depth:
            return
        # Line breaks in the HTML source are not line breaks on the page; only blocks are.
        text = re.sub(r"\s+", " ", data)
        for key in self._active():
            self.parts[key].append(text)


def _tidy(parts: list[str]) -> str:
    lines = (" ".join(line.split()) for line in "".join(parts).split("\n"))
    return "\n".join(line for line in lines if line)


def extract_text(html: str, url: str) -> tuple[str, str]:
    """Return the page's content text, one block per line, and which part of the page it came
    from: "region" (the publisher's content element), "main" or "body"."""
    collector = _TextCollector(CONTENT_REGIONS.get(urlsplit(url).hostname or ""))
    collector.feed(html)
    collector.close()
    for scope in ("region", "main", "body"):
        text = _tidy(collector.parts[scope])
        if text:
            return text, scope
    return "", "body"
