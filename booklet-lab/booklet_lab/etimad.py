"""Ground truth read straight from Etimad's own pages, with no model in the loop.

Etimad serves the booklet («كراسة الشروط والمواصفات») and the tender-details report as HTML pages built from
its database, so their values can be read exactly: the cover (name, booklet number, issue date), every numbered
clause, and every bill-of-quantities table (`<table summary="QT">`). The quality tests compare the lab's output
with what this module reads, and compare the three Etimad sources (booklet, details report, تفاصيل.json) with
each other.
"""
from __future__ import annotations

import html
from html.parser import HTMLParser
import json
import re
from dataclasses import dataclass, field
from pathlib import Path

AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
BIDI = re.compile(r"[​-‏‪-‮⁦-⁩﻿]")
TAG = re.compile(r"<[^>]+>")
WS = re.compile(r"\s+")


def clean(text: str) -> str:
    """Visible text of an HTML fragment on one line: tags out, entities decoded, bidi marks and runs of space gone."""
    text = re.sub(r"<(script|style)\b.*?</\1>", " ", text or "", flags=re.S | re.I)
    text = re.sub(r"<br\s*/?>|</p>|</li>|</div>", " ", text, flags=re.I)
    return WS.sub(" ", BIDI.sub("", html.unescape(TAG.sub(" ", text)))).strip()


def norm(text: str) -> str:
    """Comparison form: digits to ASCII, alef/yaa/taa-marbuta variants folded, tatweel/diacritics and punctuation out."""
    t = BIDI.sub("", str(text or "")).translate(AR_DIGITS)
    t = re.sub(r"[ً-ٰٟـ]", "", t)          # harakat, tatweel
    t = re.sub("[إأآٱ]", "ا", t).replace("ى", "ي").replace("ة", "ه")
    t = re.sub(r"[^\w%./]+", " ", t)
    return WS.sub(" ", t).strip().lower()


def number(text) -> float | None:
    """A cell or field as a number ("1,200.50", "١٬٢٠٠", "1 200", "١٢٫٥", "1.200,50", "25 يوم" → 25); None when it holds none.

    Thousands are written with a comma, the Arabic separator (٬) or a space, and decimals with a dot or the Arabic
    decimal mark (٫); a quantity read as 1 instead of 1200 is the worst error this lab can make, so each is handled.
    """
    t = str(text or "").translate(AR_DIGITS).replace("٫", ".").replace("٬", ",")
    t = re.sub(r"(?<=\d)[   ](?=\d{3}(?!\d))", ",", t)        # 1 200 → 1,200 (space, no-break and thin spaces)
    european = re.search(r"-?\d{1,3}(?:\.\d{3})+,\d+", t)           # 1.200,50
    if european:
        return float(european.group().replace(".", "").replace(",", "."))
    m = re.search(r"-?\d[\d,]*(?:\.\d+)?", t)
    return float(m.group().replace(",", "")) if m else None


# ---------------------------------------------------------------- the booklet page
@dataclass
class BoqTable:
    clause: int                     # number of the clause the table sits under (numbering differs between booklets)
    clause_title: str               # «جدول الكميات والأسعار», «الأصناف والمواد», «فريق العمل» …
    title: str                      # the blue heading above it, e.g. «نموذج عام المواد»
    columns: list[str]              # leaf columns, year groups prefixed: «السنة الأولى/الكمية»
    rows: list[dict[str, str]]      # one dict per body row, keyed by `columns`
    problems: list[str] = field(default_factory=list)   # rows the reader could not place: never silently dropped

    @property
    def kind(self) -> str:
        cols = " ".join(self.columns)
        return "workforce" if "المسمى الوظيفي" in cols else "items"

    @property
    def years(self) -> list[str]:
        return list(dict.fromkeys(c.split("/", 1)[0] for c in self.columns if "/" in c))


