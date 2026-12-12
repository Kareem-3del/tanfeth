"""A review page: Etimad's downloadable booklet and our generated booklet, side by side, section by section.

    uv run python quality/review_page.py -o review.html

One block per tender: what each page holds for every section of the booklet, which of Etimad's facts reached ours,
and a verdict. Reads the same sources as the quality tests (ETIMAD_SAMPLES, LAB_RUNS); no model is used.
"""
from __future__ import annotations

import argparse
import html
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import etimad_truth as et  # noqa: E402
import sections as S  # noqa: E402
from conftest import CASES  # noqa: E402

e = html.escape
VERDICT = {   # status → (Arabic label, tone)
    "kept": ("منقول", "good"), "partial": ("منقول جزئيًا", "warn"), "lost": ("ضاع أغلبه", "bad"),
    "dropped": ("حقلنا فارغ", "bad"), "contradicts": ("رقم لا يذكره اعتماد", "bad"),
    "no-home": ("لا مكان له في كراستنا", "bad"), "ours-only": ("عندنا فقط", "warn"),
    "standard": ("نص نظامي ثابت", "mute"), "absent": ("ليس في الاثنين", "mute"),
}
KIND = {"duration": "مدة", "percent": "نسبة", "money": "مبلغ", "row": "بند", "sentence": "جملة", "city": "مدينة"}
ORDER = ["bad", "warn", "good", "mute"]

CSS = """
/* Layout: one column of tender blocks; each block = header, verdict strip, page checks, then a two-sided section table. */
:root{
  --bg:#f6f7f5; --panel:#ffffff; --ink:#15211e; --muted:#5b6a65; --line:#dfe4e0; --accent:#02594d;
  --good:#1f7a4d; --good-bg:#e5f3ea; --warn:#9a5b00; --warn-bg:#fbf0dc; --bad:#b3261e; --bad-bg:#fbe7e5; --mute-bg:#eef1ef;
  --f-body:"IBM Plex Sans Arabic","Geeza Pro","Segoe UI",Tahoma,sans-serif; --f-data:"IBM Plex Mono",ui-monospace,monospace;
}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){
  --bg:#0f1715; --panel:#16211e; --ink:#e4ece9; --muted:#97a8a2; --line:#2a3833; --accent:#5cc2ad;
  --good:#6fd39b; --good-bg:#183326; --warn:#f0b65a; --warn-bg:#352812; --bad:#ff8a80; --bad-bg:#3a1c1a; --mute-bg:#1d2a26; color-scheme:dark}}
:root[data-theme="dark"]{
  --bg:#0f1715; --panel:#16211e; --ink:#e4ece9; --muted:#97a8a2; --line:#2a3833; --accent:#5cc2ad;
  --good:#6fd39b; --good-bg:#183326; --warn:#f0b65a; --warn-bg:#352812; --bad:#ff8a80; --bad-bg:#3a1c1a; --mute-bg:#1d2a26; color-scheme:dark}
body{background:var(--bg);color:var(--ink);font:15px/1.75 var(--f-body);padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:28px 64px}
main{max-width:1240px;margin-inline:auto;display:grid;gap:28px}
h1{font-size:1.6rem;line-height:1.3;margin:0;text-wrap:balance}
h2{font-size:1.2rem;line-height:1.4;margin:0;text-wrap:balance}
.lede{color:var(--muted);max-width:75ch;margin:6px 0 0}
nav{display:flex;flex-wrap:wrap;gap:8px}
nav a{color:var(--accent);text-decoration:none;border:1px solid var(--line);background:var(--panel);padding:4px 12px;border-radius:999px;font-size:.88rem}
nav a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.legend{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:.85rem;color:var(--muted)}
section.tender{background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:20px;display:grid;gap:16px;min-width:0}
.meta{color:var(--muted);font-size:.88rem;display:flex;flex-wrap:wrap;gap:4px 18px}
.meta b{color:var(--ink);font-weight:600}
.num{font-family:var(--f-data);font-variant-numeric:tabular-nums}
.strip{display:flex;flex-wrap:wrap;gap:8px}
.pill{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:2px 10px;font-size:.82rem;white-space:nowrap}
.good{background:var(--good-bg);color:var(--good)} .warn{background:var(--warn-bg);color:var(--warn)}
.bad{background:var(--bad-bg);color:var(--bad)} .mute{background:var(--mute-bg);color:var(--muted)}
.checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;margin:0;padding:0;list-style:none}
.checks li{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:4px;padding:8px 10px;font-size:.88rem;min-width:0}
.dot{flex:none;width:9px;height:9px;border-radius:50%;margin-top:.55em}
.dot.good{background:var(--good)} .dot.bad{background:var(--bad)} .dot.warn{background:var(--warn)}
.wrap{overflow-x:auto}
table{border-collapse:collapse;width:100%;min-width:900px;font-size:.88rem}
th,td{border-top:1px solid var(--line);padding:10px 8px;text-align:start;vertical-align:top}
th{font-size:.78rem;color:var(--muted);font-weight:600;letter-spacing:.02em;border-top:0}
td.sec{width:150px;font-weight:600} td.sec small{display:block;font-weight:400;color:var(--muted);font-family:var(--f-data);font-size:.72rem}
td.txt{width:30%;min-width:0} td.v{width:130px}
.empty{color:var(--muted)}
details summary{cursor:pointer;color:var(--accent);font-size:.8rem;margin-top:4px}
details p{white-space:pre-wrap;max-height:340px;overflow:auto;border:1px solid var(--line);border-radius:4px;padding:8px;margin:6px 0 0;background:var(--bg)}
.facts{display:flex;flex-wrap:wrap;gap:4px}
.fact{font-size:.78rem;border-radius:3px;padding:1px 6px}
.fact.miss{background:var(--bad-bg);color:var(--bad)} .fact.hit{background:var(--good-bg);color:var(--good)}
.note{font-size:.8rem;color:var(--bad);margin-top:4px}
"""


