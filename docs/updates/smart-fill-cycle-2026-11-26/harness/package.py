"""One zip per test booklet: its input files, what Tanfeeth produced, Etimad's original, and the comparison.

usage: python3 package.py <run-dir> <out-dir> [<before-run-dir>]
Needs report.html per tender already written (report.py) — this writes the fields listing, prints the PDFs and zips.
"""
import html
import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).parent
PACK = Path.home() / "Downloads/tanfeeth-smartfill-test"
ETIMAD = Path.home() / "Downloads/etimad_bulk_5_tenders"
LABELS = json.loads((HERE / "labels.json").read_text())
sys.path.insert(0, str(HERE))
from report import CSS, page  # noqa: E402

E = html.escape
ORIGIN = {"brief": "من الملفات", "draft": "مسودة الذكاء", "template": "نص نظامي جاهز", "default": "افتراض المعالج"}
SHORT = {"261139005967": "تهيئة وتجهيز موقع بجدة", "261139006109": "تشغيل منظومة الجاهزية الاتصالية", "261139006550": "توريد وتركيب دروع رصاصية بالأحساء",
         "261139006567": "توريد جهاز قياس الضغط بالخبر", "261139006593": "تشغيل وصيانة غرف تفتيش الاتصالات بينبع"}


def show(value) -> str:
    if isinstance(value, bool):
        return "نعم" if value else "لا"
    if isinstance(value, (int, float)):
        return f"{value:g}"
    if isinstance(value, str):
        return E(value).replace("\n", "<br>")
    if isinstance(value, list) and all(isinstance(x, str) for x in value):
        return "، ".join(E(x) for x in value)
    if isinstance(value, list):
        rows = []
        for item in value:
            if isinstance(item, dict) and "title" in item:   # criteria tree
                def walk(node, depth=0):
                    rows.append(f"{'— ' * depth}{E(str(node.get('title')))} ({node.get('weight')}٪)")
                    for child in node.get("children") or []:
                        walk(child, depth + 1)
                walk(item)
            elif isinstance(item, dict):
                rows.append(" — ".join(E(str(v)) for k, v in item.items() if v and k not in ("dueDateCalendar",)))
        return "<br>".join(rows)
    return E(json.dumps(value, ensure_ascii=False))


def fields_html(run: Path, ref: str) -> str:
    cyc = run / ref
    fill = json.loads((cyc / "smartfill.json").read_text())
    applied = json.loads((cyc / "applied.json").read_text()) if (cyc / "applied.json").exists() else {"keys": list(fill["payload"])}
    stored = json.loads((cyc / "tender-data.json").read_text())["data"]
    grounded, template = set(fill.get("groundedKeys") or []), set(fill.get("templateKeys") or [])
    title = json.loads((cyc / "run.json").read_text())["title"]
    out = [f"<h1>ما كتبته التعبئة الذكية</h1><p class='meta'>{E(title)} — {ref}<br>كل حقل بقيمته ومصدره: «من الملفات» ما نصّت عليه الملفات المرفوعة، و«مسودة الذكاء» ما صاغه النموذج من سياق المشروع، و«نص نظامي جاهز» قالبُ المنصة.</p>",
           "<table><tr><th style='width:22%'>الحقل</th><th>القيمة</th><th style='width:13%'>المصدر</th></tr>"]
    for key in applied["keys"]:
        if key == "contractModelKey" or key not in stored:
            continue
        origin = "brief" if key in grounded else "template" if key in template else "draft"
        tone = {"brief": "ok", "draft": "mid", "template": "na"}[origin]
        out.append(f"<tr><td>{E(LABELS.get(key, key))}</td><td>{show(stored[key])}</td><td><span class='pill {tone}'>{ORIGIN[origin]}</span></td></tr>")
    out.append("</table>")
    tables = stored.get("boqTables") or []
    if tables:
        out.append(f"<h2>جداول الكميات ({len(tables)})</h2>")
        for t in tables:
            out.append(f"<p>{E(t.get('name') or t.get('type') or '')} — {E(t.get('type') or '')} — {len(t.get('rows') or [])} بندًا (من ملف الجهة كما هو).</p>")
    return page("حقول التعبئة الذكية", "".join(out))


