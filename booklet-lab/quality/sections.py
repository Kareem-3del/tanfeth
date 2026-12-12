"""Section by section: Etimad's downloadable booklet page against the booklet the lab shows (`/preview/<run>/generated`).

Every section a reader of an Etimad booklet needs is listed in SECTIONS with where it sits in Etimad's page (a clause
title, a part heading, the details report or تفاصيل.json) and which smart-fill fields hold it in ours. `compare()`
reads both sides and reports, per section, the facts Etimad states (numbers with their unit, percentages, amounts,
table rows, the entity's own sentences) and which of them our page kept. No model is used.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

import etimad_truth as et


@dataclass(frozen=True)
class Section:
    key: str
    label: str                      # the section's name in the booklet
    titles: tuple[str, ...] = ()    # clause titles in Etimad's page (normalized prefix match; several = joined)
    part: str = ""                  # or a part heading («الشروط الخاصة»)
    fields: tuple[str, ...] = ()    # our smart-fill fields that should hold it; () = our page has no home for it
    entity: bool = True             # the entity writes it; False = the regulation's standard text (only numbers count)


SECTIONS: list[Section] = [
    Section("definitions", "التعريفات", ("تعريفات",), fields=("termsAndDefinitions", "agencyDefinition"), entity=False),
    Section("about", "تعريف عن المنافسة", ("تعريف عن المنافسه",), fields=("purpose", "bookletDescription")),
    Section("doc_cost", "تكاليف وثائق المنافسة", ("تكاليف وثائق",)),
    Section("dates", "المواعيد المتعلقة بالمنافسة", ("المواعيد المتعلقه",)),
    Section("eligibility", "أهلية مقدمي العروض", ("اهليه مقدمي",), entity=False),
    Section("representative", "ممثل الجهة الحكومية", ("ممثل الجهه",)),
    Section("delivery", "مكان التسليم", ("مكان التسليم",)),
    Section("split", "تجزئة المنافسة", ("تجزئه المنافسه",)),
    Section("site_visit", "زيارة موقع الأعمال", ("حصول المتنافسين",)),
    Section("tech_docs", "وثائق العرض الفني", ("وثائق العرض الفني",)),
    Section("fin_docs", "وثائق العرض المالي", ("وثائق العرض المالي",)),
    Section("prices", "كتابة الأسعار", ("كتابه الاسعار",), fields=("priceWritingRules",), entity=False),
    Section("payments", "جدول الدفعات", ("جدول الدفعات",)),
    Section("guarantees", "الضمانات (الابتدائي والنهائي)", ("الضمان الابتدائي", "الضمان النهائي"), fields=("guaranteeDetails",), entity=False),
    Section("alternatives", "العروض البديلة", ("العروض البديله",)),
    Section("submission", "آلية تقديم العروض", ("اليه تقديم العروض",), entity=False),
    Section("evaluation", "معايير تقييم العروض", ("معايير تقييم العروض",), fields=("evaluationCriteria", "offersEvaluationText")),
    Section("checking", "فحص العروض", ("فحص العروض",), fields=("offersCheckingText",), entity=False),
    Section("penalties", "الغرامات", ("الغرامات", "اجمالي الغرامات"), fields=("penalties",), entity=False),
    Section("late", "غرامات التأخير", ("غرامات التاخير",), fields=("latePenaltiesFormula",)),
    Section("insurance", "التأمين", ("التامين",), fields=("insuranceRequirements",)),
    Section("scope", "نطاق عمل المشروع", ("نطاق عمل المشروع",), fields=("projectScope", "activityDescription")),
    Section("program", "برنامج تقديم الخدمات / تنفيذ الأعمال", ("برنامج تقديم", "برنامج العمل", "برنامج تنفيذ"), fields=("workProgram",)),
    Section("place", "مكان التنفيذ", ("مكان تنفيذ", "الموقع", "موقع العمل"), fields=("workLocationDetails",)),
    Section("training", "التدريب ونقل المعرفة", ("التدريب ونقل",)),
    Section("boq", "جدول الكميات والأسعار", ("جدول الكميات",), fields=("boqNotes",)),
    Section("team", "فريق العمل / العمالة", ("فريق العمل", "العماله"), fields=("teamConditions",)),
    Section("materials", "الأصناف والمواد", ("الاصناف والمواد",)),
    Section("equipment", "المعدات", ("المعدات",)),
    Section("method", "كيفية التنفيذ", ("كيفيه تنفيذ",), fields=("executionMethod",)),
    Section("quality", "مواصفات الجودة", ("مواصفات الجوده",), fields=("qualitySpecs",)),
    Section("safety", "مواصفات السلامة", ("مواصفات السلامه",), fields=("safetySpecs",)),
    Section("mandatory", "القائمة الإلزامية (المحتوى المحلي)", ("القائمه الالزاميه",)),
    Section("special", "الشروط الخاصة", part="الشروط الخاصه", fields=("specialConditions",)),
    Section("annexes", "الملحقات", part="الملحقات", fields=("attachmentsList",)),
]
BY_KEY = {s.key: s for s in SECTIONS}
# Our fields with no section in Etimad's booklet: they come from تفاصيل.json, or from nowhere.
OURS_ONLY = {"divisionClassification": "classification", "classificationConstruction": "classification",
             "classificationMaintenance": "classification", "deliverables": None}

PASTED = 3000   # characters: above this a field holds a pasted section, not text written for the booklet
UNITS = r"(يوم|ايام|اسبوع|اسابيع|شهر|اشهر|سنه|سنوات|ساعه|ساعات)"
DUR = re.compile(rf"(?<![\d.])(\d+(?:\.\d+)?) ?{UNITS}\b")
PCT = re.compile(r"\b(\d+(?:\.\d+)?) ?(?:%|بالمائه|بالمايه|في المائه|في المايه)|%(\d+(?:\.\d+)?)\b")   # PDFs give «%70»
MONEY = re.compile(r"\b(\d[\d,]*(?:\.\d+)?) (?:ريال|ر س)\b")
STOP = {"في", "من", "الى", "على", "عن", "او", "ان", "مع", "التي", "الذي", "هذا", "هذه", "ذلك", "كل", "اي", "ما", "لا", "قد",
        "وفق", "حسب", "بعد", "قبل", "تكون", "يكون", "يتم", "به", "بها", "له", "لها", "the", "and", "of"}


@dataclass
class Fact:
    kind: str       # duration | percent | money | row | sentence
    text: str       # as Etimad states it (for the report)
    found: bool = False


@dataclass
class Row:
    section: Section
    etimad: str                     # the section's text in Etimad's page ('' = not there or empty)
    ours: str                       # our fields' text joined ('' = none)
    facts: list[Fact] = field(default_factory=list)
    extra_numbers: list[str] = field(default_factory=list)   # percentages/durations in ours stated nowhere in the tender

    @property
    def recall(self) -> float | None:
        return sum(f.found for f in self.facts) / len(self.facts) if self.facts else None

    @property
    def status(self) -> str:
        if not self.etimad:
            return "ours-only" if self.ours else "absent"
        if not self.section.fields:   # nothing of the entity's own there = the regulation's fixed text
            return "no-home" if self.facts else "standard"
        if not self.ours:
            return "dropped"
        if self.extra_numbers:
            return "contradicts"
        r = self.recall
        if r is None or r >= 0.8:
            return "kept"
        return "partial" if r >= 0.4 else "lost"


def pcts(text_norm: str) -> list[str]:
    return [a or b for a, b in PCT.findall(text_norm)]


def near(v: str, unit: str, text_norm: str) -> bool:
    """«25 يوم», «(25) يوماً», «ثلاثة (3) أسابيع», and «اسابيع 3» as a PDF's text layer gives it: one word apart at most."""
    u = unit[:3]
    n = rf"(?<![\d.]){re.escape(v)}(?![\d.])"   # «12سنه» comes glued in PDF text
    return re.search(rf"{n} ?(?:\S+ )?\w{{0,3}}{u}|{u}\w* (?:\S+ )?{n}", text_norm) is not None


