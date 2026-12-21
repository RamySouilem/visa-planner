from visa_workers.fingerprint import check_for_change, fingerprint, normalize_text


def test_normalize_collapses_whitespace_and_nbsp() -> None:
    assert normalize_text("  50\u00a0700   Euro\n\n brutto ") == "50 700 Euro brutto"


def test_layout_only_changes_keep_the_same_fingerprint() -> None:
    assert fingerprint("Mindestgehalt: 50.700 Euro") == fingerprint(
        "Mindestgehalt:\n  50.700  Euro"
    )


def test_first_snapshot_is_not_a_change() -> None:
    result = check_for_change(None, "Mindestgehalt: 50.700 Euro")
    assert result.changed is False
    assert result.previous is None


def test_new_amount_is_a_change() -> None:
    before = fingerprint("Mindestgehalt: 50.700 Euro")
    result = check_for_change(before, "Mindestgehalt: 53.100 Euro")
    assert result.changed is True
    assert result.previous == before
    assert result.current != before


def test_same_text_is_not_a_change() -> None:
    before = fingerprint("Mindestgehalt: 50.700 Euro")
    assert check_for_change(before, "Mindestgehalt: 50.700 Euro").changed is False
