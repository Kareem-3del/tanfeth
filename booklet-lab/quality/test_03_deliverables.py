"""The specifications and scope deliverables against the booklet: nothing dropped, nothing reworded, numbers kept.

The lab asks the model to copy the booklet word for word (extract.VERBATIM). These tests hold it to that using the
booklet page itself: every clause heading, the opening of every clause body, and every percentage must be there.
"""
import re

import pytest

import etimad_truth as et

COVERAGE_MIN = 0.95


def both(case) -> str:
    return et.norm(case.result.get("specs_md", "") + "\n" + case.result.get("scope_md", ""))


def _clauses(booklet) -> list[tuple[int, str, str]]:
    return [(n, t, x) for n, (t, x) in sorted(booklet.clauses.items())]


# ------------------------------------------------------------------ the files
@pytest.mark.parametrize("name", ["المواصفات-والشروط.pdf", "نطاق-العمل.pdf", "جدول-الكميات.xlsx"])
def test_deliverable_written(lab, name):
    p = lab.run_dir / name
    assert p.exists() and p.stat().st_size > 2000, f"{name} missing or empty"
    head = p.read_bytes()[:4]
    assert head == (b"%PDF" if name.endswith(".pdf") else b"PK\x03\x04"), f"{name} is not a real {p.suffix} file"


@pytest.mark.parametrize("name", ["المواصفات-والشروط.pdf", "نطاق-العمل.pdf"])
def test_pdf_text_is_real_arabic(lab, name):
    """The PDF's text layer must read back as Arabic (not boxes or reversed glyphs) and name the tender."""
    text = et.pdf_text(lab.run_dir / name)
    if not text:
        pytest.skip("pdftotext not available")
    arabic = len(re.findall(r"[ء-ي]", text))
    assert arabic > 200, f"{name}: only {arabic} Arabic letters in the text layer"
    words = [w for w in et.norm(lab.name).split() if len(w) > 3][:4]
    assert any(w in et.norm(text) for w in words), f"{name}: the tender name does not appear in the text"


# ------------------------------------------------------------------ clause coverage
def test_every_clause_heading_is_kept(lab, booklet):
    text = both(lab)
    missing = [f"{n} - {t}" for n, t, _ in _clauses(booklet) if et.norm(t) not in text]
    share = 1 - len(missing) / max(1, len(booklet.clauses))
    assert not missing, f"{len(missing)} of {len(booklet.clauses)} clause headings missing ({share:.0%} kept): {missing[:12]}"


def test_clause_numbers_are_the_booklets(lab, booklet):
    """«### 41 - الضمان الابتدائي» must carry the booklet's own number, not a renumbering."""
    md = lab.result.get("specs_md", "") + "\n" + lab.result.get("scope_md", "")
    heads = {et.norm(t): int(n) for n, t in re.findall(r"^#+\s*(\d+)\s*-\s*(.+?)\s*$", md, re.M)}
    bad = [f"«{t}»: booklet {n}, lab {heads[et.norm(t)]}" for n, t, _ in _clauses(booklet)
           if et.norm(t) in heads and heads[et.norm(t)] != n]
    assert not bad, "renumbered clauses: " + "; ".join(bad[:10])


def test_clause_bodies_are_kept_word_for_word(lab, booklet):
    """The first 60 characters of each clause body must be found as they are."""
    text = both(lab)
    with_tables = booklet.table_clauses          # a table read as a line of text has no reliable order
    checked, missing = 0, []
    for n, t, body in _clauses(booklet):
        b = et.norm(body.split("القسم ")[0])
        if n in with_tables or len(b) < 30:
            continue
        checked += 1
        if b[:60] not in text:
            missing.append(f"{n} - {t}: «{body[:50]}…»")
    share = 1 - len(missing) / max(1, checked)
    assert share >= COVERAGE_MIN, f"{len(missing)}/{checked} clause bodies not found word for word ({share:.0%}): {missing[:8]}"