@dataclass
class BoqLine:
    """One BoQ row reduced to what any extraction must keep."""
    table: str
    serial: str
    code: str
    name: str                       # «البند» / «المسمى الوظيفي»
    description: str                # «وصف البند»
    specs: str
    unit: str
    per_year: list[float | None]    # quantity (or headcount) per year column group
    kind: str
    extra: dict[str, str] = field(default_factory=dict)   # the row's other filled columns («الفئة», «أقل مؤهل للقبول» …)
    periods: list[str] = field(default_factory=list)       # the year-group headings the quantities sit under

    @property
    def quantity(self) -> float | None:
        """The quantity a BoQ carries: the total over the contract's periods, as Etimad's own table adds up.

        It used to be one period's figure when every period agreed, so a five-year booklet's BoQ showed a fifth of
        its quantities; each period's own figure is kept beside the total (`line_item` → `periods`).
        """
        vals = [q for q in self.per_year if q is not None]
        return sum(vals) if vals else None

    @property
    def same_every_period(self) -> bool:
        """Every period is filled and they all hold the same figure (an empty period is not «the same»)."""
        return None not in self.per_year and len(set(self.per_year)) == 1


@dataclass
class Booklet:
    path: Path
    name: str = ""
    booklet_no: str = ""
    issue_date: str = ""
    model: str = ""                 # the Ministry model Etimad printed it on, as its cover names it: «توريد عام», «نموذج عام» …
    clauses: dict[int, tuple[str, str]] = field(default_factory=dict)   # number → (title, text)
    parts: dict[str, str] = field(default_factory=dict)                  # «القسم العاشر : الشروط الخاصة» → text
    tables: list[BoqTable] = field(default_factory=list)
    table_clauses: set[int] = field(default_factory=set)               # clauses whose body holds any <table>
    raw_text: str = ""

    @property
    def boq_tables(self) -> list[BoqTable]:
        """Tables of the «جدول الكميات والأسعار» clause (its number differs between booklets: 66, 68 …)."""
        return [t for t in self.tables if "جدول الكميات" in t.clause_title]

    @property
    def spec_tables(self) -> list[BoqTable]:
        """The same items repeated under «الأصناف والمواد» / «فريق العمل» in the specifications part."""
        return [t for t in self.tables if "جدول الكميات" not in t.clause_title]

    def by_title(self, *words: str) -> tuple[int, str, str] | None:
        """First clause whose title holds all `words`: (number, title, text)."""
        for n, (title, text) in sorted(self.clauses.items()):
            if all(w in title for w in words):
                return n, title, text
        return None

    @property
    def boq(self) -> list[BoqLine]:
        out = []
        for t in self.boq_tables:
            for r in t.rows:
                out.append(boq_line(t, r))
        return out

    def clause(self, n: int) -> str:
        return self.clauses.get(n, ("", ""))[1]

    def title(self, n: int) -> str:
        return self.clauses.get(n, ("", ""))[0]


def _cell(row: dict, *names: str) -> str:
    for name in names:
        for k, v in row.items():
            if k.split("/")[-1] == name and v:
                return v
    return ""


def boq_line(t: BoqTable, row: dict) -> BoqLine:
    leaves = {c.split("/")[-1] for c in t.columns}
    wanted = ("العدد", "عدد") if t.kind == "workforce" else ("الكمية", "الكمية المطلوبة", "كمية")
    qty_leaf = next((w for w in wanted if w in leaves), next((c for c in sorted(leaves) if "كمي" in c or c.startswith("العدد")), wanted[0]))
    per_year = [number(row.get(f"{y}/{qty_leaf}", "")) for y in t.years] or [number(_cell(row, qty_leaf))]
    used = {"مسلسل", "رمز الصنف", "البند", "المسمى الوظيفي", "وصف البند", "المواصفات", "وحدة القياس", qty_leaf}
    extra = {k: v for k, v in row.items() if v and "/" not in k and k not in used and not PRICE.search(k)}
    return BoqLine(table=t.title, serial=_cell(row, "مسلسل"), code=_cell(row, "رمز الصنف"),
                   name=_cell(row, "البند", "المسمى الوظيفي"), description=_cell(row, "وصف البند"),
                   specs=_cell(row, "المواصفات"), unit=_cell(row, "وحدة القياس"), per_year=per_year, kind=t.kind,
                   extra=extra, periods=list(t.years))


