"""Deliverables: the BoQ workbook, the two PDFs, and the generated-booklet page."""
import html
import json
import re
import shutil
import subprocess
import sys
from html import escape
from pathlib import Path

import markdown
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from .config import CHROME_CANDIDATES, CHROME_NO_SANDBOX, FONTS, GUIDE

GREEN = "02594D"

def to_number(s: str):
    """A quantity cell as a number when the whole cell is one ("1,200", "١٬٢٠٠", "12.5"); otherwise its text, untouched.

    "1,5" is not 15: a lone comma before one or two digits is a decimal comma, and anything that is not plainly a
    number («حسب الطلب», "10-12") stays text rather than being guessed.
    """
    t = str(s or "").translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).replace("٬", ",").replace("٫", ".").strip()
    if re.fullmatch(r"-?\d{1,3}(,\d{3})+(\.\d+)?", t) or re.fullmatch(r"-?\d+(\.\d+)?", t):
        return float(t.replace(",", ""))
    if re.fullmatch(r"-?\d+,\d{1,2}", t):
        return float(t.replace(",", "."))
    return s


def as_text(cell, value) -> None:
    """Write source text as text: a description starting with «=» must not become a live formula in the user's Excel."""
    cell.value = value
    if isinstance(value, str) and value[:1] in "=+-@":
        cell.data_type = "s"


def write_boq(boq: dict, out: Path) -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = "جدول الكميات"
    ws.sheet_view.rightToLeft = True
    thin = Side(style="thin", color="BFC9C6")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    head_fill = PatternFill("solid", fgColor=GREEN)
    sect_fill = PatternFill("solid", fgColor="E6EFED")
    headers = ["م", "رقم البند", "وصف البند", "المواصفات", "الوحدة", "الكمية", "سعر الوحدة", "الإجمالي", "ملاحظات"]
    widths = [6, 12, 50, 45, 12, 12, 16, 18, 30]

    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(headers))
    ws["A1"] = boq["project_name"] or "جدول الكميات"
    ws["A1"].font = Font(bold=True, size=14, color=GREEN)
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=len(headers))
    ws["A2"] = " — ".join(x for x in [boq["entity"], boq["tender_number"]] if x)
    ws["A2"].font = Font(color="555555")

    for c, (h, w) in enumerate(zip(headers, widths), 1):
        cell = ws.cell(row=4, column=c, value=h)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = head_fill
        cell.border = border
        cell.alignment = Alignment(horizontal="center", vertical="center")
        ws.column_dimensions[get_column_letter(c)].width = w
    ws.freeze_panes = "A5"

    # A multi-year BoQ: the quantity column is the total, and each period has its own column after the notes.
    period_names = list(dict.fromkeys(name for it in boq["items"] for name, _ in it.get("periods") or []))
    for k, name in enumerate(period_names):
        cell = ws.cell(row=4, column=len(headers) + 1 + k, value=f"كمية {name}")
        cell.font, cell.fill, cell.border = Font(bold=True, color="FFFFFF"), head_fill, border
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        ws.column_dimensions[get_column_letter(len(headers) + 1 + k)].width = 14

    row, n, section, first = 5, 0, None, 5
    for it in boq["items"]:
        if it["section"] and it["section"] != section:
            section = it["section"]
            ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=len(headers))
            c = ws.cell(row=row, column=1, value=section)
            c.font, c.fill = Font(bold=True, color=GREEN), sect_fill
            row += 1
        n += 1
        vals = [n, it["item_no"], it["description"], it["specs"], it["unit"], to_number(it["quantity"]), None,
                f'=IF(AND(ISNUMBER(F{row}),ISNUMBER(G{row})),F{row}*G{row},"")', it["notes"]]
        for c, v in enumerate(vals, 1):
            cell = ws.cell(row=row, column=c)
            if c == 8:
                cell.value = v                          # the lab's own total formula
            else:
                as_text(cell, v)
            cell.border = border
            cell.alignment = Alignment(wrap_text=True, vertical="top", horizontal="center" if c in (1, 2, 5, 6) else None)
            if c in (6, 7, 8):
                cell.number_format = "#,##0.00"
        per = dict(it.get("periods") or [])
        for k, name in enumerate(period_names):
            cell = ws.cell(row=row, column=len(headers) + 1 + k, value=to_number(per.get(name, "")) if per.get(name) else None)
            cell.border, cell.alignment = border, Alignment(horizontal="center", vertical="top")
        row += 1

    if n:
        ws.cell(row=row, column=7, value="الإجمالي").font = Font(bold=True)
        total = ws.cell(row=row, column=8, value=f"=SUM(H{first}:H{row - 1})")
        total.font, total.number_format, total.border = Font(bold=True, color=GREEN), "#,##0.00", border
    wb.save(out)


def font_css() -> str:
    faces = []
    for weight, name in [(400, "Regular"), (600, "SemiBold"), (700, "Bold")]:
        f = FONTS / f"IBMPlexSansArabic-{name}.ttf"
        if f.exists():
            faces.append(f"@font-face{{font-family:'Plex Arabic';font-weight:{weight};src:url('{f.as_uri()}')}}")
    return "".join(faces)