def test_every_percentage_in_the_booklet_is_kept(lab, booklet):
    """Guarantee rates, penalty rates and caps are the numbers a bidder prices on."""
    text = both(lab)
    pct = set()
    for _, _, body in _clauses(booklet):
        pct |= {p.replace(" ", "") for p in re.findall(r"\d+(?:\.\d+)?\s*%", body.translate(et.AR_DIGITS))}
    missing = sorted(p for p in pct if p not in text.replace(" ", ""))
    assert not missing, f"percentages in the booklet but not in the deliverables: {missing}"


def test_bracketed_values_are_kept(lab, booklet):
    """Values the entity typed into the template ([6%], (25) يوم, (90) تسعين يومًا) are the tender-specific facts."""
    text = both(lab).replace(" ", "")
    vals = set()
    for _, _, body in _clauses(booklet):
        vals |= set(re.findall(r"[\[(]\s*(\d+(?:\.\d+)?)\s*%?\s*[\])]", body.translate(et.AR_DIGITS)))
    missing = sorted((v for v in vals if v not in text), key=float)
    assert not missing, f"typed-in values missing from the deliverables: {missing}"


def test_special_conditions_are_kept(lab, booklet):
    part = next((v for k, v in booklet.parts.items() if "الشروط الخاصة" in k), "")
    if len(part) < 20 or et.norm(part) in ("حسب المرفق",):
        pytest.skip("no special conditions text in the booklet page")
    sentences = [s for s in re.split(r"(?<=[.:؛])\s+|•", part) if len(s.strip()) > 25]
    text = both(lab)
    lost = [s.strip()[:60] for s in sentences if et.norm(s)[:50] not in text]
    assert len(lost) <= len(sentences) * (1 - COVERAGE_MIN), f"{len(lost)}/{len(sentences)} special conditions lost: {lost[:5]}"


# ------------------------------------------------------------------ scope specifics
def test_scope_states_duration_and_place(lab, booklet):
    scope = et.norm(lab.result.get("scope_md", ""))
    d = (lab.tender.details or {}).get("_class", {})
    place = d.get("مكان التنفيذ", "").split()[-1:] if d.get("مكان التنفيذ") else []
    prog = booklet.by_title("برنامج")
    problems = []
    if place and et.norm(place[0]) not in scope:
        problems.append(f"execution place «{place[0]}» not in the scope")
    if prog and len(et.norm(prog[2])) > 30 and et.norm(prog[2])[:50] not in scope:
        problems.append(f"programme clause {prog[0]} «{prog[2][:50]}…» not in the scope")
    assert not problems, "; ".join(problems)


def test_extraction_notes_are_kept_apart(lab):
    """The model's own notes go last, under «## ملاحظات الاستخراج», never mixed into booklet text."""
    bad = []
    for key in ("specs_md", "scope_md"):
        md = lab.result.get(key, "")
        heads = [h for h in re.findall(r"^##\s+(.+)$", md, re.M)]
        if "ملاحظات الاستخراج" in md:
            if not heads or "ملاحظات الاستخراج" not in heads[-1]:
                bad.append(f"{key}: notes are not the last section")
        for phrase in ("ترجيحًا", "ترجيحا", "لم أجد", "لم يرد في المصدر", "I could not", "the source"):
            body = md.split("ملاحظات الاستخراج")[0]
            if phrase in body:
                bad.append(f"{key}: «{phrase}» appears inside the copied text")
    assert not bad, "; ".join(bad)


def test_specs_leave_out_the_scope(lab, booklet):
    """SPECS_PROMPT excludes the detailed scope; a copy of it in the specs doubles the PDF and confuses smart fill."""
    scope_clause = booklet.by_title("نطاق", "عمل", "المشروع")
    if not scope_clause or len(et.norm(scope_clause[2])) < 80:
        pytest.skip("short or missing scope clause")
    specs = et.norm(lab.result.get("specs_md", ""))
    assert et.norm(scope_clause[2])[:80] not in specs, f"clause {scope_clause[0]} «{scope_clause[1]}» is copied into the specs"