PRICE = re.compile(r"سعر|الاجمالي|الإجمالي|قيمة|تكلفة")


H5 = re.compile(r"<h5[^>]*>\s*<strong>\s*(\d+)\s*-\s*(.*?)</strong>\s*</h5>", re.S)
H4 = re.compile(r"<h4[^>]*>\s*<strong>(.*?)</strong>\s*</h4>", re.S)
class _QtReader(HTMLParser):
    """Etimad's BoQ tables (`<table summary="QT">`) in a clause, read as HTML rather than by pattern.

    Rows are taken whatever attributes their tags carry; `colspan` and `rowspan` are expanded so every cell lands
    under its own column; a table nested inside a cell is not mistaken for the end of the table.
    """

    def __init__(self, src: str):
        super().__init__(convert_charrefs=True)
        self.starts = [0]
        for line in src.splitlines(keepends=True):
            self.starts.append(self.starts[-1] + len(line))
        self.tables: list[dict] = []
        self.depth = 0            # 0 outside a QT table, 1 inside it, 2+ inside a table nested in it
        self.head = False
        self.row: list[dict] | None = None
        self.cell: dict | None = None
        self.feed(src)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "table":
            if self.depth:
                self.depth += 1
                self.tables[-1]["problems"].append("جدول داخل خلية: لم يُقرأ ما بداخله")
            elif a.get("summary") == "QT":
                line, col = self.getpos()
                self.tables.append({"offset": self.starts[line - 1] + col, "head": [], "body": [], "problems": []})
                self.depth, self.head = 1, False
            return
        if self.depth != 1:
            return
        if tag == "thead":
            self.head = True
        elif tag == "tbody":
            self.head = False
        elif tag == "tr":
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            span = lambda k: max(1, int(a[k])) if str(a.get(k, "")).isdigit() else 1   # noqa: E731
            self.cell = {"text": [], "colspan": span("colspan"), "rowspan": span("rowspan"), "th": tag == "th",
                         "group": "colspan" in a}   # a header cell that declares a colspan (even 1) heads a group of leaves
        elif tag == "br" and self.cell is not None:
            self.cell["text"].append(" ")

    def handle_endtag(self, tag):
        if tag == "table" and self.depth:
            self.depth -= 1
            return
        if self.depth != 1:
            return
        if tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.cell["text"] = WS.sub(" ", BIDI.sub("", "".join(self.cell["text"]))).strip()
            self.row.append(self.cell)
            self.cell = None
        elif tag == "tr" and self.row is not None:
            if self.row:
                t = self.tables[-1]
                (t["head"] if self.head or (not t["body"] and all(c["th"] for c in self.row)) else t["body"]).append(self.row)
            self.row = None
        elif tag == "thead":
            self.head = False

    def handle_data(self, data):
        if self.depth == 1 and self.cell is not None:
            self.cell["text"].append(data)


def _table(raw: dict, clause: int, clause_title: str, title: str) -> BoqTable:
    head, problems = raw["head"], list(raw["problems"])
    second = [c["text"] for c in head[1]] if len(head) > 1 else []
    cols, j = [], 0
    for c in (head[0] if head else []):
        if c["group"] and second:                   # a year group: its leaves come from the second header row
            k = c["colspan"]
            cols += [f"{c['text']}/{leaf}" for leaf in second[j:j + k]]
            j += k                                  # Etimad repeats the leaf group once more; extra leaves are ignored
        else:
            cols.append(c["text"])
    rows, carried, section = [], {}, ""             # carried: column index → (rows still covered, text) of a rowspan
    for n, tr in enumerate(raw["body"], 1):
        if len(tr) == 1 and tr[0]["colspan"] > 1 and not carried:   # a heading row across the table, not an item
            section = tr[0]["text"]
            continue
        cells, i = [], 0
        for c in tr:
            while i in carried:                     # a cell from a row above still covers this column
                cells.append(carried[i][1])
                i += 1
            for k in range(c["colspan"]):
                cells.append(c["text"] if k == 0 else "")
                if c["rowspan"] > 1:
                    carried[i] = (c["rowspan"], c["text"] if k == 0 else "")
                i += 1
        while i in carried:
            cells.append(carried[i][1])
            i += 1
        carried = {k: (left - 1, text) for k, (left, text) in carried.items() if left > 1}
        if not any(cells):
            continue
        if len(cells) != len(cols):
            problems.append(f"الصف {n}: {len(cells)} خلية والأعمدة {len(cols)} — لم يُقرأ: {' | '.join(cells)[:160]}")
            continue
        row = dict(zip(cols, cells))
        if section:
            row["القسم"] = section
        rows.append(row)
    return BoqTable(clause=clause, clause_title=clause_title, title=title, columns=cols, rows=rows, problems=problems)