def tokens(text: str) -> set[str]:
    return {w for w in et.norm(text).split() if len(w) > 2 and w not in STOP and not w.isdigit()}


def etimad_text(b: et.Booklet, s: Section) -> str:
    if s.part:
        return next((t for p, t in b.parts.items() if s.part in et.norm(p)), "")
    out = []
    for want in s.titles:
        for n, (title, text) in sorted(b.clauses.items()):
            t = et.norm(title)
            # «الغرامات» must not take «غرامات التأخير»: exact title, or a prefix when the wanted title is a phrase
            if t == want or (" " in want and t.startswith(want)):
                out.append(text)
                break
    return " ".join(x for x in out if x).strip()


def table_rows(b: et.Booklet, s: Section) -> list[str]:
    """Names in the section's tables: BoQ items, job titles, materials, equipment."""
    rows = []
    for t in b.tables:
        if not any(et.norm(t.clause_title).startswith(w) for w in s.titles):
            continue
        name_col = next((c for c in t.columns if any(k in c for k in ("البند", "المسمى الوظيفي", "اسم", "الصنف", "المعده", "المعدة"))
                         and "رمز" not in c and "وصف" not in c), None)
        rows += [r.get(name_col, "") for r in t.rows if name_col and r.get(name_col, "").strip()]
    return list(dict.fromkeys(rows))


