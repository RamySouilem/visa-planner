from visa_workers.diff import summarize_diff


def test_lists_removed_added_lines_and_new_numbers():
    old = "Title\nThe salary must be at least 50 percent.\nUnchanged"
    new = "Title\nThe salary must be at least 52 percent.\nUnchanged"
    assert summarize_diff(old, new) == (
        "- The salary must be at least 50 percent.\n"
        "+ The salary must be at least 52 percent.\n"
        "\n"
        "New numbers: 52"
    )


def test_truncates_long_diffs():
    old = "\n".join(f"line {i}" for i in range(100))
    new = "\n".join(f"row {i}" for i in range(100))
    summary = summarize_diff(old, new, max_lines=4)
    assert summary.splitlines()[4] == "… 196 more changed lines"


def test_identical_text():
    assert summarize_diff("a", "a") == "Only whitespace or layout changed."
