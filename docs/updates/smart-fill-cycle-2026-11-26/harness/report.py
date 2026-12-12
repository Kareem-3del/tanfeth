"""compare.json → an Arabic comparison report (HTML, printed to PDF by print.cjs).

usage: python3 report.py <run-dir> <ref> [<before-run-dir>]      → <run>/<ref>/report.html
       python3 report.py <run-dir> --summary <before-run-dir>     → <run>/summary.html
Expert notes are read from <run>/<ref>/review.json ({"verdict": str, "good": [...], "gaps": [...], "advice": [...]}).
"""
import html
import json
import sys
from pathlib import Path

CSS = """
@page { size: A4; margin: 16mm 14mm 16mm 14mm; }
* { box-sizing: border-box; }
body { font-family: 'IBM Plex Sans Arabic', 'Geeza Pro', sans-serif; direction: rtl; color: #17212b; font-size: 10.5pt; line-height: 1.75; margin: 0; }
h1 { font-size: 19pt; margin: 0 0 4px; color: #02594d; line-height: 1.4; }
h2 { font-size: 13.5pt; margin: 22px 0 8px; color: #02594d; border-bottom: 2px solid #02594d; padding-bottom: 4px; break-after: avoid; }
h3 { font-size: 11.5pt; margin: 14px 0 6px; break-after: avoid; }
p { margin: 4px 0 8px; }
.meta { color: #55626e; font-size: 9.5pt; }
.cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 14px 0 6px; }
.card { border: 1px solid #d5dde3; border-radius: 6px; padding: 8px 10px; break-inside: avoid; }
.card b { display: block; font-size: 15pt; line-height: 1.3; }
.card span { color: #55626e; font-size: 9pt; }
.ok b, .ok { color: #0b6b3a; } .bad b, .bad { color: #a8261c; } .mid b, .mid { color: #8a5a00; } .na { color: #6b7783; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.5pt; }
th { background: #eef3f2; white-space: nowrap; text-align: right; padding: 6px 8px; border: 1px solid #cfd8dc; font-weight: 600; }
td { padding: 5px 8px; border: 1px solid #d9e0e4; vertical-align: top; }
tr { break-inside: avoid; }
.pill { display: inline-block; padding: 0 8px; border-radius: 10px; font-size: 8.5pt; font-weight: 600; white-space: nowrap; }
.pill.ok { background: #e3f3ea; } .pill.bad { background: #fbe6e3; } .pill.mid { background: #fdf0d5; } .pill.na { background: #eef1f3; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.box { border: 1px solid #d5dde3; border-radius: 6px; padding: 8px 10px; font-size: 9pt; line-height: 1.7; }
.box h4 { margin: 0 0 4px; font-size: 9.5pt; color: #02594d; }
.sec { break-inside: avoid; margin-bottom: 10px; }
ul { margin: 4px 0 10px; padding-inline-start: 18px; } li { margin-bottom: 3px; }
.small { font-size: 9pt; color: #55626e; }
.verdict { border-inline-start: 4px solid #02594d; background: #f3f8f7; padding: 10px 12px; border-radius: 4px; }
"""

E = html.escape


def pill(text, tone):
    return f'<span class="pill {tone}">{E(text)}</span>'


def tone_of(verdict):
    return {"مطابق": "ok", "مختلف": "bad"}.get(verdict, "na")


def qty(v):
    return "" if v is None else f"{v:g}"


def page(title, body):
    return f'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>{E(title)}</title><style>{CSS}</style></head><body>{body}</body></html>'


def score(c):
    judged = [f for f in c["facts"] if f["verdict"] != "لا مرجع في اعتماد" and "ليس من عمل" not in f.get("note", "") and f["label"] != "اسم المنافسة"]
    return sum(f["verdict"] == "مطابق" for f in judged), len(judged)


