"""Problems in the booklet itself: Etimad's three sources must tell the same story.

These tests read only what Etimad published (booklet page, details report, تفاصيل.json scraped by the collector).
A failure here is a defect in the tender's documents, not in the lab — but the lab and smart fill inherit it,
so a reviewer must know before trusting any extraction.
"""
import re

import pytest

import etimad_truth as et


# ------------------------------------------------------------------ identity: same tender everywhere
def test_booklet_page_was_downloaded(case):
    assert case.tender.booklet, (f"{case.ref}: Etimad returned no booklet page (_failed.txt). The lab can only work "
                                 "from the attachments, so clauses, guarantees and penalties are unverifiable.")


def test_details_report_was_downloaded(case):
    assert case.tender.report, f"{case.ref}: no tender-details report page"


def test_name_same_in_booklet_report_and_details(case):
    names = {"booklet": case.tender.booklet and case.tender.booklet.name,
             "report": case.tender.report and case.tender.report.name,
             "details.json": (case.tender.details or {}).get("_basic", {}).get("اسم المنافسة")}
    names = {k: v for k, v in names.items() if v}
    assert len({et.norm(v) for v in names.values()}) == 1, f"tender name differs: {names}"


def test_number_same_in_booklet_report_and_details(case):
    nums = {"booklet": case.tender.booklet and case.tender.booklet.booklet_no,
            "report": case.tender.report and case.tender.report.number,
            "details.json": (case.tender.details or {}).get("_basic", {}).get("رقم المنافسة")}
    nums = {k: v for k, v in nums.items() if v}
    assert len({re.sub(r"\s", "", v) for v in nums.values()}) == 1, f"tender number differs: {nums}"


def test_reference_number_is_the_folder(case):
    d = case.tender.details or {}
    assert str(d.get("referenceNumber") or d.get("_basic", {}).get("الرقم المرجعي")) == case.ref


def test_entity_same_in_report_and_details(case):
    r, d = case.tender.report, case.tender.details or {}
    if not r:
        pytest.skip("no report")
    assert et.norm(r.entity) == et.norm(d["_basic"].get("الجهة الحكوميه") or d["_basic"].get("الجهة الحكومية", "")), \
        f"report «{r.entity}» vs details.json «{d['_basic'].get('الجهة الحكوميه')}»"


# ------------------------------------------------------------------ dates
REPORT_TO_JSON = {
    "اخر موعد لإستلام استفسارات الموردين و إضافة الملحقات": "آخر موعد لإستلام الإستفسارات",
    "اخر موعد لإستلام العروض": "آخر موعد لتقديم العروض",
    "التاريخ المتوقع للترسية": "التاريخ المتوقع للترسية",
    "تاريخ بدء الأعمال / الخدمات": "تاريخ بدء الأعمال / الخدمات",
}


@pytest.mark.parametrize("report_label", list(REPORT_TO_JSON))
def test_dates_same_in_report_and_details(case, report_label):
    r, d = case.tender.report, case.tender.details or {}
    if not r:
        pytest.skip("no report")
    hij, greg = r.dates.get(report_label, ("", ""))
    jgreg, jhij = et.split_date(d.get("_dates", {}).get(REPORT_TO_JSON[report_label], ""))
    if not (greg or jgreg):
        pytest.skip("date not set in either source")
    assert (greg, hij) == (jgreg, jhij), f"{report_label}: report {greg} / {hij} vs details.json {jgreg} / {jhij}"


def _tabular_hijri_jd(y: int, m: int, d: int) -> int:
    return d + int(29.5 * (m - 1) + 0.5) + (y - 1) * 354 + (3 + 11 * y) // 30 + 1948439 - 1


def _greg_jd(y: int, m: int, d: int) -> int:
    a = (14 - m) // 12
    yy, mm = y + 4800 - a, m + 12 * a - 3
    return d + (153 * mm + 2) // 5 + 365 * yy + yy // 4 - yy // 100 + yy // 400 - 32045


