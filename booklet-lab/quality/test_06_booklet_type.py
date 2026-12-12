"""Is the booklet Tanfeeth prints the same Ministry model Etimad printed for the tender?

The name on the cover is not enough (Etimad's «نموذج عام» carries the clauses of the Ministry's «خدمات عام»), so the
type is judged by content: every numbered clause of Etimad's booklet must be a clause of ours.
"""
import os
import re
import zipfile
from pathlib import Path

import pytest

import etimad_truth as et

# Etimad's cover name → the name Tanfeeth's booklet of the same model prints.
SAME_MODEL = {"نموذج عام": "خدمات عام", "الصيانة والتشغيل": "التشغيل والصيانة"}


@pytest.fixture
def ours(lab) -> str:
    """Text of the booklet Tanfeeth printed for this run (كراسة-تنفيذ.pdf), in comparison form."""
    pdf = lab.run_dir / "كراسة-تنفيذ.pdf"
    if not pdf.exists():
        pytest.skip(f"{lab.ref}: no Tanfeeth booklet printed for this run")
    text = et.pdf_text(pdf)
    if not text.strip():
        pytest.skip(f"{lab.ref}: the Tanfeeth booklet PDF has no readable text on this machine")
    return et.norm(text)


def letters(text: str) -> str:
    return re.sub(r"[^\w]|\d|_", "", et.norm(text))


def holds(haystack: str, needle: str) -> bool:
    """Is `needle` in `haystack`, allowing its letters to be shuffled?

    pdftotext returns Arabic ligatures out of order («الشروط» comes back «الرشوط», «الاستشارية» «االستشارية») and breaks
    words, so a title is looked for as a run of the same letters in any order — exact order would fail on every page.
    """
    n = len(needle)
    if not n or n > len(haystack):
        return False
    want: dict[str, int] = {}
    for ch in needle:
        want[ch] = want.get(ch, 0) + 1
    have: dict[str, int] = {}
    for ch in haystack[:n]:
        have[ch] = have.get(ch, 0) + 1
    if have == want:
        return True
    for k in range(n, len(haystack)):
        out, new = haystack[k - n], haystack[k]
        have[new] = have.get(new, 0) + 1
        have[out] -= 1
        if not have[out]:
            del have[out]
        if have == want:
            return True
    return False


def test_etimad_names_its_booklet_model(booklet):
    assert booklet.model, "Etimad's booklet cover names no Ministry model"


def test_our_booklet_is_printed_on_etimads_model(booklet, ours):
    want = SAME_MODEL.get(booklet.model, booklet.model)
    assert holds(letters(ours[:600]), letters(want)), f"Etimad printed «{booklet.model}»; our cover reads: {ours[:160]}"


# Etimad's cover name → Tanfeeth's booklet template of the same Ministry model.
TEMPLATE = {"توريد عام": "general_supply", "نموذج عام": "general_services", "الخدمات الاستشارية": "consulting",
            "الصيانة والتشغيل": "operation_maintenance"}
TEMPLATES = Path(os.environ.get("TANFEETH_BOOKLETS", Path(__file__).resolve().parents[2] / "backend" / "src" / "modules"
                                / "competitions" / "infrastructure" / "booklet-document" / "assets" / "booklets")).expanduser()


def template_clauses(key: str) -> list[str]:
    """Clause titles (Heading3) of a Tanfeeth booklet template, read from the Word file itself — not from a PDF's text."""
    xml = zipfile.ZipFile(TEMPLATES / f"{key}.docx").read("word/document.xml").decode("utf-8")
    out = []
    for para in re.findall(r"<w:p[ >].*?</w:p>", xml, re.S):
        style = re.search(r'<w:pStyle w:val="([^"]+)"', para)
        text = "".join(re.findall(r"<w:t(?: [^>]*)?>([^<]*)</w:t>", para)).strip()
        if style and style.group(1) == "Heading3" and text:
            out.append(et.norm(text))
    return out


def test_every_etimad_clause_is_a_clause_of_our_template(booklet):
    """The type matches when Etimad's booklet has no clause ours lacks. Body text mentioning the words does not count."""
    key = TEMPLATE.get(booklet.model)
    if not key:
        pytest.skip(f"no Tanfeeth template mapped for Etimad's «{booklet.model}»")
    if not (TEMPLATES / f"{key}.docx").exists():
        pytest.skip(f"Tanfeeth's booklet templates are not at {TEMPLATES} (set TANFEETH_BOOKLETS)")
    ours = template_clauses(key)
    missing = [title for _, (title, _) in sorted(booklet.clauses.items())
               if not any(et.norm(title) == h or et.norm(title) in h or h in et.norm(title) for h in ours)]
    assert not missing, f"Etimad's «{booklet.model}» has {len(missing)} clauses our «{key}» template lacks: {missing}"