def read_booklet(path: Path) -> Booklet:
    src = path.read_text(encoding="utf-8", errors="replace")
    b = Booklet(path=path, raw_text=clean(src))
    cover = {clean(lbl).rstrip(":").strip(): clean(val) for lbl, val in
             re.findall(r"<h4[^>]*>\s*([^<]+?)\s*<span[^>]*>(.*?)</span>\s*</h4>", src, re.S)}
    b.name, b.booklet_no, b.issue_date = cover.get("اسم المنافسة", ""), cover.get("رقم الكراسة", ""), cover.get("تاريخ طرح الكراسة", "")
    named = re.search(r"نموذج كراسة الشروط والمواصفات\s*\(([^)]{2,80})\)", b.raw_text)
    b.model = named.group(1).strip() if named else ""

    # Every numbered clause runs to the next clause or part heading.
    marks = sorted([(m.start(), m.end(), "c", m) for m in H5.finditer(src)]
                   + [(m.start(), m.end(), "p", m) for m in H4.finditer(src) if clean(m.group(1)).startswith("القسم")])
    for i, (start, end, kind, m) in enumerate(marks):
        stop = marks[i + 1][0] if i + 1 < len(marks) else len(src)
        chunk = src[end:stop]
        if kind == "c":
            n = int(m.group(1))
            b.clauses[n] = (clean(m.group(2)), clean(chunk))
            if "<table" in chunk:
                b.table_clauses.add(n)
            for raw in _QtReader(chunk).tables:
                heads = re.findall(r'<h3 class="title[^>]*>(.*?)</h3>', chunk[:raw["offset"]], re.S)
                titles = [clean(h) for h in heads if clean(h) and clean(h) != "اسم الجدول"]
                b.tables.append(_table(raw, n, clean(m.group(2)), titles[-1] if titles else ""))
        else:
            b.parts[clean(m.group(1))] = clean(chunk)
    return b


# ---------------------------------------------------------------- the details report page
DATE_PAIR = re.compile(r"التاريخ:\s*([\d/]*)\s*الموافق:\s*([\d/]*)")


@dataclass
class Report:
    entity: str = ""
    name: str = ""
    number: str = ""
    value: str = ""
    purpose: str = ""
    dates: dict[str, tuple[str, str]] = field(default_factory=dict)   # label → (hijri, gregorian)
    place: str = ""
    raw_text: str = ""


REPORT_DATES = ["اخر موعد لإستلام استفسارات الموردين و إضافة الملحقات", "اخر موعد لإستلام العروض",
                "تاريخ و وقت فتح العروض", "التاريخ المتوقع للترسية", "تاريخ بدء الأعمال / الخدمات"]


def read_report(path: Path) -> Report:
    t = clean(path.read_text(encoding="utf-8", errors="replace"))
    r = Report(raw_text=t)

    def between(a: str, b: str) -> str:
        i = t.find(a)
        if i < 0:
            return ""
        j = t.find(b, i + len(a)) if b else -1
        return t[i + len(a): j if j > 0 else None].strip()

    r.entity = between("الجهة الحكومية", "المعلومات الأساسية")
    r.name = between("إسم المنافسة:", "رقم المنافسة:")
    r.number = between("رقم المنافسة:", "قيمة المنافسة")
    r.value = between("قيمة المنافسة", "الغاية من المنافسة")
    r.purpose = between("الغاية من المنافسة", "اخر موعد")
    for i, label in enumerate(REPORT_DATES):
        nxt = REPORT_DATES[i + 1] if i + 1 < len(REPORT_DATES) else "مكان تقديم العروض"
        m = DATE_PAIR.search(between(label, nxt))
        r.dates[label] = (m.group(1), m.group(2)) if m else ("", "")
    r.place = between("مكان التنفيذ", "مجال التصنيف")
    return r


