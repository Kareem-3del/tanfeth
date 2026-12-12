"""Unit tests for the parts that need no network: validation, scheduling, source handling, scoring, hand-off."""
import json
import time
import zipfile

import pytest

from booklet_lab import claude, engines, pipeline, render, review, settings, sources, tanfeeth


# ------------------------------------------------------------------ claude.py
def test_check_json_accepts_valid_and_names_the_bad_path():
    good = {"summary": "x", "lines": [{"line": 1, "verdict": "correct", "note": ""}], "missing": []}
    claude.check_json(good, review.AUDIT_SCHEMA)
    for bad, where in [({"lines": []}, "summary"),
                       ({**good, "lines": [{"line": "1", "verdict": "correct", "note": ""}]}, "lines[0].line"),
                       ({**good, "lines": [{"line": 1, "verdict": "maybe", "note": ""}]}, "lines[0].verdict")]:
        with pytest.raises(ValueError, match=where.replace("[", r"\[").replace("]", r"\]")):
            claude.check_json(bad, review.AUDIT_SCHEMA)


def test_bucket_makes_the_second_caller_wait():
    bucket = claude.Bucket(per_minute=600)          # 10 tokens a second
    assert bucket.take(600) < 0.1                   # the full allowance is there at start
    start = time.time()
    bucket.take(5)                                  # needs half a second of refill
    assert 0.3 < time.time() - start < 2


def test_bucket_never_blocks_forever_on_an_oversized_request():
    assert claude.Bucket(per_minute=100).take(10_000) < 0.1   # clamped to the capacity


# ----------------------------------------------------------------- sources.py
def test_source_rank_puts_booklet_first_and_bidder_forms_last(tmp_path):
    names = ["ملحق رقم 5 نموذج العقد.pdf", "نطاق العمل المفصل.pdf", "تفاصيل.json", "صور الموقع.pdf",
             "_كراسة الشروط والمواصفات.html"]
    paths = []
    for n in names:
        p = tmp_path / n
        p.write_bytes(b"x")
        paths.append(p)
    ordered = [p.name for p in sorted(paths, key=sources.source_rank)]
    assert ordered == ["_كراسة الشروط والمواصفات.html", "تفاصيل.json", "نطاق العمل المفصل.pdf", "صور الموقع.pdf",
                       "ملحق رقم 5 نموذج العقد.pdf"]


def test_html_text_drops_script_and_style():
    text = sources.html_text("<html><style>p{}</style><script>alert(1)</script><p>نطاق العمل</p><td> 12 </td></html>")
    assert text == "نطاق العمل\n12"


def test_source_blocks_uses_file_id_when_uploaded_and_marks_the_cache_point(tmp_path):
    pdf, html = tmp_path / "a.pdf", tmp_path / "b.html"
    pdf.write_bytes(b"%PDF-1.4")
    html.write_text("<p>نص</p>", encoding="utf-8")
    inline = sources.source_blocks([pdf, html])
    assert inline[1]["source"]["type"] == "base64"
    by_id = sources.source_blocks([pdf, html], {str(pdf): "file_123"})
    assert by_id[1]["source"] == {"type": "file", "file_id": "file_123"}
    assert "cache_control" in by_id[-1] and all("cache_control" not in b for b in by_id[:-1])


def test_unzip_blocks_path_traversal_and_opens_nested_archives(tmp_path):
    inner = tmp_path / "inner.zip"
    with zipfile.ZipFile(inner, "w") as z:
        z.writestr("annex.pdf", b"%PDF")
    outer = tmp_path / "outer.zip"
    with zipfile.ZipFile(outer, "w") as z:
        z.writestr("../escape.txt", "no")
        z.writestr("t1/booklet.html", "<p>x</p>")
        z.write(inner, "t1/annexes.zip")
    dest = tmp_path / "out"
    sources.unzip(outer, dest)
    assert not (tmp_path / "escape.txt").exists()
    assert (dest / "t1" / "booklet.html").exists()
    assert (dest / "t1" / "annexes" / "annex.pdf").exists() and not (dest / "t1" / "annexes.zip").exists()


# ------------------------------------------------------------------ review.py
SOURCE = "يلتزم المتعاقد بتوريد موزع شبكة 48 منفذ مع ضمان المصنع لمدة ثلاث سنوات على جميع الأجهزة الموردة"


