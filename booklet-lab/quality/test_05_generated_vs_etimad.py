"""Our generated booklet (`/preview/<run>/generated`) against Etimad's downloadable booklet page, section by section.

The question for a reviewer: does each page hold everything the other one says? For every section in `sections.py`:
  - Etimad's page: is the section there and filled, or does it only point at an attachment?
  - ours: is there a field for it, did the facts the entity wrote (numbers with units, rates, amounts, table rows,
    its own sentences) reach it, and does it state a rate or a duration the tender never states?
Standard regulation text (the same sentences in booklets of different entities) is not counted as a fact.
"""
from __future__ import annotations

import re

import pytest

import etimad_truth as et
import sections as S
from booklet_lab import render
from conftest import CASES

TEMPLATE = S.template_sentences([((c.tender.report.entity if c.tender.report else c.ref), c.tender.booklet)
                                 for c in CASES if c.tender.booklet])
ALL_SECTIONS = [s.key for s in S.SECTIONS]
FIELDS_OF_OURS = [s.key for s in S.SECTIONS if s.fields]
# Sections the entity fills in Etimad's own form: a reviewer needs them written out, not «حسب المرفق».
MUST_BE_WRITTEN = ["scope", "program", "place", "method", "quality", "safety", "special"]
EMPTY_WORDS = re.compile(r"^(لا يوجد|لايوجد|غير مطلوب|لا ينطبق|n/?a|-|—)?$")


@pytest.fixture
def rows(lab, booklet) -> dict[str, S.Row]:
    if not lab.run_dir or not S.our_payload(lab.run_dir):
        pytest.skip(f"{lab.ref}: the run has no smart-fill result, so there is no generated booklet")
    if not hasattr(lab, "_rows"):
        lab._rows = {r.section.key: r for r in S.compare(booklet, S.our_payload(lab.run_dir), lab.corpus, TEMPLATE)}
    return lab._rows


@pytest.fixture
def page(lab) -> str:
    html = render.generated_html(lab.run_dir, lab.run.get("title", "")) if lab.run_dir else None
    if not html:
        pytest.skip(f"{lab.ref}: no generated booklet")
    return html


# ---------------------------------------------------------------- our page, as a reader sees it
def test_generated_page_shows_every_field_with_its_arabic_name(lab, page):
    payload = S.our_payload(lab.run_dir)
    heads = re.findall(r"<h2>(.*?)<small>(\w+)</small></h2>", page)
    assert [k for _, k in heads] == list(payload), "a field of the payload is missing from the page"
    raw = [k for label, k in heads if label == k]
    assert not raw, f"shown under its code name, not an Arabic heading (field guide not found?): {raw}"


def test_generated_page_names_the_tender(lab, page):
    text = et.norm(et.clean(page))
    missing = [what for what, v in (("name", lab.name), ("number", lab.ref)) if v and et.norm(v)[:40] not in text]
    assert not missing, f"the page does not say which tender it is: {missing}"


def test_generated_page_names_the_entity(lab, page):
    entity = lab.tender.report.entity if lab.tender.report else ""
    if not entity:
        pytest.skip("Etimad's report gives no entity")
    assert et.norm(entity) in et.norm(et.clean(page)), \
        f"Etimad's booklet is issued by «{entity}»; our page never names the entity"


def test_generated_page_has_no_markdown(page):
    text = et.clean(page)
    marks = re.findall(r"(?:^|\s)(#{1,6}\s\S+|\|\s*-{3,}|\*\*[^*]+\*\*)", text)
    assert not marks, f"markdown shown as text to the reader: {marks[:5]}"


def test_generated_page_is_readable_length(page):
    # Etimad's whole booklet page is ~60–90k characters of text with every clause; ours only holds the variable fields.
    n = len(et.clean(page))
    assert n < 60_000, f"our page is {n:,} characters of text: whole attachments were pasted into fields"