# ---------------------------------------------------------------- تفاصيل.json (the collector's scrape)
def read_details(path: Path) -> dict:
    d = json.loads(path.read_text(encoding="utf-8"))
    d["_basic"] = {BIDI.sub("", k).strip(): BIDI.sub("", str(v)).strip() for k, v in (d.get("basicInfo") or {}).items()}
    d["_dates"] = {BIDI.sub("", k).strip(): BIDI.sub("", str(v)).strip()
                   for k, v in ((d.get("dates") or {}).get("pairs") or {}).items()}
    d["_class"] = {BIDI.sub("", k).strip(): BIDI.sub("", str(v)).strip()
                   for k, v in ((d.get("classification") or {}).get("pairs") or {}).items()}
    return d


def split_date(value: str) -> tuple[str, str]:
    """«21/11/2026 11/06/1448 09:59 AM» → (gregorian, hijri)."""
    found = re.findall(r"\d{1,2}/\d{1,2}/\d{4}", BIDI.sub("", value or ""))
    greg = next((x for x in found if int(x[-4:]) > 1900), "")
    hij = next((x for x in found if int(x[-4:]) < 1900), "")
    return greg, hij


def dmy(text: str) -> tuple[int, int, int] | None:
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", BIDI.sub("", text or ""))
    return (int(m.group(3)), int(m.group(2)), int(m.group(1))) if m else None


# ---------------------------------------------------------------- a tender folder
@dataclass
class Tender:
    ref: str
    folder: Path
    booklet: Booklet | None
    report: Report | None
    details: dict | None
    attachments: list[Path]


def find(folder: Path, prefix: str) -> Path | None:
    hits = sorted((folder / "مرفقات").glob(f"{prefix}*.html")) if (folder / "مرفقات").is_dir() else []
    return hits[0] if hits else None


def read_tender(folder: Path) -> Tender:
    bk, rp, dt = find(folder, "_كراسة"), find(folder, "_تقرير"), folder / "تفاصيل.json"
    att = sorted(p for p in (folder / "مرفقات").rglob("*") if p.is_file() and not p.name.startswith(("_", ".")))
    return Tender(ref=folder.name, folder=folder, booklet=read_booklet(bk) if bk else None,
                  report=read_report(rp) if rp else None, details=read_details(dt) if dt.exists() else None,
                  attachments=att)


# ---------------------------------------------------------------- a BoQ that only exists as an Etimad PDF
def read_boq_pdf(path: Path) -> list[BoqLine]:
    """Rows of Etimad's own «جدول الكميات» PDF export, read with pdftotext.

    Each row line ends «… الكمية  الوحدة  رمز الصنف(8 digits)  المسلسل»; the long description wraps over the lines
    around it, so this reader keeps code, unit, quantity and item name — enough to count and match the lines.
    """
    import shutil
    import subprocess
    import unicodedata
    if not shutil.which("pdftotext"):
        return []
    try:
        out = subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True, text=True, timeout=60).stdout
    except (subprocess.SubprocessError, OSError):
        return []
    lines = []
    for raw in out.splitlines():
        line = BIDI.sub("", unicodedata.normalize("NFKC", raw)).strip()
        if not re.search(r"\b\d{8}\s+\d+$", line):
            continue
        cells = re.split(r"\s{2,}", line)
        if len(cells) < 4 or number(cells[-4]) is None:      # a line the layout glued together: not read as a row
            continue
        serial, code, unit, qty, name = cells[-1], cells[-2], cells[-3], cells[-4], cells[-5] if len(cells) > 4 else ""
        lines.append(BoqLine(table=path.stem, serial=serial, code=code, name=name, description="", specs="",
                             unit=unit, per_year=[number(qty)], kind="items"))
    return lines