def excerpt(text: str, n: int = 260) -> str:
    if not text:
        return '<span class="empty">—</span>'
    short = e(text[:n]) + ("…" if len(text) > n else "")
    more = f"<details><summary>النص كاملًا ({len(text):,} حرف)</summary><p>{e(text[:20000])}</p></details>" if len(text) > n else ""
    return short + more


def facts_cell(r: S.Row) -> str:
    if not r.facts:
        return '<span class="empty">—</span>'
    hit = sum(f.found for f in r.facts)
    chips = "".join(f'<span class="fact {"hit" if f.found else "miss"}" title="{KIND.get(f.kind, f.kind)}">{e(f.text[:60])}</span>'
                    for f in sorted(r.facts, key=lambda f: f.found)[:14])
    rest = f'<span class="fact miss">+{len(r.facts) - 14}</span>' if len(r.facts) > 14 else ""
    return f'<div class="num" style="margin-bottom:4px">{hit}/{len(r.facts)}</div><div class="facts">{chips}{rest}</div>'


def page_checks(c, rows: dict | None) -> list[tuple[str, str]]:
    """(tone, sentence) about each page as a whole."""
    from booklet_lab import render
    out = []
    page = render.generated_html(c.run_dir, (c.run or {}).get("title", "")) if c.run_dir else None
    if not c.tender.booklet:
        out.append(("bad", "اعتماد لم يُرجع صفحة الكراسة لهذه المنافسة، فلا شيء نقارن به قسمًا بقسم."))
    if not page:
        out.append(("bad", "لا توجد كراسة مولَّدة لهذه المنافسة (لم تُرسل للتعبئة الذكية)."))
        return out
    text = et.clean(page)
    entity = c.tender.report.entity if c.tender.report else ""
    if entity:
        out.append(("good", f"كراستنا تذكر الجهة «{entity}»") if et.norm(entity) in et.norm(text)
                   else ("bad", f"كراسة اعتماد صادرة من «{entity}»، وكراستنا لا تذكر الجهة."))
    md = len(re.findall(r"(?:^|\s)(#{1,6}\s\S+|\|\s*-{3,}|\*\*[^*]+\*\*)", text))
    out.append(("bad", f"{md} علامة ماركداون (## و |---|) تظهر للقارئ كنص في كراستنا.") if md else ("good", "لا ماركداون ظاهر في كراستنا."))
    out.append(("bad" if len(text) > 60_000 else "good",
                f"طول نص كراستنا {len(text):,} حرف" + (" — ملفات مرفقة لُصقت كاملة داخل الحقول." if len(text) > 60_000 else ".")))
    if c.tender.booklet:
        pointers = [S.BY_KEY[k].label for k in ("scope", "program", "place", "method", "quality", "safety", "special")
                    if (t := S.etimad_text(c.tender.booklet, S.BY_KEY[k])) and len(S.tokens(t)) < 15 and S.POINTER.search(et.norm(t))]
        if pointers:
            out.append(("warn", "في كراسة اعتماد أقسام لا تقول إلا «حسب المرفق»: " + "، ".join(pointers)
                        + ". من يراجع صفحة اعتماد وحدها لا يراها."))
    return out