def test_verbatim_share_finds_copied_text_and_flags_invented_text():
    assert review.verbatim_share("## عنوان\n- يلتزم المتعاقد بتوريد موزع شبكة 48 منفذ مع ضمان المصنع", SOURCE) == (1, 1)
    assert review.verbatim_share("يلتزم المتعاقد بتوريد طائرة مروحية مع ضمان لمدة عشر سنوات كاملة", SOURCE) == (0, 1)


def test_verbatim_share_ignores_the_extractors_own_notes():
    md = "يلتزم المتعاقد بتوريد موزع شبكة 48 منفذ مع ضمان المصنع\n## ملاحظات الاستخراج\nهذه ملاحظة طويلة من المستخرج ليست من نص الكراسة أبدًا"
    assert review.verbatim_share(md, SOURCE) == (1, 1)


def test_boq_in_text():
    assert review.boq_in_text([{"description": "موزع شبكة 48 منفذ"}, {"description": "طائرة مروحية"}], SOURCE) == (1, 2)


def test_review_score_follows_the_rubric(monkeypatch):
    payload = {"a": "x", "b": "x", "c": "x", "d": "x", "e": ["x"]}
    answer = {"summary": "s", "fields": [
        {"field": "a", "verdict": "faithful", "issue": "", "evidence": "", "proposed_value": ""},
        {"field": "b", "verdict": "partial", "issue": "i", "evidence": "clause 2", "proposed_value": "better"},
        {"field": "c", "verdict": "contradicts", "issue": "i", "evidence": "clause 3", "proposed_value": "fixed"},
        {"field": "d", "verdict": "not_in_booklet", "issue": "", "evidence": "", "proposed_value": ""},
        {"field": "e", "verdict": "generic", "issue": "i", "evidence": "", "proposed_value": "not json"},
        {"field": "ghost", "verdict": "faithful", "issue": "", "evidence": "", "proposed_value": ""}]}
    monkeypatch.setattr(claude, "ask_json", lambda *a, **k: (answer, 1000, 200, 900))
    out = review.review(None, [], payload, boq_accuracy=100)
    assert out["fields_score"] == round((100 + 60 + 0 + 25) / 4)        # d is left out, ghost is ignored
    assert out["score"] == round(0.75 * out["fields_score"] + 0.25 * 100)
    assert [r["field"] for r in out["recommendations"]] == ["c", "b"]   # contradiction first; e dropped (list field, not JSON)
    assert out["counts"]["not_in_booklet"] == 1 and out["unrated"] == []
    assert review.review(None, [], payload, boq_accuracy=None)["score"] == out["fields_score"]  # no BoQ -> fields only


def test_boq_audit_counts_by_line_even_when_item_numbers_repeat(monkeypatch):
    items = [{"item_no": "1", "description": "a"}, {"item_no": "1", "description": "b"}]
    answer = {"summary": "s", "lines": [{"line": 1, "verdict": "correct", "note": ""},
                                        {"line": 2, "verdict": "wrong_quantity", "note": "source says 5"}],
              "missing": [{"description": "c", "unit": "عدد", "quantity": "1"}]}
    monkeypatch.setattr(claude, "ask_json", lambda *a, **k: (answer, 10, 5, 0))
    out = review.audit_boq(None, [], {"items": items})
    assert (out["correct"], out["lines"], len(out["missing"]), out["accuracy"]) == (1, 2, 1, 33)


# ---------------------------------------------------------------- tanfeeth.py
def item(section, n):
    return {"section": section, "item_no": str(n), "description": f"بند {n}", "specs": "", "unit": "عدد", "quantity": "2", "notes": ""}


def test_build_brief_makes_one_table_per_section():
    brief = tanfeeth.build_brief({"scope_md": "نطاق", "specs_md": "شروط", "boq": {"items": [item("أ", 1), item("أ", 2), item("ب", 1)]}})
    assert [t["name"] for t in brief["boqTables"]] == ["أ", "ب"]
    assert brief["boqTables"][0]["rows"][1]["وصف البند"] == "بند 2"


def test_build_brief_merges_when_there_are_more_sections_than_the_api_takes():
    brief = tanfeeth.build_brief({"boq": {"items": [item(f"قسم {i}", 1) for i in range(25)]}})
    assert len(brief["boqTables"]) == 1 and brief["boqTables"][0]["columns"][0] == "القسم"