def write_pdf(title: str, md: str, meta: dict, out: Path) -> None:
    body = markdown.markdown(md, extensions=["tables", "sane_lists"])
    sub = " — ".join(escape(x) for x in [meta["entity"], meta["tender_number"]] if x)
    html = f"""<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
{font_css()}
@page{{size:A4;margin:22mm 18mm}}
body{{font-family:'Plex Arabic','Geeza Pro','Arial',sans-serif;font-size:11.5pt;line-height:1.9;color:#1c2422}}
header{{border-bottom:3px solid #{GREEN};padding-bottom:10px;margin-bottom:22px}}
header .kind{{color:#{GREEN};font-weight:700;font-size:20pt;line-height:1.4}}
header .proj{{font-weight:600;font-size:13pt}} header .sub{{color:#5b6865;font-size:10pt}}
h1,h2{{color:#{GREEN};font-size:14.5pt;margin:22px 0 8px;break-after:avoid}}
h3,h4{{font-size:12.5pt;margin:16px 0 6px;break-after:avoid}}
table{{width:100%;border-collapse:collapse;margin:12px 0;font-size:10.5pt}}
th{{background:#{GREEN};color:#fff;font-weight:600}}
th,td{{border:1px solid #bfc9c6;padding:6px 8px;text-align:start;vertical-align:top}}
tr{{break-inside:avoid}} tr:nth-child(even) td{{background:#f4f8f7}}
</style></head><body>
<header><div class="kind">{escape(title)}</div><div class="proj">{escape(meta['project_name'])}</div><div class="sub">{sub}</div></header>
{body}</body></html>"""
    html_path = out.with_suffix(".html")
    html_path.write_text(html, encoding="utf-8")
    chrome = next((c for c in CHROME_CANDIDATES if Path(c).exists() or shutil.which(c)), None)
    if not chrome:
        print(f"  لم أجد Chrome — تُرك HTML بدل PDF: {html_path}", file=sys.stderr)
        return
    subprocess.run([chrome, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", *(["--no-sandbox"] if CHROME_NO_SANDBOX else []),
                    f"--print-to-pdf={out}", html_path.as_uri()], check=True, capture_output=True)
    html_path.unlink()



def generated_html(job_dir: Path, title: str) -> str | None:
    """The generated booklet: Tanfeeth's smart-fill fields with accepted changes applied, laid out for reading."""
    if not (job_dir / "smartfill.json").exists():
        return None
    payload = json.loads((job_dir / "final.json").read_text(encoding="utf-8")) if (job_dir / "final.json").exists() else \
        json.loads((job_dir / "smartfill.json").read_text(encoding="utf-8"))["payload"]
    labels = dict(re.findall(r"(\w+):\s*\{\s*label:\s*'([^']+)'", GUIDE.read_text(encoding="utf-8"))) if GUIDE.exists() else {}
    e = html.escape

    def body(v) -> str:
        if isinstance(v, str):
            return "".join(f"<p>{e(line)}</p>" for line in v.splitlines() if line.strip()) or "<p class=m>—</p>"
        if isinstance(v, list) and v and all(isinstance(x, dict) for x in v):
            cols = list(dict.fromkeys(k for x in v for k in x))
            return "<table><tr>" + "".join(f"<th>{e(c)}</th>" for c in cols) + "</tr>" + "".join(
                "<tr>" + "".join(f"<td>{e(str(x.get(c, '')))}</td>" for c in cols) + "</tr>" for x in v) + "</table>"
        if isinstance(v, list):
            return "<ul>" + "".join(f"<li>{e(str(x))}</li>" for x in v) + "</ul>" if v else "<p class=m>—</p>"
        return f"<pre>{e(json.dumps(v, ensure_ascii=False, indent=1))}</pre>"

    return ('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>'
            "body{font:15px/1.9 'Geeza Pro','Segoe UI',Arial,sans-serif;color:#14201d;margin:24px;max-width:900px}"
            "h1{font-size:20px;color:#02594d;border-bottom:3px solid #02594d;padding-bottom:8px}"
            "h2{font-size:16px;color:#02594d;margin:22px 0 4px}h2 small{color:#5d6b66;font:12px ui-monospace,monospace;margin-inline-start:8px}"
            "p{margin:4px 0}.m{color:#5d6b66}table{border-collapse:collapse;width:100%;font-size:13px}"
            "th,td{border:1px solid #d6dad3;padding:5px 8px;text-align:start;vertical-align:top}th{background:#02594d;color:#fff}"
            f"</style><h1>كراسة الشروط والمواصفات — الحقول المولَّدة</h1><p class=m>{e(title)}</p>"
            + "".join(f"<h2>{e(labels.get(k, k))}<small>{e(k)}</small></h2>{body(v)}" for k, v in payload.items()) + "</html>")