def tender_block(c, template) -> str:
    rows = None
    if c.tender.booklet and c.run_dir and S.our_payload(c.run_dir):
        rows = S.compare(c.tender.booklet, S.our_payload(c.run_dir), c.corpus, template)
    entity = c.tender.report.entity if c.tender.report else ""
    head = (f'<header><h2>{e(c.name or c.ref)}</h2><div class="meta"><span>رقم المنافسة <b class="num">{e(c.ref)}</b></span>'
            f'<span>الجهة <b>{e(entity or "—")}</b></span>'
            f'<span>تشغيل المختبر <b class="num">{e(c.run_dir.name if c.run_dir else "لا يوجد")}</b></span></div></header>')
    checks = "".join(f'<li><span class="dot {t}"></span><span>{e(s)}</span></li>' for t, s in page_checks(c, rows))
    if not rows:
        return f'<section class="tender" id="t-{c.ref}">{head}<ul class="checks">{checks}</ul></section>'
    counts = Counter(r.status for r in rows)
    strip = "".join(f'<span class="pill {VERDICT[k][1]}">{VERDICT[k][0]} <b class="num">{n}</b></span>'
                    for k, n in sorted(counts.items(), key=lambda kv: ORDER.index(VERDICT[kv[0]][1])))
    body = ""
    for r in sorted(rows, key=lambda r: ORDER.index(VERDICT[r.status][1])):
        label, tone = VERDICT[r.status]
        note = f'<div class="note">يذكر: {e("، ".join(r.extra_numbers))}</div>' if r.extra_numbers else ""
        fields = "، ".join(r.section.fields) or "—"
        body += (f'<tr><td class="sec">{e(r.section.label)}<small>{e(fields)}</small></td>'
                 f'<td class="txt">{excerpt(r.etimad if r.etimad != "table" else "")}</td>'
                 f'<td class="txt">{excerpt(r.ours) if r.section.fields else "<span class=empty>لا حقل لهذا القسم</span>"}</td>'
                 f'<td>{facts_cell(r)}</td><td class="v"><span class="pill {tone}">{label}</span>{note}</td></tr>')
    table = ('<div class="wrap"><table><thead><tr><th>القسم وحقولنا</th><th>كراسة اعتماد (المنزّلة)</th>'
             '<th>كراستنا (المولَّدة)</th><th>حقائق اعتماد التي وصلت</th><th>الحكم</th></tr></thead>'
             f'<tbody>{body}</tbody></table></div>')
    return f'<section class="tender" id="t-{c.ref}">{head}<div class="strip">{strip}</div><ul class="checks">{checks}</ul>{table}</section>'


def build() -> str:
    template = S.template_sentences([((c.tender.report.entity if c.tender.report else c.ref), c.tender.booklet)
                                     for c in CASES if c.tender.booklet])
    nav = "".join(f'<a href="#t-{c.ref}" class="num">{c.ref}</a>' for c in CASES)
    legend = "".join(f'<span><span class="pill {t}">{lbl}</span></span>' for lbl, t in VERDICT.values())
    blocks = "".join(tender_block(c, template) for c in CASES)
    return (f'<title>مقارنة الكراستين</title><meta name="claude:viewport-fit-sides" content="cover">'
            '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
            '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&family=IBM+Plex+Mono:wght@400&display=swap">'
            f'<style>{CSS}</style><div dir="rtl" lang="ar"><main>'
            '<header><h1>كراسة اعتماد المنزّلة مقابل كراستنا المولَّدة</h1>'
            '<p class="lede">لكل منافسة: كل قسم من أقسام الكراسة، وما تقوله صفحة اعتماد فيه، وما تقوله كراستنا، وأي حقائق كتبتها الجهة '
            '(مدد، نسب، مبالغ، بنود، جمل) وصلت إلينا. النص النظامي الذي يتكرر حرفيًا في كراسات جهات مختلفة لا يُعد حقيقة. '
            f'قُرئ كل شيء مباشرة من ملفات اعتماد دون نموذج ذكاء اصطناعي. تاريخ التوليد <span class="num">{date.today()}</span>.</p></header>'
            f'<nav>{nav}</nav><div class="legend">{legend}</div>{blocks}</main></div>')


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("-o", "--out", default="booklet-review.html")
    args = ap.parse_args()
    Path(args.out).write_text(build(), encoding="utf-8")
    print(args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
