"""One test cycle against Etimad's original: booklet type, structure, stated facts, BoQ, section text, blanks.

usage (inside booklet-lab's env):  uv run python compare.py <cycle-run-dir> <ref>   → <run>/<ref>/compare.json
No model is used: everything here is read off Etimad's files and Tanfeeth's saved data and printed booklet.
"""
import json
import re
import sys
from pathlib import Path

LAB = Path.home() / "tanfeth/booklet-lab"
sys.path.insert(0, str(LAB))
sys.path.insert(0, str(LAB / "quality"))
sys.path.insert(0, str(Path(__file__).parent))

from booklet_lab import etimad as et  # noqa: E402
import sections as sec  # noqa: E402
import docxtext  # noqa: E402

ETIMAD = Path.home() / "Downloads/etimad_bulk_5_tenders"
# Etimad's cover name → the name Tanfeeth's booklet of the same Ministry model prints.
SAME_MODEL = {"نموذج عام": "خدمات عام", "الصيانة والتشغيل": "التشغيل والصيانة"}
# Our heading where the Ministry model words a clause differently from the model Etimad printed.
ALT_TITLES = {"program": ("برنامج العمل",), "place": ("موقع العمل", "مكان تنفيذ"), "team": ("العماله", "فريق العمل"),
              "method": ("كيفيه تنفيذ",), "site_visit": ("حصول المتنافسين",)}
BLANK = re.compile(r"…{3,}|\.{6,}|_{5,}")


def n(text) -> str:
    return et.norm(str(text or ""))


def num(v):
    try:
        return float(str(v).replace(",", "").replace("%", "").strip())
    except ValueError:
        return None


def our_sections(blocks):
    """heading(norm) → text under it, and the list of (style, heading) in order."""
    out, order, cur = {}, [], None
    for kind, style, value in blocks:
        if kind == "P" and style in ("Heading1", "Heading3"):
            cur = n(value)
            out.setdefault(cur, [])
            order.append((style, value))
        elif cur is not None:
            out[cur].append(value if kind == "P" else " ".join(" ".join(r) for r in value))
    return {k: " ".join(v).strip() for k, v in out.items()}, order


def section_text(ours: dict, s) -> str:
    wants = tuple(s.titles) + ALT_TITLES.get(s.key, ())
    if s.part:
        wants = (s.part,)
    got = []
    for want in wants:
        for title, text in ours.items():
            if title == want or (title.startswith(want) and (" " in want or s.part)) or (s.part and want in title):
                if text and text not in got:
                    got.append(text)
                break
    return " ".join(got)


def recall(etimad_text: str, our_text: str):
    """Share of the content words of Etimad's section that our section also carries."""
    a, b = sec.tokens(etimad_text), sec.tokens(our_text)
    return round(len(a & b) / len(a), 2) if a else None