# ---------------------------------------------------------------- section by section
@pytest.mark.parametrize("key", ALL_SECTIONS)
def test_what_the_entity_wrote_has_a_place_in_our_page(rows, key):
    r = rows[key]
    if not r.etimad:
        pytest.skip(f"Etimad's booklet has no «{r.section.label}»")
    own = [f for f in r.facts if f.kind != "sentence" or et.norm(f.text) not in TEMPLATE]
    if r.section.fields or not own:
        return   # it has a field, or Etimad only holds the standard text there
    assert False, (f"Etimad's «{r.section.label}» holds what the entity wrote and our page has no field for it: "
                   + " | ".join(f.text[:70] for f in own[:4]))


@pytest.mark.parametrize("key", FIELDS_OF_OURS)
def test_section_facts_reach_our_page(rows, key):
    r = rows[key]
    if not r.etimad or not r.facts:
        pytest.skip(f"Etimad's «{r.section.label}» states nothing to carry over")
    if not r.ours:
        assert False, f"our fields {r.section.fields} are empty; Etimad's «{r.section.label}» says: {r.etimad[:160]}"
    missing = [f"{f.kind}: {f.text[:70]}" for f in r.facts if not f.found]
    assert r.recall >= 0.8, (f"«{r.section.label}»: {len(r.facts) - len(missing)}/{len(r.facts)} facts kept; "
                             f"missing: {missing[:6]}")


@pytest.mark.parametrize("key", FIELDS_OF_OURS)
def test_no_rate_or_duration_the_tender_never_states(rows, key):
    r = rows[key]
    assert not r.extra_numbers, (f"«{r.section.label}» in our page states {r.extra_numbers}, which appear nowhere in the "
                                 f"booklet, the details report, تفاصيل.json or the attachments; "
                                 f"Etimad says: {r.etimad[:200]}")


@pytest.mark.parametrize("key", FIELDS_OF_OURS)
def test_nothing_where_etimad_has_nothing(rows, key):
    r = rows[key]
    if r.etimad:
        pytest.skip("Etimad has this section")
    ours = et.norm(r.ours)
    assert EMPTY_WORDS.match(ours) or len(ours) < 40, (
        f"Etimad's booklet has no «{r.section.label}» (or leaves it empty), but our page fills it with "
        f"{len(r.ours):,} characters: «{r.ours[:140]}»")


# ---------------------------------------------------------------- Etimad's page, as a reviewer sees it
@pytest.mark.parametrize("key", MUST_BE_WRITTEN)
def test_etimad_section_is_written_out(booklet, key):
    s = S.BY_KEY[key]
    text = S.etimad_text(booklet, s)
    clause_there = s.part or any(et.norm(t).startswith(w) for t, _ in booklet.clauses.values() for w in s.titles)
    if not clause_there:
        pytest.skip(f"this booklet has no «{s.label}» clause")
    words = len(S.tokens(text))
    assert words >= (3 if key == "place" else 6) and not (words < 15 and S.POINTER.search(et.norm(text))), (
        f"Etimad's «{s.label}» is {'empty' if not text else f'only «{text[:120]}»'}: a reviewer of the booklet page "
        f"alone cannot see it")


def test_etimad_annexes_part_is_not_a_copy_of_the_special_conditions(booklet):
    special = S.etimad_text(booklet, S.BY_KEY["special"])
    annexes = next((t for p, t in booklet.parts.items() if "الملحقات" in et.norm(p)), "")
    if len(S.tokens(special)) < 6:
        pytest.skip("the special conditions part is empty or one line, so a match says nothing")
    assert et.norm(annexes) != et.norm(special), \
        "Etimad prints the special conditions again under «الملحقات» instead of listing the annexes"


def test_etimad_annexes_part_matches_the_attached_files(case, booklet):
    annexes = S.etimad_text(booklet, S.BY_KEY["annexes"])
    named = re.findall(r"ملحق[^.:،\n]{3,60}", annexes)
    if not named:
        pytest.skip("the annexes part names no annex")
    files = et.norm(" ".join(p.stem for p in case.tender.attachments))
    for zp in (p for p in case.tender.attachments if p.suffix.lower() == ".zip"):
        files += " " + et.norm(" ".join(n for n, _ in et.attachment_texts([zp])))
    missing = [n for n in named if not (S.tokens(n) and len(S.tokens(n) & set(files.split())) / len(S.tokens(n)) >= 0.5)]
    assert not missing, f"annexes the booklet lists but no attached file carries: {missing[:5]}"