def test_build_brief_refuses_to_send_a_section_the_api_would_reject():
    with pytest.raises(tanfeeth.TanfeethError, match="characters"):
        tanfeeth.build_brief({"scope_md": "x" * 120_001, "boq": {"items": []}})


# ------------------------------------------------------------------ render.py
def test_boq_workbook_has_rtl_sheet_numbers_and_total_formula(tmp_path):
    from openpyxl import load_workbook
    out = tmp_path / "boq.xlsx"
    render.write_boq({"project_name": "م", "tender_number": "1", "entity": "ج",
                      "items": [item("أ", 1), {**item("أ", 2), "quantity": "1,500"}, {**item("ب", 1), "quantity": "مقطوعية"}]}, out)
    ws = load_workbook(out).active
    assert ws.sheet_view.rightToLeft
    values = [[c.value for c in row] for row in ws.iter_rows(min_row=5)]
    quantities = [r[5] for r in values if isinstance(r[0], int)]
    assert quantities == [2.0, 1500.0, "مقطوعية"]
    assert any(isinstance(r[7], str) and r[7].startswith("=SUM(") for r in values)


# ---------------------------------------------------------------- pipeline.py
def test_usage_adds_up_and_prices_only_what_has_a_price():
    priced = type("E", (), {"provider": "claude", "price": engines.PRICE})()
    unpriced = type("E", (), {"provider": "openai", "price": None})()
    job = {"opts": {"fast": False}}
    pipeline.add_usage(job, priced, 1_000_000, 0, 0)
    assert job["usage"]["cost"] == 8.0
    pipeline.add_usage(job, priced, 1_000_000, 1_000_000, 100_000)       # a fully cached read plus 100k output
    assert (job["usage"]["input"], job["usage"]["cached"], job["usage"]["output"], job["usage"]["cost"]) == (2_000_000, 1_000_000, 100_000, 12.2)
    pipeline.add_usage(job, unpriced, 500_000, 0, 10_000)                 # counted, but left out of the estimate
    assert job["usage"]["cost"] == 12.2 and job["usage"]["unpriced"] == 1 and job["usage"]["by_provider"] == {"claude": 2, "openai": 1}
    fast = {"opts": {"fast": True}}
    pipeline.add_usage(fast, priced, 1_000_000, 0, 0)
    assert fast["usage"]["cost"] == 16.0


def test_export_has_one_row_per_run(monkeypatch):
    # the reviewer acting 15 minutes later must not count as processing time
    job = {"state": "done", "started": 1.0, "finished": 9.0, "title": "t", "source": {"Tender": "261", "Tokens": "1,000"},
           "log": [{"t": 1.0, "stage": "intake", "msg": "Received"}, {"t": 9.0, "stage": "complete", "msg": "3 deliverables released"},
                   {"t": 900.0, "stage": "review", "msg": "1 recommendation(s) accepted by the reviewer"}],  # noqa: E501
           "result": {"items": 4}, "audit": {"state": "done", "accuracy": 100},
           "review": {"state": "done", "score": 93, "fields_score": 91, "history": [{"score": 50}],
                      "counts": {"faithful": 24}, "recs": [{"status": "pending"}]}}
    monkeypatch.setattr(pipeline, "JOBS", {"abcd1234": job})
    lines = pipeline.export_csv().strip().splitlines()
    assert len(lines) == 2 and lines[1].startswith("abcd1234,261,t,done,8,")
    row = pipeline.summary("abcd1234", job)
    assert (row["first_score"], row["score"], row["pending"], row["boq_accuracy"]) == (50, 93, 1, 100)
    assert json.dumps(pipeline.stats())                           # serialisable for the API


def test_account_errors_are_not_mistaken_for_unreadable_files(tmp_path):
    page = tmp_path / "booklet.html"
    page.write_text("<p>نص</p>", encoding="utf-8")

    class OutOfCredit:
        def count(self, path):
            raise RuntimeError("Your credit balance is too low")

    class BrokenFile:
        def count(self, path):
            raise engines.Unreadable("The PDF specified was not valid.")

    with pytest.raises(RuntimeError, match="credit balance"):          # an account problem stops the run loudly
        sources.select_sources(OutOfCredit(), [page])
    with pytest.raises(RuntimeError, match="unreadable"):              # a broken file is named in the error
        sources.select_sources(BrokenFile(), [page])