def main(run: Path, ref: str):
    cyc = run / ref
    tender = et.read_tender(ETIMAD / ref)
    det = tender.details or {}
    basic, cls, dates = det.get("_basic", {}), det.get("_class", {}), det.get("_dates", {})
    bk = tender.booklet
    stored = json.loads((cyc / "tender-data.json").read_text())["data"]
    fill = json.loads((cyc / "smartfill.json").read_text())
    runlog = json.loads((cyc / "run.json").read_text())
    blocks = docxtext.read(str(cyc / "booklet.docx"))
    paras = [v for k, _, v in blocks if k == "P"]
    ours, order = our_sections(blocks)
    grounded = set(fill.get("groundedKeys") or [])
    payload = fill.get("payload") or {}

    # ---------------------------------------------------------------- booklet type
    our_model = paras[1].strip("() ") if len(paras) > 1 else ""
    etimad_model = bk.model if bk else ""
    expected = SAME_MODEL.get(etimad_model, etimad_model)
    btype = {"etimad": etimad_model or "لا توجد كراسة على اعتماد (مرفقات فقط)", "expected": expected, "ours": our_model,
             "same": None if not etimad_model else n(expected) == n(our_model),
             "activity_etimad": cls.get("نشاط المنافسة", ""), "activity_ours": "، ".join(stored.get("activities") or [])}

    # ---------------------------------------------------------------- structure
    structure = None
    if bk:
        e_titles = [t for t, _ in (bk.clauses[k] for k in sorted(bk.clauses))]
        o_titles = [v for st, v in order if st == "Heading3" and not v.startswith("ملحق")]
        on, en = {n(t) for t in o_titles}, {n(t) for t in e_titles}
        structure = {"etimad_parts": len(bk.parts), "our_parts": sum(1 for st, _ in order if st == "Heading1"),
                     "etimad_clauses": len(e_titles), "our_clauses": len(o_titles),
                     "shared": sum(1 for t in e_titles if n(t) in on),
                     "only_etimad": [t for t in e_titles if n(t) not in on],
                     "only_ours": [t for t in o_titles if n(t) not in en],
                     "etimad_part_names": list(bk.parts), "our_part_names": [v for st, v in order if st == "Heading1"]}

    # ---------------------------------------------------------------- facts
    facts = []

    def row(label, etimad_value, our_value, same, key=None, note=""):
        e, o = str(etimad_value or "").strip(), str(our_value if our_value is not None else "").strip()
        if not e or e in ("None", "لا يوجد"):
            verdict = "لا مرجع في اعتماد"
        elif same:
            verdict = "مطابق"
        else:
            verdict = "مختلف"
        source = ""
        if key:
            keys = key if isinstance(key, (list, tuple)) else [key]
            source = "من الملفات" if any(k in grounded for k in keys) else ("مسودة الذكاء" if any(k in payload for k in keys) else "افتراض المعالج")
        facts.append({"label": label, "etimad": e if e != "None" else "", "ours": o, "verdict": verdict, "source": source, "note": note})

    place_e = cls.get("مكان التنفيذ", "")
    place_o = " ".join([stored.get("executionLocation", "")] + list(stored.get("regions") or []) + list(stored.get("cities") or []))
    row("مكان التنفيذ", place_e, place_o, bool(place_e) and all(w in n(place_o).split() for w in n(place_e).split()[-2:]), ["regions", "cities"])
    dur_e = basic.get("مدة العقد", "")
    dur_o = f"{stored.get('contractDuration', '')} {stored.get('contractDurationType', '')}".strip()
    row("مدة العقد", dur_e, dur_o, n(dur_e) == n(dur_o), "contractDuration")
    sub_e, sub_o = basic.get("طريقة تقديم العروض", ""), stored.get("submissionMethod", "")
    row("طريقة تقديم العروض", sub_e, sub_o, ("واحد" in sub_e) == ("واحد" in sub_o), "submissionMethod")
    ig_e, ig_o = basic.get("مطلوب ضمان الإبتدائي", ""), stored.get("initialGuarantee", "")
    row("الضمان الابتدائي", ig_e, ig_o + (f" ({stored.get('initialGuaranteePct')}%)" if "لا يوجد" not in ig_o else ""),
        ("لا يوجد" in ig_e) == ("لا يوجد" in ig_o), ["initialGuarantee", "initialGuaranteePct"])
    fg_e = basic.get("الضمان النهائي", "")
    fg_none = fg_e in ("", "None")
    fg_o = stored.get("finalGuarantee", "")
    row("الضمان النهائي", "لا يوجد ضمان" if fg_none else f"{num(fg_e):g}%",
        fg_o + (f" ({stored.get('finalGuaranteePct')}%)" if "لا يوجد" not in fg_o else ""),
        ("لا يوجد" in fg_o) if fg_none else ("لا يوجد" not in fg_o and num(stored.get("finalGuaranteePct")) == num(fg_e)),
        ["finalGuarantee", "finalGuaranteePct"])
    # what the printed booklet itself says about the guarantees: the saved choice is not enough
    body = "\n".join(paras)
    def printed_pct(pattern):
        m = re.search(pattern + r"\s*\(?\s*(\d+(?:\.\d+)?)\s*%", body)
        return float(m.group(1)) if m else None
    for label, pattern, etimad_none in (("الضمان الابتدائي", r"الضمان الابتدائي بنسبة", "لا يوجد" in ig_e), ("الضمان النهائي", r"ضمان نهائي بنسبة", fg_none)):
        got = printed_pct(pattern)
        entry = next(f for f in facts if f["label"] == label)
        entry["printed"] = None if got is None else f"{got:g}%"
        entry["ours"] += f" — المطبوع في الكراسة: {got:g}%" if got is not None else ""
        if got is not None and entry["verdict"] == "مطابق" and etimad_none != (got == 0):
            entry["verdict"] = "مختلف"
            entry["note"] = "الاختيار المحفوظ صحيح والمطبوع في الكراسة يخالفه"
    row("فترة التوقف (أيام)", dates.get("فترة التوقف", ""), stored.get("standstillDays", ""),
        num(dates.get("فترة التوقف")) == num(stored.get("standstillDays")), "standstillDays")
    row("أقصى مدة للإجابة على الاستفسارات (أيام)", dates.get("اقصى مدة للاجابة على الاستفسارات", ""), stored.get("maxInquiryAnswerDays", ""),
        num(dates.get("اقصى مدة للاجابة على الاستفسارات")) == num(stored.get("maxInquiryAnswerDays")), "maxInquiryAnswerDays")
    cost_e = basic.get("قيمة وثائق المنافسة", "")
    cost_b = ""
    if bk:
        c = bk.by_title("تكاليف وثائق")
        m = c and re.search(r"(\d[\d,]*)", et.clean(c[2]).translate(et.AR_DIGITS) if hasattr(et, "AR_DIGITS") else c[2])
        cost_b = m.group(1) if m else ""
    row("قيمة وثائق المنافسة (ريال)", cost_e, stored.get("documentsCost", ""),
        num(cost_e) == num(stored.get("documentsCost")) or (cost_b != "" and num(cost_b) == num(stored.get("documentsCost"))), "documentsCost",
        note=(f"كراسة اعتماد تذكر {cost_b} وصفحة التفاصيل {num(cost_e):g}" if cost_b and num(cost_b) != num(cost_e) else ""))
    ins_e = basic.get("هل التأمين من متطلبات المنافسة", "")
    row("التأمين من متطلبات المنافسة", ins_e, "نعم" if stored.get("projectInsurance") else "لا", (ins_e == "نعم") == bool(stored.get("projectInsurance")), "projectInsurance")
    row("مجال التصنيف", cls.get("مجال التصنيف", ""), stored.get("divisionClassification", ""), n(cls.get("مجال التصنيف")) == n(stored.get("divisionClassification")), "divisionClassification")
    cm_e, cm_o = cls.get("أعمال الصيانة والتشغيل", ""), stored.get("classificationMaintenance", "")
    cc_e, cc_o = cls.get("أعمال الإنشاء", ""), stored.get("classificationConstruction", "")
    if cm_e or cm_o:
        row("أعمال الصيانة والتشغيل", cm_e or "لا يوجد", cm_o or "—", bool(cm_e) and n(cm_o) in n(cm_e) and bool(cm_o), "classificationMaintenance")
        if not cm_e:
            facts[-1].update(etimad="لا يوجد", verdict="مطابق" if not cm_o else "مختلف")
    if cc_e or cc_o:
        row("أعمال الإنشاء", cc_e or "لا يوجد", cc_o or "—", bool(cc_e) and n(cc_o) in n(cc_e) and bool(cc_o), "classificationConstruction")
        if not cc_e:
            facts[-1].update(etimad="لا يوجد", verdict="مطابق" if not cc_o else "مختلف")
    act_e = cls.get("نشاط المنافسة", "")
    row("نشاط المنافسة", act_e, btype["activity_ours"], n(act_e) == n(btype["activity_ours"]), "activities")
    row("نوع المنافسة", basic.get("نوع المنافسة", ""), stored.get("competitionType", ""), n(basic.get("نوع المنافسة")) == n(stored.get("competitionType")),
        note="يختاره صاحب المشروع في الخطوة الأولى؛ ليس من عمل التعبئة الذكية")
    row("اسم المنافسة", basic.get("اسم المنافسة", ""), re.sub(r"^\[تجربة\]\s*", "", stored.get("title", "")),
        n(basic.get("اسم المنافسة")) == n(re.sub(r"^\[تجربة\]\s*", "", stored.get("title", ""))), note="اسم المشروع كما أُنشئ")

    # ---------------------------------------------------------------- BoQ
    def our_lines():
        out = []
        for t in stored.get("boqTables") or []:
            for r in t.get("rows") or []:
                out.append({"table": t.get("name") or t.get("type") or "", "name": str(r.get("item") or r.get("jobTitle") or r.get("description") or ""),
                            "all": n(" ".join(str(v) for v in r.values() if isinstance(v, str))),
                            "unit": str(r.get("unit") or r.get("custom_4_الوحده") or ""), "qty": num(r.get("quantity") if r.get("quantity") not in (None, "") else r.get("count"))})
        return out

    ol = our_lines()
    el = []
    boq_source = ""
    if bk and bk.boq:
        el, boq_source = [{"name": x.name or x.description, "unit": x.unit, "qty": x.quantity} for x in bk.boq], "جدول الكميات في كراسة اعتماد"
    else:
        pdfs = [p for p in tender.attachments if "جدول الكميات" in p.name and p.suffix == ".pdf"]
        if pdfs:
            try:
                el = [{"name": x.name or x.description, "unit": x.unit, "qty": x.quantity} for x in et.read_boq_pdf(pdfs[0])]
                boq_source = "ملف جدول الكميات PDF على اعتماد"
            except Exception as err:  # noqa: BLE001
                boq_source = f"تعذّرت قراءة ملف اعتماد: {err}"
    rows, used = [], set()
    for e in el:
        hit = next((i for i, o in enumerate(ol) if i not in used and (n(o["name"]) == n(e["name"]) or (n(e["name"]) and (n(e["name"]) in n(o["name"]) or n(o["name"]) in n(e["name"]) or n(e["name"]) in o["all"])))), None)
        if hit is None:  # same position as a fallback only when the names share most words
            cand = [(len(sec.tokens(e["name"]) & sec.tokens(o["name"])) / max(1, len(sec.tokens(e["name"]))), i) for i, o in enumerate(ol) if i not in used]
            best = max(cand, default=(0, None))
            hit = best[1] if best[0] >= 0.6 else None
        o = ol[hit] if hit is not None else None
        if hit is not None:
            used.add(hit)
        rows.append({"name": e["name"], "e_unit": e["unit"], "e_qty": e["qty"], "o_name": o["name"] if o else "", "o_unit": o["unit"] if o else "",
                     "o_qty": o["qty"] if o else None, "found": o is not None,
                     "qty_ok": bool(o) and e["qty"] is not None and o["qty"] is not None and abs(e["qty"] - o["qty"]) < 1e-6,
                     "unit_ok": bool(o) and (n(e["unit"]) == n(o["unit"]) or not e["unit"])})
    docx_tables = [v for k, _, v in blocks if k == "T"]
    boq_heading_tables = sum(1 for t in docx_tables if t and any(("الكمية" in c or "العدد" in c) for c in t[0]))
    boq = {"source": boq_source, "etimad_lines": len(el), "our_lines": len(ol), "our_tables": len(stored.get("boqTables") or []),
           "found": sum(r["found"] for r in rows), "qty_ok": sum(r["qty_ok"] for r in rows), "unit_ok": sum(r["unit_ok"] for r in rows),
           "extra_ours": [o["name"] for i, o in enumerate(ol) if i not in used][:20] if el else [],
           "printed_tables_with_quantity": boq_heading_tables, "rows": rows}

    # ---------------------------------------------------------------- sections the entity writes
    secs = []
    if bk:
        for s in sec.SECTIONS:
            e_text = sec.etimad_text(bk, s)
            o_text = section_text(ours, s)
            if not e_text and not o_text:
                continue
            secs.append({"key": s.key, "label": s.label, "entity": s.entity, "etimad": e_text[:1500], "ours": o_text[:1500],
                         "etimad_chars": len(e_text), "our_chars": len(o_text), "recall": recall(e_text, o_text) if e_text and o_text else None,
                         "blank_ours": bool(BLANK.search(o_text)) or not o_text})

    # ---------------------------------------------------------------- blanks left in our printed booklet
    blanks, heading, in_annex = [], "الغلاف", False
    for kind, style, value in blocks:
        if kind == "P" and style in ("Heading1", "Heading3"):
            heading = value
            in_annex = in_annex or value.startswith("ملحق") or "الملحقات" in value
            continue
        if in_annex:
            continue    # the annex forms are for the bidder to fill
        texts = [value] if kind == "P" else [" | ".join(r) for r in value]
        for t in texts:
            if BLANK.search(t):
                blanks.append({"where": heading, "text": t[:160]})

    out = {"ref": ref, "title": runlog["title"], "competitionId": runlog["competitionId"],
           "entity_etimad": basic.get("الجهة الحكوميه", ""), "type_etimad": basic.get("نوع المنافسة", ""),
           "fill": {"seconds": runlog.get("seconds"), "generatedBy": runlog.get("generatedBy"), "keys": runlog.get("keys"),
                    "grounded": runlog.get("grounded"), "template": fill.get("templateKeys") or [], "model": (fill.get("meta") or {}).get("model"),
                    "facts": [k for k in payload if k in ("executionLocation", "regions", "cities", "contractDuration", "contractDurationType", "documentsCost",
                                                          "submissionMethod", "initialGuarantee", "initialGuaranteePct", "finalGuarantee", "finalGuaranteePct",
                                                          "standstillDays", "maxInquiryAnswerDays", "technicalWeight", "financialWeight", "technicalPassScore",
                                                          "latePenaltiesTotalPct", "includesTraining", "projectInsurance")]},
           "stored": {k: stored.get(k) for k in ("technicalWeight", "financialWeight", "technicalPassScore", "latePenaltiesTotalPct", "includesTraining",
                                                 "agentName", "deliveryAddress", "agencyTenderNumber")},
           "type": btype, "structure": structure, "facts": facts, "boq": boq, "sections": secs, "blanks": blanks,
           "pages": None, "criteria": [(c.get("title"), c.get("weight")) for c in (stored.get("evaluationCriteria") or [])]}
    (cyc / "compare.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    s = out
    print(ref, "| type", s["type"]["etimad"], "→", s["type"]["ours"], s["type"]["same"],
          "| facts", sum(f["verdict"] == "مطابق" for f in facts), "/", sum(f["verdict"] != "لا مرجع في اعتماد" for f in facts),
          "| boq", boq["found"], "/", boq["etimad_lines"], "qty", boq["qty_ok"], "| blanks", len(blanks))


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2])