def attachment_texts(attachments: list[Path]) -> list[tuple[str, str]]:
    """(name, text) of every PDF the tender publishes, including the ones packed in zip attachments (nested once)."""
    import io
    import tempfile
    import zipfile

    out = []

    def from_zip(data: bytes, label: str, depth: int = 0) -> None:
        try:
            z = zipfile.ZipFile(io.BytesIO(data))
        except zipfile.BadZipFile:
            return
        for info in z.infolist():
            name = info.filename.lower()
            if name.endswith(".pdf"):
                with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
                    f.write(z.read(info))
                    f.flush()
                    out.append((f"{label}/{info.filename}", pdf_text(Path(f.name))))
            elif name.endswith(".zip") and depth < 2:
                from_zip(z.read(info), f"{label}/{info.filename}", depth + 1)

    for p in attachments:
        if p.suffix.lower() == ".pdf":
            out.append((p.name, pdf_text(p)))
        elif p.suffix.lower() == ".zip":
            from_zip(p.read_bytes(), p.name)
    return out


def pdf_text(path: Path) -> str:
    """Text layer of a PDF (NFKC folds Arabic presentation forms back to letters); '' when unreadable."""
    import shutil
    import subprocess
    import unicodedata
    if not shutil.which("pdftotext"):
        return ""
    try:
        out = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, text=True, timeout=60).stdout
    except (subprocess.SubprocessError, OSError):
        return ""
    return BIDI.sub("", unicodedata.normalize("NFKC", out))


# ---------------------------------------------------------------- the lab's BoQ, straight from Etimad
def _qty(q: float | None) -> str:
    return "" if q is None else str(int(q)) if float(q).is_integer() else f"{q:g}"


def line_item(ln: BoqLine) -> dict:
    """A BoQ line as the lab's result item (section, item_no, description, specs, unit, quantity, notes).

    The quantity is the total over the periods; each period's figure goes in `periods` (and the notes say so);
    a workforce line with no unit column is counted in «فرد».
    """
    notes = [f"رمز الصنف: {ln.code}"] if ln.code else []
    if ln.description and norm(ln.description) != norm(ln.name):
        notes.append(f"وصف البند: {ln.description}")
    notes += [f"{k}: {v}" for k, v in ln.extra.items()]
    vals = [q for q in ln.per_year if q is not None]
    periods: list[list[str]] = []
    if len(ln.per_year) > 1 and vals:
        names = ln.periods or [f"الفترة {i + 1}" for i in range(len(ln.per_year))]
        periods = [[n, _qty(q)] for n, q in zip(names, ln.per_year)]
        notes.append(f"الكمية مجموع {len(ln.per_year)} فترات: " + "، ".join(f"{n} {q or '—'}" for n, q in periods))
    return {"section": ln.table, "item_no": ln.serial, "description": ln.name or ln.description, "specs": ln.specs,
            "unit": ln.unit or ("فرد" if ln.kind == "workforce" else ""), "quantity": _qty(ln.quantity),
            "notes": "؛ ".join(notes), **({"periods": periods} if periods else {})}


def is_booklet_page(p: Path) -> bool:
    """Etimad's booklet page among the sources — by its name, or by what it holds when it was saved under another."""
    if p.suffix.lower() not in (".html", ".htm"):
        return False
    if "كراسة" in p.name:
        return True
    try:
        return 'summary="QT"' in p.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return False


def booklet_boq(paths: list[Path]) -> list[dict] | None:
    """The BoQ exactly as Etimad's booklet page states it, when the sources hold that page; else None."""
    for p in paths:
        if is_booklet_page(p):
            b = read_booklet(p)
            if b.boq:
                return [line_item(ln) for ln in b.boq]
    return None


def booklet_boq_problems(paths: list[Path]) -> list[str]:
    """What the reader could not place in the booklet page's BoQ tables (rows it did not read, nested tables)."""
    out = []
    for p in paths:
        if is_booklet_page(p):
            for t in read_booklet(p).boq_tables:
                out += [f"{t.title or t.clause_title}: {x}" for x in t.problems]
    return out