def one(run: Path, ref: str, before: Path | None):
    c = json.loads((run / ref / "compare.json").read_text())
    b = json.loads((before / ref / "compare.json").read_text()) if before and (before / ref / "compare.json").exists() else None
    review_path = run / ref / "review.json"
    review = json.loads(review_path.read_text()) if review_path.exists() else None
    t, st, boq = c["type"], c["structure"], c["boq"]
    ok, total = score(c)
    out = [f"<h1>{E(c['title'])}</h1>",
           f"<p class='meta'>الرقم المرجعي في اعتماد: {E(ref)} — الجهة الطارحة في اعتماد: {E(c['entity_etimad'])} — نوع المنافسة: {E(c['type_etimad'])}<br>"
           f"مقارنة ما أخرجته منصة تنفيذ (تعبئة ذكية من الملفات الثلاثة، بلا استعانة بمشاريع مشابهة) بأصل المنافسة على اعتماد.</p>"]

    type_tone = "na" if t["same"] is None else ("ok" if t["same"] else "bad")
    shared = f"{st['shared']} / {st['etimad_clauses']}" if st else "—"
    out.append("<div class='cards'>"
               f"<div class='card {type_tone}'><b>{'مطابق' if t['same'] else ('غير مطابق' if t['same'] is False else 'لا مرجع')}</b><span>نوع الكراسة</span></div>"
               f"<div class='card {'ok' if st and st['shared'] == st['etimad_clauses'] else 'mid' if st else 'na'}'><b>{shared}</b><span>بنود كراسة اعتماد الموجودة في كراستنا</span></div>"
               f"<div class='card {'ok' if total and ok == total else 'mid' if total and ok / total >= 0.7 else 'bad'}'><b>{ok} / {total}</b><span>بيانات المنافسة المطابقة لاعتماد</span></div>"
               f"<div class='card {'ok' if boq['etimad_lines'] and boq['found'] == boq['etimad_lines'] and boq['qty_ok'] == boq['etimad_lines'] else 'mid'}'><b>{boq['found']} / {boq['etimad_lines']}</b><span>بنود جدول الكميات (الكميات المطابقة: {boq['qty_ok']})</span></div>"
               f"<div class='card'><b>{c['fill']['seconds']} ث</b><span>زمن التعبئة — {c['fill']['keys']} حقلًا</span></div>"
               "</div>")
    if b:
        bok, btotal = score(b)
        out.append(f"<p class='small'>قبل إصلاحات هذه الدورة كانت البيانات المطابقة {bok} من {btotal}، ونوع الكراسة «{E(b['type']['ours'])}».</p>")

    if review:
        out.append("<h2>رأي الخبير</h2>")
        out.append(f"<div class='verdict'>{E(review['verdict'])}</div>")
        for key, label in (("good", "ما خرج صحيحًا"), ("gaps", "ما يحتاج مراجعة قبل الطرح"), ("advice", "التوصية")):
            if review.get(key):
                out.append(f"<h3>{label}</h3><ul>" + "".join(f"<li>{E(x)}</li>" for x in review[key]) + "</ul>")

    # ---- type and structure
    out.append("<h2>١. نوع الكراسة وهيكلها</h2>")
    out.append("<table><tr><th style='width:26%'>البند</th><th>في اعتماد</th><th>في تنفيذ</th><th style='width:13%'>الحكم</th></tr>"
               f"<tr><td>نموذج الكراسة</td><td>{E(t['etimad'])}" + (f"<br><span class='small'>يقابله في تنفيذ: {E(t['expected'])}</span>" if t["expected"] and t["expected"] != t["etimad"] else "") +
               f"</td><td>{E(t['ours'])}</td><td>{pill('مطابق' if t['same'] else 'مختلف' if t['same'] is False else 'لا مرجع', type_tone)}</td></tr>"
               f"<tr><td>نشاط المنافسة</td><td>{E(t['activity_etimad'])}</td><td>{E(t['activity_ours'])}</td><td>{pill('مطابق', 'ok') if t['activity_etimad'].strip() == t['activity_ours'].strip() else pill('مختلف', 'mid')}</td></tr>")
    if st:
        out.append(f"<tr><td>عدد الأقسام</td><td>{st['etimad_parts']}</td><td>{st['our_parts']}</td><td>{pill('مطابق', 'ok') if st['etimad_parts'] == st['our_parts'] else pill('فرق', 'mid')}</td></tr>"
                   f"<tr><td>عدد البنود المرقّمة</td><td>{st['etimad_clauses']}</td><td>{st['our_clauses']}</td><td>{pill(str(st['shared']) + ' مشترك', 'ok' if st['shared'] == st['etimad_clauses'] else 'mid')}</td></tr>")
    out.append("</table>")
    if st:
        if st["only_etimad"]:
            out.append("<h3>بنود في كراسة اعتماد وليست في كراستنا بالاسم نفسه</h3><ul>" + "".join(f"<li>{E(x)}</li>" for x in st["only_etimad"]) + "</ul>")
        if st["only_ours"]:
            out.append("<h3>بنود في كراستنا وليست في كراسة اعتماد</h3><ul>" + "".join(f"<li>{E(x)}</li>" for x in st["only_ours"]) + "</ul>")
        extra_parts = [p for p in st["our_part_names"] if not any(p.split(":")[-1].strip() in e for e in st["etimad_part_names"])]
        if extra_parts:
            out.append("<p class='small'>أقسام في نموذج وزارة المالية الحالي الذي تطبعه تنفيذ وليست في نسخة اعتماد لهذه المنافسة: " + "، ".join(E(p) for p in extra_parts) + ".</p>")
    else:
        out.append("<p>هذه المنافسة (شراء مباشر) لا كراسة لها على اعتماد: مرفقاتها نطاق العمل وجدول الكميات فقط، فالمقارنة هنا ببياناتها وجدول كمياتها.</p>")

    # ---- facts
    out.append("<h2>٢. بيانات المنافسة</h2><table><tr><th style='width:24%'>البيان</th><th>اعتماد</th><th>تنفيذ</th><th style='width:13%'>المصدر عندنا</th><th style='width:12%'>الحكم</th></tr>")
    for f in c["facts"]:
        note = f"<br><span class='small'>{E(f['note'])}</span>" if f.get("note") else ""
        out.append(f"<tr><td>{E(f['label'])}{note}</td><td>{E(f['etimad']) or '—'}</td><td>{E(f['ours']) or '—'}</td><td class='small'>{E(f['source'])}</td><td>{pill(f['verdict'], tone_of(f['verdict']))}</td></tr>")
    out.append("</table>")
    sv = c["stored"]
    out.append(f"<p class='small'>وزن التقييم: فني {sv.get('technicalWeight')}٪ ومالي {sv.get('financialWeight')}٪، نسبة الاجتياز الفني {sv.get('technicalPassScore')}٪، سقف غرامات التأخير {sv.get('latePenaltiesTotalPct')}٪ "
               f"(لا مقابل لها في صفحة تفاصيل اعتماد؛ تُراجع على الكراسة).</p>")

    # ---- BoQ
    out.append(f"<h2>٣. جدول الكميات</h2><p>المرجع: {E(boq['source'] or '—')}. بنود اعتماد {boq['etimad_lines']}، وبنود تنفيذ {boq['our_lines']} في {boq['our_tables']} جدول. "
               f"في كراسة الوورد {boq['printed_tables_with_quantity']} جدول بعمود كمية (جداول حقيقية لا نص).</p>")
    if boq["rows"]:
        out.append("<table><tr><th style='width:4%'>م</th><th>البند في اعتماد</th><th style='width:9%'>الوحدة</th><th style='width:9%'>الكمية</th><th style='width:9%'>وحدة تنفيذ</th><th style='width:9%'>كمية تنفيذ</th><th style='width:11%'>الحكم</th></tr>")
        for i, r in enumerate(boq["rows"], 1):
            good = r["found"] and r["qty_ok"] and r["unit_ok"]
            verdict = "مطابق" if good else ("غير موجود" if not r["found"] else "فرق كمية" if not r["qty_ok"] else "فرق وحدة")
            out.append(f"<tr><td>{i}</td><td>{E(r['name'][:110])}</td><td>{E(r['e_unit'])}</td><td>{qty(r['e_qty'])}</td><td>{E(r['o_unit'])}</td><td>{qty(r['o_qty'])}</td><td>{pill(verdict, 'ok' if good else 'bad')}</td></tr>")
        out.append("</table>")
    if boq.get("extra_ours"):
        out.append("<p class='small'>بنود عندنا لا مقابل لها في اعتماد: " + "، ".join(E(x[:60]) for x in boq["extra_ours"]) + "</p>")

    # ---- sections
    if c["sections"]:
        out.append("<h2>٤. نصوص الكراسة قسمًا قسمًا</h2><p class='small'>لكل قسم: نصّه في كراسة اعتماد ونصّه في كراسة تنفيذ، ونسبة كلمات اعتماد الدالّة الموجودة عندنا. "
                   "الأقسام النظامية نصُّها من نموذج وزارة المالية في الجهتين.</p>")
        for s in c["sections"]:
            if not s["etimad"] and not s["ours"]:
                continue
            r = s["recall"]
            tag = pill("غير موجود عندنا", "bad") if s["etimad"] and not s["ours"] else pill("عندنا فقط", "na") if not s["etimad"] else pill(f"{round(r * 100)}٪", "ok" if r >= 0.6 else "mid" if r >= 0.3 else "bad")
            out.append(f"<div class='sec'><h3>{E(s['label'])} {tag}</h3><div class='two'>"
                       f"<div class='box'><h4>اعتماد ({s['etimad_chars']} حرفًا)</h4>{E(s['etimad'][:650]) or '—'}{'…' if s['etimad_chars'] > 650 else ''}</div>"
                       f"<div class='box'><h4>تنفيذ ({s['our_chars']} حرفًا)</h4>{E(s['ours'][:650]) or '—'}{'…' if s['our_chars'] > 650 else ''}</div></div></div>")

    # ---- blanks
    out.append("<h2>٥. خانات بقيت فارغة في كراستنا</h2>")
    if c["blanks"]:
        groups = {}
        for x in c["blanks"]:
            groups.setdefault(x["where"], []).append(x["text"])
        out.append("<table><tr><th style='width:30%'>البند</th><th>الخانة</th></tr>" +
                   "".join(f"<tr><td>{E(w)}</td><td>{'<br>'.join(E(v[:120]) for v in vs[:6])}</td></tr>" for w, vs in groups.items()) + "</table>")
        out.append("<p class='small'>المواعيد ورقم الكراسة وتاريخ الطرح لا تخمّنها التعبئة الذكية: تُحسب من «اقترح المواعيد» وتُختم عند الطرح. وعنوان التسليم من ملف الجهة، وبريد الاستفسارات البديل حقل يكتبه صاحب المشروع. جُرّبت تعبئة هذه الخانات كلها على مشروعين فطُبعت جميعها. هذا الجدول لا يشمل الملاحق: نماذج يعبئها المتنافس، وملحقا الرسومات والقائمة الإلزامية اللذان يُرفقان من صفحة الكراسة.</p>")
    else:
        out.append("<p>لا خانات فارغة خارج نماذج الملاحق التي يعبئها المتنافس.</p>")
    (run / ref / "report.html").write_text(page(c["title"], "".join(out)), encoding="utf-8")


