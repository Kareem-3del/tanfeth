"""The lab's bill of quantities against the BoQ Etimad published (booklet table, or Etimad's BoQ PDF).

Every source line must come out once — no line lost, none invented or doubled — with the same quantity and unit,
and the Excel file must hold exactly what result.json holds.
"""
import difflib
import re

import pytest
from openpyxl import load_workbook

import etimad_truth as et
from booklet_lab import render


def items(case) -> list[dict]:
    return case.result["boq"]["items"]


def _lab_text(it: dict) -> str:
    return et.norm(" ".join([it.get("description", ""), it.get("specs", ""), it.get("notes", "")]))


def _score(ln: et.BoqLine, it: dict) -> float:
    lab = _lab_text(it)
    if ln.code and ln.code in lab:
        return 1.0
    keys = [et.norm(x) for x in (ln.name, ln.description) if x and not re.fullmatch(r"[\d\s./-]+", x)]
    best = 0.0
    for k in keys:
        if k and k in lab:
            return 0.95
        best = max(best, difflib.SequenceMatcher(None, k, et.norm(it.get("description", ""))[:len(k) * 2]).ratio())
    return best


def match(case) -> tuple[list[tuple[et.BoqLine, dict]], list[et.BoqLine], list[dict]]:
    """Pair source lines with lab lines, best pairs first; return (pairs, source lines left, lab lines left)."""
    truth, lab = case.truth_boq, items(case)
    def tie(ln, it):  # identical names in one table (e.g. two «إسمنت» lines): prefer the same serial and table
        return 0.01 * (it.get("item_no", "").strip() == ln.serial) + 0.01 * (et.norm(it.get("section", "")) == et.norm(ln.table))

    scored = sorted(((_score(ln, it) + tie(ln, it), i, j) for i, ln in enumerate(truth) for j, it in enumerate(lab)),
                    reverse=True)
    used_t, used_l, pairs = set(), set(), []
    for s, i, j in scored:
        if s < 0.6:
            break
        if i in used_t or j in used_l:
            continue
        used_t.add(i)
        used_l.add(j)
        pairs.append((truth[i], lab[j]))
    return pairs, [ln for i, ln in enumerate(truth) if i not in used_t], [it for j, it in enumerate(lab) if j not in used_l]


@pytest.fixture
def truth(lab):
    if not lab.truth_boq:
        pytest.skip("the source has no machine-readable BoQ")
    return lab.truth_boq


def _label(ln: et.BoqLine) -> str:
    return f"«{ln.table}» #{ln.serial} {ln.name or ln.description}"


# ------------------------------------------------------------------ header
def test_project_name_is_the_tender_name(lab):
    assert et.norm(lab.result["boq"]["project_name"]) == et.norm(lab.name), \
        f"lab «{lab.result['boq']['project_name']}» vs source «{lab.name}»"


def test_tender_number_is_the_booklet_number(lab):
    got = re.sub(r"\s", "", lab.result["boq"]["tender_number"])
    assert got == re.sub(r"\s", "", lab.number), f"lab «{got}» vs source «{lab.number}»"


def test_entity_is_the_government_entity(lab):
    r = lab.tender.report
    if not r:
        pytest.skip("no report")
    assert et.norm(lab.result["boq"]["entity"]) == et.norm(r.entity), f"lab «{lab.result['boq']['entity']}» vs «{r.entity}»"


# ------------------------------------------------------------------ lines
def test_line_count_matches_source(lab, truth):
    assert len(items(lab)) == len(truth), \
        f"source ({lab.truth_source}) has {len(truth)} BoQ lines, lab extracted {len(items(lab))}"


def test_every_source_line_is_captured(lab, truth):
    _, missing, _ = match(lab)
    assert not missing, f"{len(missing)} source lines missing: " + "; ".join(_label(x) for x in missing[:10])


def test_no_invented_or_doubled_lines(lab, truth):
    _, _, extra = match(lab)
    assert not extra, (f"{len(extra)} lab lines with no source line (invented, or the same item extracted twice "
                       "from another attachment): " + "; ".join(f"[{e['section']}] #{e['item_no']} {e['description'][:60]}"
                                                            for e in extra[:8]))


def test_no_item_appears_twice(lab):
    """Same item, same specs, same section twice. The source may itself repeat a line (then this is not the lab's
    fault, see test_boq_has_no_duplicate_lines); the lab must not add repeats of its own."""
    seen, dup = {}, []
    for it in items(lab):
        key = (et.norm(it["section"]), et.norm(it["description"])[:120], et.norm(it["specs"])[:120])
        if key in seen:
            dup.append(f"#{seen[key]} and #{it['item_no']} «{it['description'][:50]}»")
        seen[key] = it["item_no"]
    src = {}
    for ln in lab.truth_boq:
        k = (et.norm(ln.table), et.norm(ln.name), et.norm(ln.specs)[:120])
        src[k] = src.get(k, 0) + 1
    in_source = sum(n - 1 for n in src.values())
    assert len(dup) <= in_source, f"duplicate lines beyond the {in_source} the source repeats: " + "; ".join(dup)


def test_quantities_match_source(lab, truth):
    pairs, _, _ = match(lab)
    bad = [f"{_label(ln)}: source {ln.per_year if len(ln.per_year) > 1 else ln.quantity}, lab «{it['quantity']}»"
           for ln, it in pairs if ln.quantity is not None and et.number(it["quantity"]) != ln.quantity]
    assert not bad, f"{len(bad)} quantities differ: " + "; ".join(bad[:10])