def boq_pdf_lines(paths: list[Path]) -> list[BoqLine]:
    """Lines of Etimad's own «جدول الكميات» PDF export among the sources ([] when there is none)."""
    for p in paths:
        if p.suffix.lower() == ".pdf" and "جدول الكميات" in p.name:
            lines = read_boq_pdf(p)
            if lines:
                return lines
    return []


def keep_official(items: list[dict], official: list[BoqLine]) -> list[dict]:
    """Model-read items reconciled with Etimad's «جدول الكميات» PDF, matched by item code — never by position.

    Tenders often attach the BoQ twice (Etimad's export and an English «BILL OF QUANTITY»); the model reads both.
    The section whose items carry the official codes is the official one: each of its lines takes the quantity and
    unit of the official line with the same code, an official line the model missed is added from the PDF, and a
    second section of the same length with no codes (the other copy) is left out. Any other section stays: it is
    real content the PDF does not cover. Without codes to match on, the model's items are kept as they are.
    """
    by_code = {ln.code: ln for ln in official if ln.code}
    if not by_code:
        return items

    def code_of(it: dict) -> str:
        text = " ".join(map(str, it.values()))
        return next((c for c in by_code if c in text), "")

    by_section: dict[str, list[dict]] = {}
    for it in items:
        by_section.setdefault(it.get("section", ""), []).append(it)
    hits = {sec: sum(bool(code_of(it)) for it in its) for sec, its in by_section.items()}
    best = max(hits, key=hits.get, default=None)
    if best is None or not hits[best]:
        return items
    out, seen = [], set()
    for sec, its in by_section.items():
        if sec != best:
            if hits[sec] == 0 and len(its) == len(official):
                continue                              # the same BoQ a second time, in another language
            out += its
            continue
        for it in its:
            ln = by_code.get(code_of(it))
            if ln is None or ln.code in seen:
                out.append(it)                        # no official line for it: kept as the model read it
                continue
            seen.add(ln.code)
            out.append({**it, "quantity": _qty(ln.quantity) or it.get("quantity", ""), "unit": ln.unit or it.get("unit", "")})
        for ln in official:                           # an official line the model did not read is not lost
            if ln.code and ln.code not in seen:
                out.append({**line_item(ln), "section": best})
    return out


def tender_activities(paths: list[Path]) -> list[str]:
    """Etimad's «نشاط المنافسة» from تفاصيل.json among the sources: Tanfeeth picks the Ministry booklet model from it."""
    for p in paths:
        if p.name == "تفاصيل.json":
            try:
                value = read_details(p)["_class"].get("نشاط المنافسة", "")
            except (OSError, ValueError, KeyError):
                continue
            return [a.strip() for a in re.split(r"[،,]\s*(?![^()]*\))", value) if a.strip()] if value else []
    return []


def tender_facts(paths: list[Path]) -> dict:
    """What Etimad states about the tender that Tanfeeth's booklet prints on its cover, plus its activity.

    Keys are Tanfeeth's tender-data keys: `title` (اسم المنافسة), `agencyTenderNumber` (رقم الكراسة, as the booklet
    cover gives it, else Etimad's tender number) and `activities` (نشاط المنافسة). Etimad is the source of truth (R-08).
    """
    facts: dict = {}
    for p in paths:
        if is_booklet_page(p):
            b = read_booklet(p)
            if b.name:
                facts.setdefault("title", b.name)
            if b.booklet_no:
                facts.setdefault("agencyTenderNumber", b.booklet_no)
            if b.model:
                facts.setdefault("etimadBookletModel", b.model)
        elif p.name == "تفاصيل.json":
            try:
                basic = read_details(p)["_basic"]
            except (OSError, ValueError, KeyError):
                continue
            if basic.get("اسم المنافسة"):
                facts.setdefault("title", basic["اسم المنافسة"])
            if basic.get("رقم المنافسة"):
                facts.setdefault("agencyTenderNumber", basic["رقم المنافسة"])
    activities = tender_activities(paths)
    if activities:
        facts["activities"] = activities
    return facts