def summary(run: Path, before: Path | None):
    refs = sorted(p.parent.name for p in run.glob("*/compare.json"))
    notes_path = run / "summary.json"
    notes = json.loads(notes_path.read_text()) if notes_path.exists() else {}
    out = ["<h1>تجربة التعبئة الذكية على خمس منافسات حقيقية</h1>",
           "<p class='meta'>لكل منافسة: ملفاتها الثلاثة (نطاق العمل، المواصفات والشروط، جدول الكميات) رُفعت في «التعبئة الذكية» على بيئة التجربة بلا استعانة بمشاريع مشابهة، "
           "ثم طُبعت الكراسة وقورنت بأصل المنافسة على اعتماد: نوع الكراسة، هيكلها، بياناتها، جدول كمياتها، ونصوصها.</p>"]
    if notes.get("verdict"):
        out.append(f"<h2>الخلاصة</h2><div class='verdict'>{E(notes['verdict'])}</div>")
    out.append("<h2>النتيجة لكل منافسة</h2><table><tr><th>المنافسة</th><th>نوع الكراسة<br>(اعتماد ← تنفيذ)</th><th>بنود الكراسة المشتركة</th><th>البيانات المطابقة<br>قبل ← بعد</th><th>جدول الكميات<br>بنود / كميات</th><th>الزمن</th></tr>")
    for ref in refs:
        c = json.loads((run / ref / "compare.json").read_text())
        b = json.loads((before / ref / "compare.json").read_text()) if before and (before / ref / "compare.json").exists() else None
        ok, total = score(c)
        prev = f"{score(b)[0]} ← " if b else ""
        t, st, boq = c["type"], c["structure"], c["boq"]
        tone = "na" if t["same"] is None else "ok" if t["same"] else "bad"
        out.append(f"<tr><td>{E(c['title'][:90])}<br><span class='small'>{ref}</span></td>"
                   f"<td>{E(t['etimad'][:40])} ← {E(t['ours'])}<br>{pill('مطابق' if t['same'] else 'مختلف' if t['same'] is False else 'لا كراسة على اعتماد', tone)}</td>"
                   f"<td>{(str(st['shared']) + ' / ' + str(st['etimad_clauses'])) if st else '—'}</td>"
                   f"<td>{prev}<b>{ok}</b> / {total}</td><td>{boq['found']} / {boq['etimad_lines']}<br><span class='small'>كميات: {boq['qty_ok']}</span></td><td>{c['fill']['seconds']} ث</td></tr>")
    out.append("</table>")
    for key, label in (("fixed", "ثغرات كُشفت في هذه الدورة وأُصلحت في النظام"), ("open", "ما بقي مفتوحًا"), ("method", "كيف أُجريت التجربة")):
        if notes.get(key):
            out.append(f"<h2>{label}</h2><ul>" + "".join(f"<li>{E(x)}</li>" for x in notes[key]) + "</ul>")
    (run / "summary.html").write_text(page("ملخص المقارنة", "".join(out)), encoding="utf-8")


if __name__ == "__main__":
    run = Path(sys.argv[1])
    if sys.argv[2] == "--summary":
        summary(run, Path(sys.argv[3]) if len(sys.argv) > 3 else None)
    else:
        one(run, sys.argv[2], Path(sys.argv[3]) if len(sys.argv) > 3 else None)
