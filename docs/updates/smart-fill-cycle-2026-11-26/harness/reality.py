"""Does the booklet need a reviewer? Counts, per run and tender, what a reviewer would have had to catch.

usage: python3 reality.py <run-dir> [<run-dir> ...]      (writes reality.json next to the first run)

For every fact compared with Etimad:
  right   printed value equals Etimad's
  asked   value sits on a wizard default nobody stated: the system lists it as a question and blocks approval
          (asked_wrong = the default happens to differ from Etimad: the question is what saves it)
  silent  differs from Etimad and nothing flags it  -> this is what forces a human review
Plus: open tables/annexes, sentences smart fill wrote that the project files do not support, and
whether three runs of the same tender agree.
"""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent
DEFAULTS = json.loads((HERE / "defaults.json").read_text())["wizard"]
LABELS = json.loads((HERE / "labels.json").read_text())

FACT_KEYS = {
    "مكان التنفيذ": ["cities", "regions"], "مدة العقد": ["contractDuration", "contractDurationType"], "طريقة تقديم العروض": ["submissionMethod"],
    "الضمان الابتدائي": ["initialGuarantee", "initialGuaranteePct"], "الضمان النهائي": ["finalGuarantee", "finalGuaranteePct"],
    "فترة التوقف (أيام)": ["standstillDays"], "أقصى مدة للإجابة على الاستفسارات (أيام)": ["maxInquiryAnswerDays"],
    "قيمة وثائق المنافسة (ريال)": ["documentsCost"], "التأمين من متطلبات المنافسة": ["projectInsurance"], "نوع المنافسة": ["competitionType"],
    "وزن التقييم الفني": ["technicalWeight", "financialWeight", "technicalPassScore"], "وزن التقييم المالي": ["technicalWeight", "financialWeight", "technicalPassScore"],
    "نسبة الاجتياز الفني": ["technicalWeight", "financialWeight", "technicalPassScore"],
}
SKIP_FACTS = {"اسم المنافسة"}   # typed by the creator, not produced


def norm(text: str) -> str:
    text = re.sub(r"[ً-ْٰـ]", "", text)
    text = text.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩أإآٱىة", "0123456789اااايه"))
    return text.lower()


def words(text: str) -> list[str]:
    text = re.sub(r"([^\W\d_])(?=\d)", r"\1 ", norm(text))
    text = re.sub(r"(\d)(?=[^\W\d_])", r"\1 ", text)
    return [w for w in re.split(r"[^\w.]+", text) if len(w) > 2 or w.isdigit()]


def on_default(data: dict, keys: list[str]) -> bool:
    return all(json.dumps(data.get(k), ensure_ascii=False) == json.dumps(DEFAULTS.get(k), ensure_ascii=False) or
               (isinstance(DEFAULTS.get(k), (int, float)) and str(data.get(k)) == str(DEFAULTS.get(k))) for k in keys)