def sentences(text: str) -> list[str]:
    """The entity's own sentences: bullets and full stops; short fragments are not facts."""
    parts = re.split(r"[•\n؛]|(?<=[.!؟])\s", text)
    return [p.strip(" -–•.") for p in parts if len(tokens(p)) >= 4 and not says_nothing(p)]


POINTER = re.compile(r"\b(حسب|انظر|يرجي الرجوع|الرجوع|مرفق|ملحق|المرفقات|الكراسه|الجدوله)\b")
NONE = re.compile(r"\b(لا يوجد|لايوجد|غير مطلوب|لا ينطبق)\b")


def says_nothing(sentence: str) -> bool:
    """«ثانياً: جدول مواصفات المعدات لا يوجد», «حسب الجدولة في كراسة الشروط»: no fact to carry over."""
    n = et.norm(sentence)
    return bool(NONE.search(n)) or (len(n.split()) <= 8 and bool(POINTER.search(n)))


def template_sentences(booklets: list[tuple[str, et.Booklet]]) -> frozenset[str]:
    """Sentences that booklets of two different entities share word for word: the regulation's standard text.

    `booklets` is (entity, booklet). An entity reusing its own wording across tenders does not make it standard;
    with booklets from fewer than two entities nothing can be told apart, and Section.entity decides instead.
    """
    owners: dict[str, set[str]] = {}
    for entity, b in booklets:
        texts = [t for _, t in b.clauses.values()] + list(b.parts.values())
        for x in {et.norm(x) for t in texts for x in sentences(t)}:
            owners.setdefault(x, set()).add(et.norm(entity))
    return frozenset(x for x, who in owners.items() if len(who) >= 2)


def facts_of(b: et.Booklet, s: Section, text: str, template: frozenset[str] = frozenset()) -> list[Fact]:
    n = et.norm(text)
    if s.key == "place":   # «داخل المملكة منطقة مكة المكرمة جدة»: what matters is the city it ends with
        return [Fact("city", text.split()[-1])] if text.split() else []
    out = [Fact("duration", f"{v} {u}") for v, u in dict.fromkeys(DUR.findall(n))]
    out += [Fact("percent", f"{v}%") for v in dict.fromkeys(pcts(n))]
    out += [Fact("money", f"{v} ريال") for v in dict.fromkeys(MONEY.findall(n))]
    out += [Fact("row", r) for r in table_rows(b, s)]
    tabled = any(any(et.norm(b.title(k)).startswith(w) for w in s.titles) for k in b.table_clauses)
    if not tabled:   # a table clause's text is its cells, already counted as rows
        own = [x for x in sentences(text) if et.norm(x) not in template] if template else sentences(text) if s.entity else []
        out += [Fact("sentence", x) for x in own[:40]]
    return out


