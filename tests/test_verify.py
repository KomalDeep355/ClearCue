from app.qa.verify import quote_in_text, verify_evidence

TEXT = "We share limited usage data with advertising partners so that they can show you relevant ads."
CLAUSES = {"c1": {"id": "c1", "text": TEXT, "section": "Sharing"}}


def test_exact_and_whitespace_tolerant():
    assert quote_in_text("limited usage data with advertising partners", TEXT)
    assert quote_in_text("limited  usage data\nwith advertising partners", TEXT)


def test_invented_quote_rejected():
    assert not quote_in_text("we sell your data to brokers", TEXT)


def test_wrong_clause_id_is_repaired_and_fake_dropped():
    ev = [{"clause_id": "c9", "quote": "advertising partners so that they can show you relevant ads"},
          {"clause_id": "c1", "quote": "we sell your data to brokers"}]
    out, warnings = verify_evidence(ev, CLAUSES, TEXT)
    assert len(out) == 1 and out[0]["clause_id"] == "c1" and out[0]["start"] >= 0
    assert warnings
