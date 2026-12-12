"""Independent checks, both judged against the original source files (not against our own extraction):

- audit_boq: every extracted BoQ line is confirmed against the source, and source lines we missed are listed.
- review:    every field Tanfeeth's smart fill proposed gets a verdict against the source booklet and the
             platform's filling instructions. The score is computed here from those verdicts by a fixed
             rubric, so the same verdicts always give the same number.
"""
import json
import re

from . import claude
from .config import GUIDE


# Rubric: points per verdict. `not_in_booklet` is left out of the average — a field the booklet says
# nothing about is neither rewarded nor punished.
VERDICT_POINTS = {"faithful": 100, "partial": 60, "generic": 25, "contradicts": 0}
FIELDS_WEIGHT, BOQ_WEIGHT = 0.75, 0.25

ROLE = (
    "Act as an impartial auditor. Judge strictly on what the attached files say: give credit where the content is "
    "right and mark it down where it is wrong. Write field values in Arabic, as the booklet is; write everything "
    "else in English.\n\n"
)

REVIEW_PROMPT = ROLE + """<proposed_fields>
{fields}
</proposed_fields>

<filling_instructions>
{guide}
</filling_instructions>

The proposed fields are what a smart-fill step wrote into the tender form for this booklet. Give every field
exactly one verdict, judged against the attached source files and the filling instruction for that field:

- faithful: says what the booklet says for this field and follows its filling instruction.
- partial: the substance is right but incomplete, or it is right but badly formed (leftover markdown or table
  markup, unrelated sections pasted in, over the stated length limit).
- generic: template text that could belong to any tender, although the booklet has specific content for this field.
- contradicts: states something the booklet contradicts, or figures and requirements the booklet does not contain.
- not_in_booklet: the booklet has nothing for this field, so the value cannot be judged against it.

For each field give the evidence (the booklet clause or passage you relied on, or that none exists) and, when
the verdict is partial, generic or contradicts and the booklet supports a better value, the corrected value ready
to store — the same type as the current value: plain text for text fields, a JSON array/object serialised as a
string for list fields. Leave the corrected value empty when the field is faithful, when the booklet offers
nothing better, or when you are not sure. Cover every field in the proposal, once each.

With every corrected value also give a rule: one or two sentences in Arabic, addressed to the smart-fill writer,
that would have prevented this mistake on any other tender. The rule must be general — it names no entity, place,
project, amount or clause number from this booklet — and says what to do for this field (for example where in a
booklet its content is found, what to copy and what never to invent). Leave the rule empty when the mistake is
particular to this booklet and no general lesson follows from it."""

REVIEW_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "fields": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "field": {"type": "string"},
                    "verdict": {"type": "string", "enum": [*VERDICT_POINTS, "not_in_booklet"]},
                    "issue": {"type": "string"},
                    "evidence": {"type": "string"},
                    "proposed_value": {"type": "string"},
                    "rule": {"type": "string"},
                },
                "required": ["field", "verdict", "issue", "evidence", "proposed_value", "rule"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["summary", "fields"],
    "additionalProperties": False,
}

AUDIT_PROMPT = ROLE + """<extracted_bill_of_quantities>
{boq}
</extracted_bill_of_quantities>

This bill of quantities was extracted from the attached source files. Check it line by line against the files.

For every extracted line (identified by its `line` number) give one verdict: correct (description, unit and quantity all match the source),
wrong_quantity, wrong_unit, wrong_description, or not_in_source (the files contain no such line). In the note,
quote what the source says when it differs.

Convention for quantities spread over years or periods: when every period has the same quantity, the extracted
quantity is that of one period (the number of periods is in the notes); when they differ, it is their sum. For
workforce lines the quantity is the headcount; hours belong in the notes. A line that follows this is correct.

Then list every bill-of-quantities line that is in the source files but missing from the extraction. If the
source files contain no bill of quantities at all, return no missing lines and say so in the summary."""

AUDIT_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "lines": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "line": {"type": "integer"},
                    "verdict": {"type": "string", "enum": ["correct", "wrong_quantity", "wrong_unit", "wrong_description", "not_in_source"]},
                    "note": {"type": "string"},
                },
                "required": ["line", "verdict", "note"],
                "additionalProperties": False,
            },
        },
        "missing": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"description": {"type": "string"}, "unit": {"type": "string"}, "quantity": {"type": "string"}},
                "required": ["description", "unit", "quantity"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["summary", "lines", "missing"],
    "additionalProperties": False,
}