def has(fact: Fact, ours_norm: str, ours_tokens: set[str]) -> bool:
    if fact.kind == "duration":
        return near(*fact.text.split(" ", 1), ours_norm)
    if fact.kind == "percent":
        return fact.text.rstrip("%") in pcts(ours_norm)
    if fact.kind == "money":
        return fact.text.split()[0].replace(",", "") in ours_norm.replace(",", "")
    if fact.kind == "city":
        return et.norm(fact.text) in ours_norm.split()
    want = tokens(fact.text)
    if not want:
        return True
    if fact.kind == "row":
        return et.norm(fact.text) in ours_norm or len(want & ours_tokens) / len(want) >= 0.8
    return len(want & ours_tokens) / len(want) >= 0.6


def field_text(v) -> str:
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return "\n".join(" — ".join(str(x) for x in (i.values() if isinstance(i, dict) else [i]) if str(x)) for i in v)
    return "" if v is None else json.dumps(v, ensure_ascii=False)


def our_payload(run_dir: Path) -> dict:
    """What the generated page shows: final.json (accepted changes applied), else smart fill's payload."""
    if (run_dir / "final.json").exists():
        return json.loads((run_dir / "final.json").read_text(encoding="utf-8"))
    if (run_dir / "smartfill.json").exists():
        return json.loads((run_dir / "smartfill.json").read_text(encoding="utf-8")).get("payload", {})
    return {}


def compare(b: et.Booklet, payload: dict, corpus_norm: str, template: frozenset[str] = frozenset()) -> list[Row]:
    rows = []
    for s in SECTIONS:
        etimad = etimad_text(b, s)
        if s.key == "annexes" and et.norm(etimad) == et.norm(etimad_text(b, BY_KEY["special"])):
            etimad = ""   # Etimad printed the special conditions again here: no annexes are listed
        if s.key == "boq" and b.boq:   # the BoQ section's text is its table; the rows are the facts
            etimad = etimad or "table"
        ours = "\n".join(field_text(payload.get(f)) for f in s.fields).strip()
        row = Row(s, etimad, ours, facts_of(b, s, etimad, template) if etimad else [])
        on, ot = et.norm(ours), tokens(ours)
        for f in row.facts:
            f.found = has(f, on, ot)
        # A rate or a duration our page states that the tender states nowhere is made up. Only written fields are
        # checked: a field that pastes a whole attachment takes its numbers from it, and PDF text layers scramble
        # table cells («لمده%5 ستكون اسابيع4»), so those could not be traced reliably anyway.
        written = " ".join(field_text(payload.get(f)) for f in s.fields if len(field_text(payload.get(f))) <= PASTED)
        if etimad and written:
            wn = et.norm(written)
            mine = {f"{v}%" for v in pcts(wn)} | {f"{v} {u}" for v, u in DUR.findall(wn)}
            row.extra_numbers = sorted(x for x in mine if not _stated(x, corpus_norm))
        rows.append(row)
    return rows


def _stated(fact: str, corpus_norm: str) -> bool:
    if fact.endswith("%"):
        return fact.rstrip("%") in pcts(corpus_norm)
    v, u = fact.split(" ", 1)
    if near(v, u, corpus_norm):
        return True
    n = float(v)   # a duration restated in days: 5 years → 1825 days, 6 months → 180 days
    return u.startswith(("يوم", "ايام")) and any(
        n == k * per and near(str(k), unit, corpus_norm)
        for per, unit in ((365, "سن"), (30, "شه"), (7, "اسب")) for k in range(1, 11))
