"""Tanfeeth smart fill (what the lab handed off) against facts that can be read off the source without a model.

The lab's own review asks a model to judge each field. These tests check the facts that need no judgement:
classification, insurance, guarantee and penalty numbers, place, the shape of the text, and invented lists.
"""
import re

import pytest

import etimad_truth as et

NEGATION = re.compile(r"(لا\s|لا$|غير\s*مطلوب|ليس|لايوجد|لا يوجد|غير مشترط|^$)")


@pytest.fixture
def sf(lab) -> dict:
    if not lab.smartfill or not lab.smartfill.get("payload"):
        pytest.skip("no smart-fill result in this run")
    return lab.smartfill["payload"]


def text(v) -> str:
    if isinstance(v, list):
        return " ".join(text(x) for x in v)
    if isinstance(v, dict):
        return " ".join(text(x) for x in v.values())
    return str(v or "")


def _pcts(s: str) -> set[str]:
    return {p.replace(" ", "") for p in re.findall(r"\d+(?:\.\d+)?\s*%", s.translate(et.AR_DIGITS))}


# ------------------------------------------------------------------ provenance
def test_smart_fill_was_generated_by_ai(lab, sf):
    by = lab.smartfill.get("generatedBy")
    assert by == "ai", (f"generatedBy={by!r}: the fields come from templates/heuristics, not from this booklet "
                        "(the Tanfeeth API's OpenAI key is missing or invalid where the hand-off ran)")


# ------------------------------------------------------------------ form of the text
def test_no_markdown_or_extractor_notes_in_fields(sf):
    """Fields are typed into a form; «## …», «| --- |» tables and «ملاحظات الاستخراج» must never reach them."""
    bad = []
    for k, v in sf.items():
        t = text(v)
        for pat, what in [(r"(^|\n)\s*#{1,6}\s", "markdown heading"), (r"\|\s*-{3,}", "markdown table"),
                          (r"ملاحظات الاستخراج", "extractor notes"), (r"\*\*", "bold markers")]:
            if re.search(pat, t):
                bad.append(f"{k}: {what}")
    assert not bad, f"{len(bad)} fields carry raw markdown: " + "; ".join(bad)


def test_no_field_holds_a_whole_section(sf):
    """A form field is a paragraph, not the booklet: anything over ~3,000 characters was pasted whole."""
    long = {k: len(text(v)) for k, v in sf.items() if len(text(v)) > 3000}
    assert not long, f"fields that hold pasted sections (chars): {long}"


def test_no_half_sentence_glued_to_a_template(sf):
    """«يهدف هذا المشروع إلى ## القسم …» — a template opening followed by pasted text."""
    bad = [k for k, v in sf.items() if re.search(r"(إلى|بـ|ب)\s*#+\s", text(v))]
    assert not bad, f"template sentence glued to pasted markdown in: {bad}"


# ------------------------------------------------------------------ facts
def test_classification_respects_etimad(lab, sf):
    cls = (lab.tender.details or {}).get("_class", {})
    if not cls:
        pytest.skip("no classification in details.json")
    problems = []
    if cls.get("مجال التصنيف") == "غير مطلوب" and sf.get("divisionClassification") and not NEGATION.search(sf["divisionClassification"]):
        problems.append(f"divisionClassification «{sf['divisionClassification']}» but Etimad says classification is not required")
    for key, src in [("classificationConstruction", "أعمال الإنشاء"), ("classificationMaintenance", "أعمال الصيانة والتشغيل")]:
        want, got = cls.get(src, ""), text(sf.get(key))
        if not want and got and not NEGATION.search(got):
            problems.append(f"{key} «{got}» but Etimad lists no «{src}»")
        elif want and got and not (set(et.norm(got).split()) & set(et.norm(want).split())):
            problems.append(f"{key} «{got}» vs Etimad «{want}»")
    assert not problems, "; ".join(problems)


def test_insurance_follows_etimad_flag(lab, sf):
    flag = (lab.tender.details or {}).get("_basic", {}).get("هل التأمين من متطلبات المنافسة", "")
    got = text(sf.get("insuranceRequirements"))
    if flag != "لا" or not got:
        pytest.skip("insurance required, or field empty")
    assert NEGATION.search(got), f"Etimad: insurance not required; smart fill: «{got[:120]}»"


def test_late_penalty_rates_come_from_the_booklet(lab, sf, booklet):
    c = booklet.by_title("غرامات", "التأخير")
    got = text(sf.get("latePenaltiesFormula"))
    if not c or not got:
        pytest.skip("no delay-penalty clause or field")
    if re.search(r"يرجى الرجوع|حسب المرفق|نموذج العقد", c[2]):
        pytest.skip(f"clause {c[0]} defers the rate to an attachment («{c[2][:60]}»)")
    first = re.split(r"ثانيًا|ثانياً", c[2])[0]           # «أولًا» holds the rate; «ثانيًا» only the cap
    src = _pcts(first)
    if not src:
        pytest.skip(f"clause {c[0]} states no rate («{c[2][:60]}»)")
    extra = _pcts(got) - src
    assert not extra and _pcts(got), f"booklet clause {c[0]} rates {sorted(src)}, smart fill «{got[:120]}»"