def test_openai_blocks_mirror_the_claude_ones(tmp_path):
    pdf, html = tmp_path / "a.pdf", tmp_path / "b.html"
    pdf.write_bytes(b"%PDF-1.4")
    html.write_text("<p>نص</p>", encoding="utf-8")
    engine = engines.OpenAIEngine("sk-test", "gpt-5")
    inline = engine.blocks([pdf, html])
    assert [b["type"] for b in inline] == ["input_text", "input_file", "input_text"]
    assert inline[1]["file_data"].startswith("data:application/pdf;base64,") and inline[1]["filename"] == "a.pdf"
    assert engine.blocks([pdf, html], {str(pdf): "file_9"})[1] == {"type": "input_file", "file_id": "file_9"}
    assert "نص" in inline[2]["text"]


def test_roles_default_to_claude_and_keep_a_saved_choice(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "FILE", tmp_path / "settings.json")
    monkeypatch.setattr(settings, "DATA", tmp_path)
    assert settings.roles() == {"extract": {"provider": "claude", "model": "claude-fable-5-2"}, "review": {"provider": "claude", "model": "claude-fable-5-2"}}
    settings.save_roles({"review": {"provider": "openai", "model": ""}, "extract": {"provider": "nonsense"}})
    assert settings.roles()["review"] == {"provider": "openai", "model": "gpt-5"}      # empty model -> the provider's default
    assert settings.roles()["extract"]["provider"] == "claude"                           # an unknown provider is ignored


def test_a_missing_key_is_reported_as_such(monkeypatch):
    monkeypatch.setattr(settings, "key", lambda provider: None)
    with pytest.raises(engines.MissingKey, match="OpenAI"):
        engines.make({"provider": "openai", "model": "gpt-5"})


def test_sources_fit_the_smaller_engine_window(tmp_path):
    """A tender larger than one request can carry loses its lowest-priority files instead of failing the run."""
    class Small:
        source_budget = 100

        def count(self, path):
            return 60

    files = [tmp_path / f"{n}.txt" for n in ("a", "b", "c")]
    for f in files:
        f.write_text("x")
    kept, skipped, tokens, _ = sources.select_sources(Small(), files)
    assert len(kept) == 1 and tokens == 60 and len(skipped) == 2
    assert engines.OpenAIEngine("k", "gpt-5").source_budget < engines.ClaudeEngine("k", "claude-fable-5-2").source_budget


def test_retry_resumes_at_the_failed_step(tmp_path, monkeypatch):
    monkeypatch.setattr(pipeline, "OUT", tmp_path)
    job_dir = tmp_path / "abcd1234"
    job_dir.mkdir()
    (job_dir / "result.json").write_text(json.dumps({"boq": {"items": []}}), encoding="utf-8")
    job = pipeline.JOBS["abcd1234"] = {
        "state": "done", "stage": "complete", "log": [], "checks": [], "title": "T", "source": {"File": "t.pdf"},
        "opts": {"comp": "auto", "auto": False}, "result": {"items": 3}, "audit": {"state": "done", "accuracy": 100},
        "smartfill": {"state": "error", "error": "Tanfeeth API 403"}}
    assert pipeline.failed_step(job) == "handoff"
    calls = []
    monkeypatch.setattr(pipeline.tanfeeth, "create_competition", lambda title, test=False: calls.append("create") or "c" * 36)
    monkeypatch.setattr(pipeline.tanfeeth, "smart_fill", lambda result, comp: calls.append("fill") or {"payload": {"a": "b"}, "generatedBy": "ai"})
    monkeypatch.setattr(pipeline.tanfeeth, "delete_competition", lambda comp: calls.append("delete"))
    monkeypatch.setattr(pipeline, "run_review", lambda job, job_dir, key, auto: calls.append("review") or job.update(review={"state": "done"}))
    monkeypatch.setattr(pipeline, "run_job", lambda *a, **k: calls.append("extract"))
    try:
        pipeline.retry("abcd1234", "")
        for _ in range(100):
            if not pipeline.is_busy(job) and "review" in calls:
                break
            time.sleep(0.02)
        assert calls == ["create", "fill", "delete", "review"]          # no extraction, no audit
        assert job["result"] == {"items": 3} and job["audit"]["state"] == "done"
        assert job["smartfill"]["state"] == "done" and pipeline.failed_step(job) is None
    finally:
        pipeline.JOBS.pop("abcd1234", None)