def test_units_match_source(lab, truth):
    pairs, _, _ = match(lab)
    bad = [f"{_label(ln)}: source «{ln.unit}», lab «{it['unit']}»"
           for ln, it in pairs if ln.unit and et.norm(ln.unit) not in et.norm(it["unit"])]
    assert not bad, f"{len(bad)} units differ: " + "; ".join(bad[:10])


def test_workforce_lines_carry_a_unit(lab, truth):
    """Workforce tables have no unit column; an empty unit in the BoQ leaves «الكمية» meaningless to a bidder."""
    pairs, _, _ = match(lab)
    bad = [_label(ln) for ln, it in pairs if ln.kind == "workforce" and not it["unit"].strip()]
    assert not bad, f"{len(bad)} workforce lines with no unit (e.g. «فرد»): " + "; ".join(bad[:5])


def test_multi_year_lines_note_the_periods(lab, truth):
    """The lab's rule: equal periods → one period's quantity, with the number of periods in the notes."""
    pairs, _, _ = match(lab)
    bad = [_label(ln) for ln, it in pairs if len(ln.per_year) > 1 and not re.search(r"سن|فتر|period", it["notes"])]
    assert not bad, f"{len(bad)} multi-year lines whose notes do not mention the periods: " + "; ".join(bad[:5])


def test_item_numbers_follow_source_serials(lab, truth):
    pairs, _, _ = match(lab)
    bad = [f"{_label(ln)} → lab #{it['item_no']}" for ln, it in pairs if ln.serial and it["item_no"].strip() != ln.serial]
    assert not bad, f"{len(bad)} item numbers differ: " + "; ".join(bad[:10])


def test_sections_are_source_table_titles(lab, truth):
    titles = {et.norm(ln.table) for ln in truth}
    got = {it["section"] for it in items(lab)}
    bad = sorted(s for s in got if et.norm(s) not in titles)
    if lab.truth_source != "booklet HTML":
        pytest.skip("BoQ PDF has no table titles")
    assert not bad, f"lab sections not in the source: {bad}; source tables: {sorted({ln.table for ln in truth})}"


def test_item_specs_are_kept(lab, truth):
    pairs, _, _ = match(lab)
    bad = [_label(ln) for ln, it in pairs
           if ln.specs and len(ln.specs) > 10 and et.norm(ln.specs)[:40] not in _lab_text(it)]
    assert not bad, f"{len(bad)} lines lost their «المواصفات» text: " + "; ".join(bad[:8])


# ------------------------------------------------------------------ the audit must agree with the ground truth
def test_independent_audit_agrees_with_ground_truth(lab, truth):
    if not lab.audit:
        pytest.skip("no audit")
    pairs, missing, extra = match(lab)
    wrong_qty = [1 for ln, it in pairs if ln.quantity is not None and et.number(it["quantity"]) != ln.quantity]
    real_ok = not (missing or extra or wrong_qty)
    said_ok = lab.audit.get("accuracy") == 100 and not lab.audit.get("missing")
    assert real_ok or not said_ok, (f"audit reported {lab.audit.get('accuracy')}% / nothing missing, but ground truth "
                                    f"finds {len(missing)} missing, {len(extra)} extra, {len(wrong_qty)} wrong quantities")


def test_lab_self_checks_all_pass(lab):
    bad = [f"{c['name']} = {c['detail']} ({c['status']})" for c in lab.run.get("checks", [])
           if c.get("status") not in ("PASS", "N/A")]
    assert not bad, "; ".join(bad)


# ------------------------------------------------------------------ the Excel deliverable
@pytest.fixture
def sheet(lab):
    p = lab.run_dir / "جدول-الكميات.xlsx"
    if not p.exists():
        pytest.fail(f"{p.name} was not written")
    return load_workbook(p).active


def _xlsx_rows(ws) -> list[tuple]:
    out = []
    for row in ws.iter_rows(min_row=5, values_only=True):
        if row[0] is None or not isinstance(row[0], int):
            continue                                 # section band or total row
        out.append(row)
    return out


def test_xlsx_has_one_row_per_line(lab, sheet):
    assert len(_xlsx_rows(sheet)) == len(items(lab))


def test_xlsx_rows_equal_result_json(lab, sheet):
    bad = []
    for row, it in zip(_xlsx_rows(sheet), items(lab)):
        want = (str(it["item_no"]), it["description"], it["unit"], render.to_number(it["quantity"]))
        got = (str(row[1]), row[2] or "", row[4] or "", row[5])
        if want != got:
            bad.append(f"#{it['item_no']}: xlsx {got[::2]} vs json {want[::2]}")
    assert not bad, "; ".join(bad[:8])


def test_xlsx_quantities_are_numbers(lab, sheet):
    bad = [f"#{r[1]} «{r[5]}»" for r in _xlsx_rows(sheet) if not isinstance(r[5], (int, float))]
    assert not bad, "quantity cells stored as text (prices cannot be multiplied): " + ", ".join(bad[:10])


def test_xlsx_line_total_is_a_formula(lab, sheet):
    rows = [r for r in sheet.iter_rows(min_row=5) if isinstance(r[0].value, int)]
    bad = [r[0].value for r in rows if not str(r[7].value or "").startswith("=")]
    assert not bad, f"rows without the quantity × price formula: {bad[:10]}"


def test_xlsx_header_names_the_tender(lab, sheet):
    assert et.norm(sheet["A1"].value) == et.norm(lab.name)
    assert re.sub(r"\s", "", lab.number) in re.sub(r"\s", "", str(sheet["A2"].value))