def test_guarantee_rates_come_from_the_booklet(lab, sf, booklet):
    got = text(sf.get("guaranteeDetails"))
    rates = {}
    for words in [("الضمان", "الابتدائي"), ("الضمان", "النهائي")]:
        c = booklet.by_title(*words)
        m = c and re.search(r"بنسبة\s*\(?\s*(\d+(?:\.\d+)?)", c[2].translate(et.AR_DIGITS))
        if m and float(m.group(1)) > 0:
            rates[words[1]] = m.group(1) + "%"
    if not rates:
        pytest.skip("no guarantee required")
    missing = {k: v for k, v in rates.items() if v not in got.replace(" ", "")}
    assert not missing, f"guarantee rates in the booklet {rates} not stated in smart fill: «{got[:160]}»"


def test_work_location_names_the_city(lab, sf):
    place = (lab.tender.details or {}).get("_class", {}).get("مكان التنفيذ", "")
    got = et.norm(text(sf.get("workLocationDetails")))
    if not place:
        pytest.skip("no place in details.json")
    city = et.norm(place.split()[-1])
    assert city in got, f"Etimad place «{place}», smart fill «{text(sf.get('workLocationDetails'))[:120]}»"


def test_submission_method_is_not_contradicted(lab, sf):
    method = (lab.tender.details or {}).get("_basic", {}).get("طريقة تقديم العروض", "")
    if not method:
        pytest.skip("not stated")
    single = "ملف واحد" in method
    blob = et.norm(" ".join(text(sf.get(k)) for k in ("offersCheckingText", "offersEvaluationText", "bookletDescription")))
    two = re.search(r"ملفين|مظروفين|الظرف المالي|المظروف المالي", blob)
    assert not (single and two), f"Etimad: «{method}», smart fill speaks of two envelopes"


# ------------------------------------------------------------------ invented lists
def _in_corpus(title: str, corpus: str) -> bool:
    words = [w for w in et.norm(title).split() if len(w) > 2]
    return bool(words) and (et.norm(title) in corpus or sum(w in corpus for w in words) / len(words) >= 0.75)


def test_evaluation_criteria_exist_in_the_tender(lab, sf):
    crit = sf.get("evaluationCriteria") or []
    if not crit:
        pytest.skip("no criteria proposed")
    invented = [c.get("title", "") for c in crit if not _in_corpus(c.get("title", ""), lab.corpus)]
    assert not invented, f"criteria not found in the booklet or its attachments: {invented}"


def test_evaluation_weights_sum_to_100(sf):
    crit = sf.get("evaluationCriteria") or []
    if not crit:
        pytest.skip("no criteria proposed")
    total = sum(float(c.get("weight") or 0) for c in crit)
    assert abs(total - 100) < 0.01, f"weights sum to {total}"


def test_deliverables_exist_in_the_tender(lab, sf):
    dl = sf.get("deliverables") or []
    if not dl:
        pytest.skip("no deliverables proposed")
    invented = [d.get("name", "") for d in dl if not _in_corpus(d.get("name", ""), lab.corpus)]
    assert len(invented) <= len(dl) // 4, f"{len(invented)}/{len(dl)} deliverables not found in the tender: {invented[:6]}"


def test_attachments_list_names_the_real_attachments(lab, sf):
    """The tender ships real files (نطاق العمل المفصل.pdf, جدول الكميات.pdf …); the list should name them, not a template."""
    files = [p.stem for p in lab.tender.attachments]
    if not files:
        pytest.skip("the tender has no attachments besides the booklet")
    got = et.norm(text(sf.get("attachmentsList")))
    named = [f for f in files if _in_corpus(re.sub(r"\d+", "", f), got)]
    assert named, f"attachmentsList «{text(sf.get('attachmentsList'))[:120]}» names none of the tender's files: {files[:6]}"


# ------------------------------------------------------------------ the lab's own verdict
def test_review_found_no_contradictions(lab):
    rv = (lab.run or {}).get("review") or {}
    if rv.get("state") != "done":
        pytest.skip("review not run")
    bad = [f"{r['field']}: {r['issue'][:110]}" for r in rv.get("recs", []) if r.get("verdict") == "contradicts"]
    assert not bad, f"{len(bad)} fields contradict the booklet: " + " | ".join(bad)


def test_review_score_is_acceptable(lab):
    rv = (lab.run or {}).get("review") or {}
    if rv.get("state") != "done":
        pytest.skip("review not run")
    first = (rv.get("history") or [{}])[0].get("score", rv.get("score"))
    assert first >= 70, f"first-round fidelity score {first}/100 (fields {rv.get('fields_score')}, BoQ {rv.get('boq_score')})"
