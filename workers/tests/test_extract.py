from conftest import law_page

from visa_workers.extract import extract_text

LAW_URL = "https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html"


def test_reads_only_the_law_text_on_gesetze_im_internet():
    text, scope = extract_text(law_page(), LAW_URL)
    assert scope == "region"
    assert text.splitlines() == [
        "§ 18g Blaue Karte EU",
        "(1) Einer Ausländerin wird eine Blaue Karte EU erteilt, wenn das Gehalt mindestens 50"
        " Prozent der jährlichen Bezugsgröße beträgt.",
        "(2) Absatz 2 bleibt.",
    ]


def test_skips_scripts_navigation_and_footer_without_a_region():
    html = "<html><body><nav>Menu</nav><script>x()</script><p>Rate: 18,6 %</p><footer>F</footer>"
    assert extract_text(html, "https://example.org/x") == ("Rate: 18,6 %", "body")


def test_falls_back_to_main_when_the_region_is_missing():
    html = "<body><div>Banner</div><main><h2>Beitragssatz</h2><p>18,6 Prozent</p></main></body>"
    text, scope = extract_text(html, LAW_URL)
    assert (text, scope) == ("Beitragssatz\n18,6 Prozent", "main")


def test_decodes_entities_and_handles_br():
    html = '<div class="jnnorm">69&#160;750&nbsp;Euro<br>j&auml;hrlich</div>'
    text, _ = extract_text(html, LAW_URL)
    assert text == "69 750 Euro\njährlich"


def test_keeps_spaces_between_inline_elements():
    html = '<div class="jnnorm"><p><b>69 750</b> Euro <i>jährlich</i></p></div>'
    assert extract_text(html, LAW_URL)[0] == "69 750 Euro jährlich"
