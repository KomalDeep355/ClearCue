from pathlib import Path

from app.ingest.segment import segment

SAMPLE = (Path(__file__).resolve().parent.parent / "data/policies/acme-notes-sample.txt").read_text(encoding="utf-8")


def test_offsets_point_back_to_original_text():
    clauses = segment(SAMPLE)
    assert len(clauses) > 15
    for c in clauses:
        assert SAMPLE[c.start:c.end] == c.text


def test_sections_are_tracked():
    clauses = segment(SAMPLE)
    retention = [c for c in clauses if "24 months" in c.text][0]
    assert retention.section == "Retention"