def test_a_failed_extraction_keeps_the_requests_that_finished(tmp_path):
    from booklet_lab import extract

    class Engine:
        model, provider, supports_fast = "m", "x", False
        asked = []

        def blocks(self, paths, ids):
            return []

        def ask(self, docs, prompt, label, fast, effort, on_start=None, **hooks):
            self.asked.append(label)
            if on_start:
                on_start()
            if label == "المواصفات والشروط" and len(self.asked) < 3:
                raise RuntimeError("boom")
            return "نص", 10, 5, 0

    src = tmp_path / "b.txt"
    src.write_text("x", encoding="utf-8")
    engine = Engine()
    with pytest.raises(RuntimeError):
        extract.process(src, tmp_path / "out", engine, {"specs", "scope"})
    assert extract.part_file(tmp_path / "out", "scope").exists()
    engine.asked.clear()
    engine.asked.extend(["x", "x"])                       # the second attempt lets specs through
    try:
        extract.process(src, tmp_path / "out", engine, {"specs", "scope"})
    except Exception as e:  # rendering needs Chrome, which the test machine may not have
        assert "boom" not in str(e)
    assert engine.asked[2:] == ["المواصفات والشروط"]       # scope was not asked for again


def test_lookup_finds_the_latest_run_of_a_tender(monkeypatch):
    monkeypatch.setattr(pipeline, "JOBS", {
        "aaaaaaaa": {"state": "done", "started": 1, "log": [], "title": "old", "source": {"Tender": "26113", "Etimad key": "K1"}},
        "bbbbbbbb": {"state": "done", "started": 2, "log": [], "title": "new", "source": {"Tender": "26113"},
                     "result": {"items": 4, "files": []}, "audit": {"state": "done", "correct": 4, "lines": 4, "missing": []},
                     "review": {"state": "done", "score": 88}},
        "cccccccc": {"state": "error", "started": 3, "log": [], "title": "x", "source": {"Tender": "999"}, "error": "boom"}})
    found = pipeline.lookup(["26113", "nope"], ["K1"])
    assert found["refs"]["26113"]["id"] == "bbbbbbbb" and found["refs"]["26113"]["score"] == 88
    assert found["refs"]["26113"]["audit"] == {"state": "done", "correct": 4, "lines": 4, "missing": 0}
    assert "nope" not in found["refs"] and found["keys"]["K1"]["id"] == "aaaaaaaa"
    assert pipeline.run_brief("cccccccc", pipeline.JOBS["cccccccc"])["retry_from"] == "extraction"


def test_a_kept_test_project_is_filled_and_not_deleted(tmp_path, monkeypatch):
    monkeypatch.setattr(pipeline, "TANFEETH_WEB_URL", "https://portal.example")
    (tmp_path / "result.json").write_text(json.dumps({"boq": {"items": []}}), encoding="utf-8")
    job = {"state": "done", "stage": "complete", "log": [], "title": "T", "source": {}, "opts": {}}
    calls = []
    monkeypatch.setattr(pipeline.tanfeeth, "create_competition", lambda title, test=False: calls.append(f"create test={test}") or "c" * 36)
    monkeypatch.setattr(pipeline.tanfeeth, "smart_fill", lambda result, comp: {"payload": {"a": "b"}, "generatedBy": "ai"})
    monkeypatch.setattr(pipeline.tanfeeth, "save_proposal",
                        lambda result, resp, comp, etimad=None: calls.append(f"save {etimad}") or list(resp["payload"]))
    monkeypatch.setattr(pipeline.tanfeeth, "booklet_pdf", lambda comp: calls.append("booklet") or b"%PDF-1.7 booklet")
    monkeypatch.setattr(pipeline.tanfeeth, "delete_competition", lambda comp: calls.append("delete"))
    monkeypatch.setattr(pipeline, "run_review", lambda *a: calls.append("review"))
    pipeline.handoff(job, tmp_path, "", "auto-keep", False)
    assert calls == ["create test=True", "save {}", "booklet", "review"]   # tagged as a test, filled, printed, never deleted
    booklet = job["tanfeeth"].pop("booklet")
    assert job["tanfeeth"] == {"id": "c" * 36, "url": f"https://portal.example/portal/competitions/{'c' * 36}/tender", "saved": 1}
    assert booklet["url"].endswith(".pdf") and (tmp_path / pipeline.BOOKLET_PDF).read_bytes().startswith(b"%PDF")