def audit_boq(client, docs: list[dict], boq: dict, fast: bool = True, effort: str = "medium", **hooks) -> dict:
    """Second, independent read of the source to confirm the extracted BoQ. accuracy = correct / (lines + missed)."""
    items = boq["items"]
    prompt = AUDIT_PROMPT.format(boq=json.dumps([{"line": n, **it} for n, it in enumerate(items, 1)], ensure_ascii=False, indent=1))
    data, tin, tout, cached = claude.ask_json(client, docs, prompt, "BoQ audit", AUDIT_SCHEMA, fast, effort, **hooks)
    verdicts = {line["line"]: line for line in data["lines"]}  # keyed by position: item numbers repeat across tables
    correct = sum(verdicts.get(n, {}).get("verdict") == "correct" for n in range(1, len(items) + 1))
    unchecked = [n for n in range(1, len(items) + 1) if n not in verdicts]
    total = len(items) + len(data["missing"])
    return {
        "summary": data["summary"], "correct": correct, "lines": len(items), "missing": data["missing"], "unchecked": unchecked,
        "issues": [line for line in data["lines"] if line["verdict"] != "correct"],
        "accuracy": round(100 * correct / total) if total else None, "in": tin, "out": tout, "cached": cached,
    }


def review(client, docs: list[dict], payload: dict, boq_accuracy: int | None, fast: bool = True, effort: str = "medium", **hooks) -> dict:
    """Verdict per smart-fill field against the source, then the rubric score."""
    guide = GUIDE.read_text(encoding="utf-8") if GUIDE.exists() else "(filling instructions file not found)"
    prompt = REVIEW_PROMPT.format(fields=json.dumps(payload, ensure_ascii=False, indent=1), guide=guide)
    data, tin, tout, cached = claude.ask_json(client, docs, prompt, "fidelity review", REVIEW_SCHEMA, fast, effort,
                                               reserve=len(prompt) // 2, **hooks)

    verdicts, recs = {}, []
    for f in data["fields"]:
        key = f["field"]
        if key not in payload or key in verdicts:
            continue
        verdicts[key] = f["verdict"]
        if f["verdict"] in ("faithful", "not_in_booklet") or not f["proposed_value"].strip():
            continue
        current, proposed = payload[key], f["proposed_value"]
        if not isinstance(current, str):  # list/object field: must come back as valid JSON of the same type
            try:
                proposed = json.loads(proposed)
            except ValueError:
                continue
            if type(proposed) is not type(current):
                continue
        if proposed == current:
            continue
        recs.append({"field": key, "verdict": f["verdict"], "issue": f["issue"], "basis": f["evidence"],
                     "severity": {"contradicts": "high", "generic": "medium", "partial": "low"}[f["verdict"]],
                     "current": current, "proposed": proposed, "rule": (f.get("rule") or "").strip()[:600]})
    recs.sort(key=lambda r: ["high", "medium", "low"].index(r["severity"]))

    counts = {v: sum(x == v for x in verdicts.values()) for v in [*VERDICT_POINTS, "not_in_booklet"]}
    scored = [VERDICT_POINTS[v] for v in verdicts.values() if v in VERDICT_POINTS]
    fields_score = round(sum(scored) / len(scored)) if scored else None
    parts = [(fields_score, FIELDS_WEIGHT), (boq_accuracy, BOQ_WEIGHT)]
    parts = [(s, w) for s, w in parts if s is not None]
    score = round(sum(s * w for s, w in parts) / sum(w for _, w in parts)) if parts else 1
    return {
        "score": max(1, min(100, score)), "fields_score": fields_score, "boq_score": boq_accuracy,
        "summary": data["summary"], "counts": counts, "verdicts": verdicts, "unrated": [k for k in payload if k not in verdicts],
        "recommendations": recs, "guide_found": GUIDE.exists(), "in": tin, "out": tout, "cached": cached,
    }


_STRIP = re.compile(r"[\sـً-ْ#*|>`_\-–—:;،,.()\[\]«»\"'/\\]+")


def _norm(text: str) -> str:
    return _STRIP.sub("", text)


def verbatim_share(extracted_md: str, source_text: str) -> tuple[int, int]:
    """How many substantial lines/cells of an extracted text appear word for word in the source text.
    A plain string check, independent of any model. Returns (found, checked)."""
    src = _norm(source_text)
    found = checked = 0
    for line in extracted_md.splitlines():
        if "ملاحظات الاستخراج" in line:  # the extractor's own notes follow: they are not booklet text
            break
        for piece in (line.split("|") if line.lstrip().startswith("|") else [line]):
            n = _norm(piece)
            if len(n) < 25:
                continue
            checked += 1
            # a merged table header ("group: column") is in the source as separate cells — accept it when every part is
            parts = [x for x in (_norm(part) for part in piece.split(":")) if len(x) >= 5]
            found += n in src or (len(parts) > 1 and all(x in src for x in parts))
    return found, checked


def boq_in_text(items: list[dict], source_text: str) -> tuple[int, int]:
    """BoQ lines whose description appears word for word in the source text. Returns (found, checked)."""
    src = _norm(source_text)
    checked = [it for it in items if len(_norm(it["description"])) >= 4]
    return sum(_norm(it["description"]) in src for it in checked), len(checked)