def main(run: Path, out: Path, before: Path | None):
    out.mkdir(parents=True, exist_ok=True)
    jobs = []
    for cmp_path in sorted(run.glob("*/compare.json")):
        ref = cmp_path.parent.name
        cyc = run / ref
        subprocess.run([sys.executable, str(HERE / "report.py"), str(run), ref] + ([str(before)] if before else []), check=True)
        (cyc / "fields.html").write_text(fields_html(run, ref), encoding="utf-8")
        jobs += [str(cyc / "report.html"), str(cyc / "report.pdf"), str(cyc / "fields.html"), str(cyc / "fields.pdf")]
        booklet = next((p for p in (ETIMAD / ref / "مرفقات").glob("_كراسة*.html")), None)
        if booklet:
            jobs += [str(booklet), str(cyc / "etimad-booklet.pdf")]
    subprocess.run([sys.executable, str(HERE / "report.py"), str(run), "--summary"] + ([str(before)] if before else []), check=True)
    jobs += [str(run / "summary.html"), str(out / "ملخص المقارنة - التعبئة الذكية.pdf")]
    subprocess.run(["node", str(HERE / "print.cjs"), *jobs], check=True)

    for cmp_path in sorted(run.glob("*/compare.json")):
        ref = cmp_path.parent.name
        cyc = run / ref
        name = f"{ref} - {SHORT.get(ref, ref)}"
        target = out / f"{name}.zip"
        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
            z.write(cyc / "report.pdf", f"{name}/المقارنة مع اعتماد.pdf")
            for src, dst in (("1-نطاق-العمل.pdf", "نطاق العمل.pdf"), ("2-المواصفات-والشروط.pdf", "المواصفات والشروط.pdf"), ("3-جدول-الكميات.xlsx", "جدول الكميات.xlsx")):
                z.write(PACK / ref / src, f"{name}/1 - الملفات المرفوعة في التعبئة الذكية/{dst}")
            z.write(cyc / "booklet.docx", f"{name}/2 - مخرجات تنفيذ/كراسة تنفيذ.docx")
            z.write(cyc / "booklet.pdf", f"{name}/2 - مخرجات تنفيذ/كراسة تنفيذ.pdf")
            z.write(cyc / "fields.pdf", f"{name}/2 - مخرجات تنفيذ/حقول التعبئة الذكية.pdf")
            if (cyc / "etimad-booklet.pdf").exists():
                z.write(cyc / "etimad-booklet.pdf", f"{name}/3 - أصل اعتماد/كراسة اعتماد.pdf")
            for p in sorted((ETIMAD / ref / "مرفقات").iterdir()):
                if p.suffix.lower() == ".pdf" and not p.name.startswith("_"):
                    z.write(p, f"{name}/3 - أصل اعتماد/مرفقات اعتماد/{p.name}")
            details = ETIMAD / ref / "تفاصيل.json"
            if details.exists():
                d = json.loads(details.read_text())
                rows = "".join(f"<tr><td>{E(str(k))}</td><td>{E(str(v))}</td></tr>" for part in (d.get("basicInfo") or {}, (d.get("dates") or {}).get("pairs") or {}, (d.get("classification") or {}).get("pairs") or {})
                               for k, v in part.items() if v not in (None, "") and "الوقت المتبقى" not in str(k) and "حالة العرض" not in str(k))
                (cyc / "etimad-details.html").write_text(page("تفاصيل المنافسة على اعتماد", f"<h1>تفاصيل المنافسة على اعتماد</h1><p class='meta'>{ref}</p><table><tr><th style='width:34%'>البيان</th><th>القيمة</th></tr>{rows}</table>"), encoding="utf-8")
                subprocess.run(["node", str(HERE / "print.cjs"), str(cyc / "etimad-details.html"), str(cyc / "etimad-details.pdf")], check=True)
                z.write(cyc / "etimad-details.pdf", f"{name}/3 - أصل اعتماد/تفاصيل المنافسة على اعتماد.pdf")
        print(target.name, round(target.stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]) if len(sys.argv) > 3 else None)