def test_the_cover_facts_and_activity_come_from_etimad(tmp_path):
    from booklet_lab import etimad
    details = tmp_path / "تفاصيل.json"
    details.write_text(json.dumps({"classification": {"pairs": {"نشاط المنافسة": "\u200fخدمات التأجير"}}}, ensure_ascii=False),
                       encoding="utf-8")
    assert etimad.tender_activities([tmp_path / "a.pdf", details]) == ["خدمات التأجير"]
    assert etimad.tender_activities([tmp_path / "a.pdf"]) == []
    details.write_text(json.dumps({"basicInfo": {"اسم المنافسة": "توريد", "رقم المنافسة": "26113"},
                                   "classification": {"pairs": {"نشاط المنافسة": "خدمات التأجير"}}}, ensure_ascii=False),
                       encoding="utf-8")
    assert etimad.tender_facts([details]) == {"title": "توريد", "agencyTenderNumber": "26113", "activities": ["خدمات التأجير"]}


def test_merge_proposal_keeps_filled_fields_and_drops_guessed_dates():
    from booklet_lab import tanfeeth
    resp = {"payload": {"purpose": "p", "scope": "s", "offersOpeningDate": "2026-01-01", "kept": "new"},
            "groundedKeys": ["purpose"], "similarPayload": {"scope": "from similar", "siteVisitDate": "x"}}
    assert tanfeeth.merge_proposal(resp, {"kept": "old"}) == {"scope": "from similar", "purpose": "p"}


def test_wizard_boq_makes_one_titled_table_per_section():
    from booklet_lab import tanfeeth
    item = lambda sec, no: {"section": sec, "item_no": no, "description": "d", "specs": "sp", "unit": "u", "quantity": "2", "notes": ""}  # noqa: E731
    tables = tanfeeth.wizard_boq({"boq": {"items": [item("المواد", "1"), item("الإلكترونيات", "2"), item("المواد", "3")]}})
    assert [t["name"] for t in tables] == ["المواد", "الإلكترونيات"]
    assert tables[0]["rows"][0] == {"itemNo": "1", "category": "", "item": "d", "unit": "u", "quantity": 2.0, "description": "", "specifications": "sp"}
    assert len(tables[0]["rowMeta"]) == 2


def test_only_accepted_corrections_send_their_rule_once(tmp_path, monkeypatch):
    sent = []
    monkeypatch.setattr(pipeline.tanfeeth, "add_rule", lambda field, text, source: sent.append((field, text, source)) or f"id-{field}")
    recs = [{"field": "a", "status": "accepted", "rule": "قاعدة عامة للحقل"}, {"field": "b", "status": "pending", "rule": "x"},
            {"field": "c", "status": "accepted", "rule": ""}, {"field": "d", "status": "accepted", "rule": "y", "rule_id": "old"}]
    job = {"log": [], "review": {"recs": recs}}
    assert pipeline.push_rules(job, tmp_path, recs) == 1 and pipeline.push_rules(job, tmp_path, recs) == 0
    assert sent == [("a", "قاعدة عامة للحقل", f"booklet-lab {tmp_path.name}")] and recs[0]["rule_id"] == "id-a"


def test_tanfeeth_login_is_reused_until_it_expires(monkeypatch):
    from booklet_lab import tanfeeth
    calls = []
    monkeypatch.setenv("TANFEETH_EMAIL", "a@b.c")
    monkeypatch.setenv("TANFEETH_PASSWORD", "x")
    monkeypatch.setattr(tanfeeth, "_TOKEN", {})
    monkeypatch.setattr(tanfeeth, "_call", lambda *a, **k: calls.append(1) or {"tokens": {"accessToken": f"t{len(calls)}", "expiresIn": 900}})
    assert [tanfeeth.login() for _ in range(5)] == ["t1"] * 5 and len(calls) == 1   # /auth/login is rate-limited
