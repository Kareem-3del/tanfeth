"""Quality tests: real Etimad tenders against the lab's finished runs.

Where the data comes from (both can be overridden):
  ETIMAD_SAMPLES   folder with one sub-folder per tender (as the Etimad collector writes it)
                   default: ~/Downloads/etimad_bulk_5_tenders
  LAB_RUNS         the lab's runs folder, default: ./data/runs

A tender with no finished run is still checked for source consistency; the lab-output tests skip it.
Run:  uv run --group dev pytest quality      (kept out of `pytest`/testpaths: it needs real tenders and finished runs)
"""
from __future__ import annotations

import json
import os
import sys
from dataclasses import dataclass
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))
import etimad_truth as et  # noqa: E402

SAMPLES = Path(os.environ.get("ETIMAD_SAMPLES", Path.home() / "Downloads" / "etimad_bulk_5_tenders")).expanduser()
RUNS = Path(os.environ.get("LAB_RUNS", Path(__file__).resolve().parents[1] / "data" / "runs")).expanduser()


@dataclass
class Case:
    ref: str
    tender: et.Tender
    run_dir: Path | None
    run: dict | None
    result: dict | None
    smartfill: dict | None
    audit: dict | None

    @property
    def truth_boq(self) -> list[et.BoqLine]:
        """The BoQ the source states: the booklet's table, else Etimad's own BoQ PDF attachment."""
        b = self.tender.booklet
        if b and b.boq:
            return b.boq
        for p in self.tender.attachments:
            if p.suffix.lower() == ".pdf" and "جدول الكميات" in p.name:
                return et.read_boq_pdf(p)
        return []

    @property
    def truth_source(self) -> str:
        b = self.tender.booklet
        return "booklet HTML" if b and b.boq else "BoQ PDF" if self.truth_boq else "none"

    @property
    def corpus(self) -> str:
        """Everything the tender publishes, as comparison text: booklet, report, and the text layer of every PDF."""
        if not hasattr(self, "_corpus"):
            parts = [self.tender.booklet.raw_text if self.tender.booklet else "",
                     self.tender.report.raw_text if self.tender.report else "",
                     json.dumps(self.tender.details or {}, ensure_ascii=False)]
            parts += [text for _, text in et.attachment_texts(self.tender.attachments)]   # PDFs, also inside zips
            self._corpus = et.norm(" ".join(parts))
        return self._corpus

    @property
    def name(self) -> str:
        b, r = self.tender.booklet, self.tender.report
        return (b and b.name) or (r and r.name) or (self.tender.details or {}).get("_basic", {}).get("اسم المنافسة", "")

    @property
    def number(self) -> str:
        b, r = self.tender.booklet, self.tender.report
        return (b and b.booklet_no) or (r and r.number) or (self.tender.details or {}).get("_basic", {}).get("رقم المنافسة", "")


def _load(p: Path) -> dict | None:
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def latest_run(ref: str) -> Path | None:
    """The newest run of this tender that produced a result (runs are matched by the archive folder name)."""
    best = None
    for d in RUNS.glob("*") if RUNS.is_dir() else []:
        run = _load(d / "run.json")
        if not run or not (d / "result.json").exists():
            continue
        if str((run.get("source") or {}).get("Tender", "")) != ref and not str(run.get("title", "")).startswith(ref):
            continue
        stamp = run.get("finished") or run.get("started") or 0
        if best is None or stamp > best[0]:
            best = (stamp, d)
    return best[1] if best else None


def _cases() -> list[Case]:
    if not SAMPLES.is_dir():
        return []
    out = []
    for folder in sorted(p for p in SAMPLES.iterdir() if p.is_dir() and p.name.isdigit()):
        d = latest_run(folder.name)
        out.append(Case(ref=folder.name, tender=et.read_tender(folder), run_dir=d,
                        run=_load(d / "run.json") if d else None, result=_load(d / "result.json") if d else None,
                        smartfill=_load(d / "smartfill.json") if d else None, audit=_load(d / "audit.json") if d else None))
    return out


CASES = _cases()


def pytest_generate_tests(metafunc):
    if "case" in metafunc.fixturenames:
        metafunc.parametrize("case", CASES or [pytest.param(None, marks=pytest.mark.skip(f"no tenders in {SAMPLES}"))],
                             ids=[c.ref for c in CASES] or ["no-samples"])


@pytest.fixture
def lab(case: Case) -> Case:
    """The case, but only when the lab has a finished run of it."""
    if not case.result:
        pytest.skip(f"no finished lab run for {case.ref} in {RUNS}")
    return case


@pytest.fixture
def booklet(case: Case) -> et.Booklet:
    if not case.tender.booklet:
        pytest.skip(f"{case.ref}: Etimad returned no booklet page (see _failed.txt)")
    return case.tender.booklet