def test_hijri_and_gregorian_pairs_are_the_same_day(case):
    """Each date is printed twice (هجري + ميلادي). A typo in one shows as a shift against the others."""
    d = case.tender.details or {}
    pairs = [et.split_date(v) for v in d.get("_dates", {}).values()]
    offsets = {}
    for greg, hij in pairs:
        g, h = et.dmy(greg), et.dmy(hij)
        if g and h:
            offsets[f"{greg} = {hij}"] = _greg_jd(*g) - _tabular_hijri_jd(*h)
    if len(offsets) < 2:
        pytest.skip("fewer than two dated pairs")
    base = sorted(offsets.values())[len(offsets) // 2]
    off = {k: v - base for k, v in offsets.items() if abs(v - base) > 2}   # Umm al-Qura vs tabular: ±2 days
    assert not off, f"dates whose Hijri and Gregorian halves disagree (days off): {off}"


def test_timeline_is_in_order(case):
    """Booklet issue ≤ last inquiry ≤ bid deadline ≤ expected award ≤ work start."""
    d = case.tender.details or {}
    seq = ["بداية إرسال الأسئلة و الاستفسارات", "آخر موعد لإستلام الإستفسارات", "آخر موعد لتقديم العروض",
           "تاريخ فحص العروض", "التاريخ المتوقع للترسية", "تاريخ بدء الأعمال / الخدمات"]
    points = [(k, et.dmy(et.split_date(d.get("_dates", {}).get(k, ""))[0])) for k in seq]
    points = [(k, v) for k, v in points if v]
    bad = [f"{a} {va} > {b} {vb}" for (a, va), (b, vb) in zip(points, points[1:]) if va > vb]
    assert not bad, "dates out of order: " + "; ".join(bad)


def test_booklet_issue_date_matches_questions_start(case, booklet):
    start = et.split_date((case.tender.details or {}).get("_dates", {}).get("بداية إرسال الأسئلة و الاستفسارات", ""))[1]
    if not start:
        pytest.skip("no questions-start date")
    assert et.dmy(booklet.issue_date) == et.dmy(start), f"booklet issued {booklet.issue_date}, questions open {start}"


# ------------------------------------------------------------------ money, guarantees, penalties
def test_document_price_same_in_booklet_and_report(case, booklet):
    c = booklet.by_title("تكاليف")
    r = case.tender.report
    if not c or not r:
        pytest.skip("no documents-cost clause or report")
    in_booklet = et.number(c[2].split("نظام سداد")[-1]) or 0.0
    assert in_booklet == (et.number(r.value) or 0.0), f"booklet clause {c[0]} says {in_booklet}, report says {r.value}"


def test_document_price_same_in_booklet_and_details(case, booklet):
    """The collector's «قيمة وثائق المنافسة» is what a bidder pays on Etimad; the booklet states its own figure."""
    c = booklet.by_title("تكاليف")
    j = (case.tender.details or {}).get("_basic", {}).get("قيمة وثائق المنافسة")
    if not c or not j:
        pytest.skip("not stated")
    in_booklet = et.number(c[2].split("نظام سداد")[-1]) or 0.0
    assert in_booklet == et.number(j), f"booklet clause {c[0]}: {in_booklet} SAR, Etimad details: {j} SAR"


def _percent(text: str) -> float | None:
    m = re.search(r"بنسبة\s*\(?\s*(\d+(?:\.\d+)?)\s*%?\s*\)?", text.translate(et.AR_DIGITS))
    return float(m.group(1)) if m else None


def test_initial_guarantee_matches_details(case, booklet):
    c = booklet.by_title("الضمان", "الابتدائي")
    flag = (case.tender.details or {}).get("_basic", {}).get("مطلوب ضمان الإبتدائي", "")
    if not c or not flag:
        pytest.skip("not stated")
    pct = _percent(c[2])
    required = "لا يوجد" not in flag
    assert (pct or 0) > 0 if required else (pct or 0) == 0, \
        f"details.json says «{flag}», booklet clause {c[0]} says {pct}%"


def test_final_guarantee_is_stated_when_initial_is(case, booklet):
    init, final = booklet.by_title("الضمان", "الابتدائي"), booklet.by_title("الضمان", "النهائي")
    if not init or not final:
        pytest.skip("clauses missing")
    if (_percent(init[2]) or 0) > 0:
        assert (_percent(final[2]) or 0) > 0, f"initial guarantee {_percent(init[2])}% but final guarantee 0%"


def _caps(text: str) -> list[float]:
    return [float(x) for x in re.findall(r"\[\s*(\d+(?:\.\d+)?)\s*%\s*\]", text.translate(et.AR_DIGITS))]


def test_penalty_caps_agree_with_each_other(case, booklet):
    """«الغرامات» and «إجمالي الغرامات» both state the overall cap; the delay cap may not exceed it."""
    total = booklet.by_title("إجمالي", "الغرامات")
    general = booklet.by_title("الغرامات")
    delay = booklet.by_title("غرامات", "التأخير")
    if not total:
        pytest.skip("no total-penalties clause")
    cap = max(_caps(total[2]) or [0])
    problems = []
    if general and general[0] != total[0] and _caps(general[2]) and set(_caps(general[2])) != {cap}:
        problems.append(f"clause {general[0]} «{general[1]}» caps all penalties at {_caps(general[2])}%, "
                        f"clause {total[0]} «{total[1]}» at {cap}%")
    if delay and any(c > cap for c in _caps(delay[2])):
        problems.append(f"delay-penalty cap {_caps(delay[2])}% exceeds the overall cap {cap}%")
    assert not problems, "; ".join(problems)


def test_penalty_clauses_have_their_own_text(case, booklet):
    """A clause that repeats its neighbour's heading inside its body is a copy-paste slip in the booklet."""
    bad = []
    for n, (title, text) in booklet.clauses.items():
        head = text[:120]
        for m in re.finditer(r"(?<!\d)(\d{1,2})\s+([^\d\s][^\d]{3,30})", head):
            k = int(m.group(1))
            if k != n and k in booklet.clauses and booklet.clauses[k][0][:8] in m.group(2):
                bad.append(f"clause {n} «{title}» starts with the heading of clause {k} «{booklet.clauses[k][0]}»")
                break
    assert not bad, "; ".join(bad)


def test_no_clause_repeats_a_paragraph(case, booklet):
    dup = []
    with_tables = {t.clause for t in booklet.tables}     # table rows legitimately share a spec sentence
    for n, (title, text) in booklet.clauses.items():
        if n in with_tables:
            continue
        sentences = [s.strip() for s in re.split(r"(?<=[.:])\s+", text) if len(s.strip()) > 40]
        seen = set()
        for s in sentences:
            k = et.norm(s)
            if k in seen:
                dup.append(f"clause {n} «{title}»: «{s[:80]}…»")
                break
            seen.add(k)
    assert not dup, "repeated paragraph: " + "; ".join(dup)


def test_definitions_are_filled(case, booklet):
    """Clause «تعريفات»: every term needs its definition (the template leaves «.» when the entity skips one)."""
    c = booklet.by_title("تعريفات")
    if not c:
        pytest.skip("no definitions clause")
    src = booklet.path.read_text(encoding="utf-8", errors="replace")
    i = src.find(f">{c[0]} - ") if f">{c[0]} - " in src else src.find("تعريفات")
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", src[i:i + 60000].split("</table>")[0], re.S)
    empty = []
    for r in rows:
        cells = [et.clean(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)]
        if len(cells) == 2 and any(len(x.strip(" .-")) == 0 for x in cells):
            empty.append(" / ".join(cells))
    assert not empty, f"clause {c[0]}: terms without a definition: {empty}"


def test_no_raw_template_code_in_clauses(case, booklet):
    """Etimad sometimes prints a field's raw JSON (["…"]) or an unfilled placeholder instead of its value."""
    bad = []
    for n, (title, text) in booklet.clauses.items():
        if re.search(r"\[\s*\"", text) or re.search(r"\{\{|\}\}|undefined|null\b", text):
            snippet = re.search(r"(\[\s*\".{0,60}|\{\{.{0,40}|undefined|null)", text).group(0)
            bad.append(f"{n} - {title}: «{snippet}»")
    assert not bad, "template code printed in the booklet: " + "; ".join(bad)


# ------------------------------------------------------------------ duration, place, insurance
UNIT_DAYS = {"يوم": 1, "ايام": 1, "أيام": 1, "يوما": 1, "يومًا": 1, "يوماً": 1, "شهر": 30, "شهرا": 30, "شهراً": 30,
             "شهرًا": 30, "أشهر": 30, "اشهر": 30, "سنة": 365, "سنه": 365, "سنوات": 365, "اعوام": 365, "أعوام": 365}
WORD_NUM = {"سنة": 1, "سنتين": 2, "سنتان": 2, "ثلاث": 3, "أربع": 4, "اربع": 4, "خمس": 5, "ست": 6, "سبع": 7}


def _durations(text: str) -> list[int]:
    t = text.translate(et.AR_DIGITS)
    out = [int(n) * UNIT_DAYS[u] for n, u in re.findall(r"\(?\s*(\d+)\s*\)?\s*(" + "|".join(UNIT_DAYS) + r")", t)]
    out += [WORD_NUM[w] * 365 for w in re.findall(r"(" + "|".join(WORD_NUM) + r")\s*(?:سنوات|سنة|أعوام)", t)]
    return out


def test_contract_duration_in_details_appears_in_booklet(case, booklet):
    stated = (case.tender.details or {}).get("_basic", {}).get("مدة العقد", "")
    days = (_durations(stated) or [None])[0]
    if not days:
        pytest.skip("details.json has no contract duration")
    prog = booklet.by_title("برنامج")
    if prog and et.norm(prog[2]) in ("حسب المرفق", ""):
        pytest.skip(f"booklet clause {prog[0]} defers the programme to an attachment («{prog[2]}»)")
    found = _durations(booklet.raw_text)
    years = max((len(t.years) for t in booklet.boq_tables), default=0)
    if years > 1:                                   # a multi-year BoQ states the term through its year columns
        found.append(years * 365)
    assert any(abs(f - days) <= max(2, days * 0.03) for f in found), \
        f"Etimad says the contract runs «{stated}» (~{days} days); no such duration anywhere in the booklet"


def test_execution_place_matches_details(case, booklet):
    place = (case.tender.details or {}).get("_class", {}).get("مكان التنفيذ", "")
    c = booklet.by_title("مكان", "تنفيذ")
    if not place or not c:
        pytest.skip("place not stated in one of the sources")
    assert et.norm(c[2]) in et.norm(place) or et.norm(place) in et.norm(c[2]), \
        f"booklet clause {c[0]}: «{c[2]}», details.json: «{place}»"


def test_insurance_clause_is_filled_when_insurance_is_required(case, booklet):
    flag = (case.tender.details or {}).get("_basic", {}).get("هل التأمين من متطلبات المنافسة", "")
    c = booklet.by_title("التأمين")
    if flag != "نعم" or not c:
        pytest.skip("insurance not required")
    body = c[2].split("القسم")[0].strip()
    assert len(body) > 10, f"Etimad says insurance is required but clause {c[0]} is empty"


# ------------------------------------------------------------------ the bill of quantities as published
def test_booklet_has_a_bill_of_quantities(case):
    assert case.truth_boq, f"{case.ref}: no BoQ table in the booklet page nor a «جدول الكميات» PDF"


def test_boq_serials_run_1_to_n_in_each_table(case, booklet):
    bad = []
    for t in booklet.boq_tables:
        serials = [r.get("مسلسل", "") for r in t.rows]
        if serials != [str(i) for i in range(1, len(serials) + 1)]:
            bad.append(f"«{t.title}»: {serials}")
    assert not bad, "BoQ serials not 1..n: " + "; ".join(bad)


def test_boq_every_line_has_a_quantity(case, booklet):
    bad = [f"«{ln.table}» #{ln.serial} {ln.name or ln.description}" for ln in booklet.boq if not ln.quantity]
    assert not bad, "BoQ lines without a quantity: " + "; ".join(bad)


def test_boq_item_lines_have_a_unit(case, booklet):
    bad = [f"«{ln.table}» #{ln.serial} {ln.name}" for ln in booklet.boq if ln.kind == "items" and not ln.unit]
    assert not bad, "BoQ lines without a unit of measure: " + "; ".join(bad)


def test_boq_item_codes_are_unspsc(case, booklet):
    bad = [f"#{ln.serial} «{ln.code}»" for ln in booklet.boq if ln.kind == "items" and ln.code and not re.fullmatch(r"\d{8}", ln.code)]
    assert not bad, "item codes that are not 8-digit UNSPSC: " + ", ".join(bad)


def test_boq_description_column_holds_words(case, booklet):
    """«وصف البند» should describe the item; a bare number there is a part code pasted into the wrong column."""
    bad = [f"#{ln.serial} {ln.name}: «{ln.description}»" for ln in booklet.boq
           if ln.description and re.fullmatch(r"[\d\s./-]+", ln.description)]
    assert not bad, "«وصف البند» holds only a number: " + "; ".join(bad)


def test_boq_has_no_duplicate_lines(case, booklet):
    """Two lines with the same item code, name, unit and specs in one table: a bidder cannot tell them apart."""
    seen, dup = {}, []
    for ln in booklet.boq:
        k = (ln.table, ln.code, et.norm(ln.name), et.norm(ln.description), ln.unit, et.norm(ln.specs))
        if k in seen:
            dup.append(f"«{ln.table}» #{seen[k]} and #{ln.serial} «{ln.name}» ({ln.specs[:40]})")
        else:
            seen[k] = ln.serial
    assert not dup, "identical BoQ lines: " + "; ".join(dup)


def test_boq_multi_year_quantities_are_consistent(case, booklet):
    """A year column left empty while the others are filled usually means a missing figure."""
    bad = []
    for ln in booklet.boq:
        if len(ln.per_year) > 1:
            filled = [q for q in ln.per_year if q is not None]
            if filled and len(filled) != len(ln.per_year):
                bad.append(f"«{ln.table}» #{ln.serial} {ln.name}: {ln.per_year}")
    assert not bad, "year columns partly empty: " + "; ".join(bad)


def test_boq_and_specification_tables_list_the_same_items(case, booklet):
    """The specifications part repeats the BoQ items (الأصناف والمواد / العمالة); both lists must agree."""
    if not booklet.spec_tables:
        pytest.skip("no specification tables")
    # A provisional-sum table («البند المحدد للمواد القابلة للتعويض») has no counterpart in the specifications.
    boq = {et.norm(ln.name) for ln in booklet.boq if "البند المحدد" not in ln.table}
    spec = set()
    for t in booklet.spec_tables:
        for r in t.rows:
            spec.add(et.norm(et.boq_line(t, r).name))
    assert boq == spec, f"only in BoQ: {sorted(boq - spec)[:5]}; only in specs: {sorted(spec - boq)[:5]}"