def one(run: Path, ref: str) -> dict | None:
    cyc = run / ref
    if not (cyc / "compare.json").exists():
        return None
    cmp_ = json.loads((cyc / "compare.json").read_text())
    fill = json.loads((cyc / "smartfill.json").read_text())
    data = json.loads((cyc / "tender-data.json").read_text())["data"]
    brief = json.loads((cyc / "brief-text.json").read_text())
    log = json.loads((cyc / "run.json").read_text())
    state = json.loads((cyc / "booklet-state.json").read_text()) if (cyc / "booklet-state.json").exists() else {}
    grounded = set(fill.get("groundedKeys") or [])
    template = set(fill.get("templateKeys") or [])
    live_assumed = {k for a in state.get("assumed") or [] for k in a["keys"]} if "assumed" in state else None

    def asked(keys):
        if live_assumed is not None:
            return any(k in live_assumed for k in keys)
        return not any(k in grounded for k in keys) and on_default(data, keys)   # what the rule would ask, before it is live

    facts = {"right": [], "asked_right": [], "asked_wrong": [], "silent": [], "noref": []}
    values = {}
    for f in cmp_["facts"]:
        label = f["label"]
        if label in SKIP_FACTS:
            continue
        values[label] = f["ours"]
        keys = FACT_KEYS.get(label)
        is_asked = bool(keys) and asked(keys)
        if f["verdict"] == "لا مرجع في اعتماد":
            facts["noref"].append(label)
        elif f["verdict"] == "مطابق":
            facts["asked_right" if is_asked else "right"].append(label)
        else:
            facts["asked_wrong" if is_asked else "silent"].append(f"{label}: اعتماد «{f['etimad']}» / تنفيذ «{f['ours']}»")

    # sentences applied to the project as text: are they in the files (same check the server applies), or asked about?
    import ground as G
    src = " \n ".join([log.get("title", ""), brief.get("scope", ""), brief.get("specs", ""), brief.get("boq", ""), json.dumps(data.get("boqTables") or [], ensure_ascii=False)])
    btoks, pos = G.index(src)
    bset, bnums = set(btoks), set(G.nums(src))
    sources = data.get("valueSources")
    total = unsupported = asked_sentences = 0
    examples = []
    for key, value in (fill.get("payload") or {}).items():
        if not isinstance(value, str) or len(value) < 60 or data.get(key) != value:
            continue   # not applied to the project (kept wizard text, optional draft dropped, ...)
        source = (sources or {}).get(key) if sources is not None else ("brief" if key in grounded else "template" if key in template else "draft")
        loose = key in ("purpose", "bookletDescription", "activityDescription")
        for sentence in G.split(value):
            r, c = G.check(sentence, bset, bnums)
            if r is None:
                continue
            share = r[0] if loose else G.local_share(c, btoks, pos, max(60, len(c) * 3))
            ok = share >= (0.85 if loose else 0.75)
            if sources is not None and source != "brief":
                asked_sentences += 1          # listed for confirmation: a person reads it
                continue
            total += 1
            if not ok:
                unsupported += 1
                examples.append({"field": LABELS.get(key, key), "share": round(share, 2), "text": sentence.strip()[:220]})
    recalls = [s["recall"] for s in cmp_.get("sections") or [] if s.get("entity") and s.get("recall") is not None and s.get("etimad_chars", 0) >= 200]
    thin = [f"{s['label']} ({s['recall']:.0%}، {s['our_chars']} من {s['etimad_chars']} حرفًا)" for s in cmp_.get("sections") or []
            if s.get("entity") and s.get("recall") is not None and s.get("etimad_chars", 0) >= 200 and s["recall"] < 0.6]

    gaps = state.get("gaps") or []
    st = cmp_.get("structure") or {}
    return {
        "ref": ref, "title": log.get("title"), "seconds": log.get("seconds"), "generatedBy": log.get("generatedBy"),
        "type_ok": cmp_["type"].get("same"), "clauses": [st.get("shared"), st.get("etimad_clauses")] if st else None,
        "boq": [cmp_["boq"].get("found"), cmp_["boq"].get("etimad_lines")] if isinstance(cmp_.get("boq"), dict) else None,
        "facts": facts, "values": values,
        "open_tables": [g["label"] for g in gaps if g["kind"] == "table"], "open_annexes": [g["label"] for g in gaps if g["kind"] == "attachment"],
        "open_values": [g["label"][:40] for g in gaps if g["kind"] in ("value", "text")],
        "unanswered_questions": [c["label"] for c in state.get("choices") or [] if c["key"] not in (state.get("slots") or {})],
        "assumed_live": None if live_assumed is None else [a["label"] for a in state["assumed"]],
        "sentences": total, "unsupported": unsupported, "asked_sentences": asked_sentences,
        "questions": None if live_assumed is None else {"decisions": sum(1 for a in state["assumed"] if not str(a["value"]).startswith(("نص جاهز", "مسودة"))), "texts": sum(1 for a in state["assumed"] if str(a["value"]).startswith(("نص جاهز", "مسودة")))}, "unsupported_examples": sorted(examples, key=lambda e: e["share"])[:6],
        "recall_avg": round(sum(recalls) / len(recalls), 3) if recalls else None, "thin_sections": thin,
    }


def main(runs: list[Path]):
    out = {"runs": {}, "stability": {}}
    by_ref = defaultdict(list)
    for run in runs:
        for cyc in sorted(run.glob("2611*")):
            r = one(run, cyc.name)
            if r:
                out["runs"].setdefault(run.name, {})[cyc.name] = r
                by_ref[cyc.name].append((run.name, r))
    print(f"{'run':4} {'tender':13} {'sec':>5} type clauses  boq    right asked(ok/wrong) SILENT  tables annexes  unsupported  recall")
    tot = defaultdict(int)
    for run, refs in out["runs"].items():
        for ref, r in refs.items():
            f = r["facts"]
            print(f"{run:4} {ref:13} {r['seconds'] or 0:5.0f} {str(r['type_ok'])[:4]:4} {'/'.join(map(str, r['clauses'] or ['-'])):8} {'/'.join(map(str, r['boq'] or ['-'])):6} "
                  f"{len(f['right']):5} {len(f['asked_right']):6}/{len(f['asked_wrong']):<6} {len(f['silent']):6}  {len(r['open_tables']):6} {len(r['open_annexes']):7}  "
                  f"{r['unsupported']:3}/{r['sentences']:<4}     {r['recall_avg']}  Q={r['questions']}")
            for s in f["silent"]:
                print("        SILENT:", s)
            for s in f["asked_wrong"]:
                print("        asked :", s)
            for k in ("right", "asked_right", "asked_wrong", "silent"):
                tot[k] += len(f[k])
            tot["booklets"] += 1
            tot["open"] += len(r["open_tables"]) + len(r["open_annexes"])
            tot["uns"] += r["unsupported"]; tot["sent"] += r["sentences"]
    print("\nTOTAL", dict(tot))
    print("\nStability across runs (a value that changes between runs of the same files):")
    for ref, items in by_ref.items():
        if len(items) < 2:
            continue
        labels = sorted({l for _, r in items for l in r["values"]})
        unstable = {l: [r["values"].get(l) for _, r in items] for l in labels if len({r["values"].get(l) for _, r in items}) > 1}
        types = {str(r["type_ok"]) for _, r in items}
        out["stability"][ref] = {"runs": len(items), "unstable": unstable, "type_stable": len(types) == 1}
        print(f"  {ref}: {len(items)} runs, {len(labels) - len(unstable)}/{len(labels)} facts identical" + ("" if len(types) == 1 else "  TYPE CHANGES"))
        for l, v in unstable.items():
            print("       ", l, "->", " | ".join(str(x) for x in v))
    (runs[0].parent / "reality.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main([Path(p) for p in sys.argv[1:]])
