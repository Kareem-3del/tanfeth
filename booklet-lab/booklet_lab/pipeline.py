"""The run pipeline: intake -> measure -> extract -> validate -> BoQ audit -> smart-fill handoff -> fidelity review."""
import hashlib
import re
import json
import shutil
import threading
import time
import uuid
from collections import Counter
from pathlib import Path
from urllib.parse import quote

from . import claude, engines, etimad, extract, render, settings, tanfeeth
from . import sources as src_files
from . import review as reviewer
from .config import RUNS as OUT
from .config import ENGINE, MAX_SOURCE_TOKENS, PRICE, TANFEETH_WEB_URL
from .config import SLOTS as SLOT_COUNT

JOBS: dict[str, dict] = {}
SLOTS = threading.Semaphore(SLOT_COUNT)
LABELS = {"جدول-الكميات.xlsx": "Bill of Quantities (Excel)", "المواصفات-والشروط.pdf": "Specifications & Conditions (PDF)",
          "نطاق-العمل.pdf": "Scope of Work (PDF)"}


def jlog(job: dict, stage: str, msg: str) -> None:
    if stage not in ("handoff", "review", "audit") and not msg.startswith("Rate limit"):
        job["stage"] = stage
    job["log"].append({"t": time.time(), "stage": stage, "msg": msg})


def save(job_dir: Path, job: dict) -> None:
    (job_dir / "run.json").write_text(json.dumps(job, ensure_ascii=False, indent=1), encoding="utf-8")


def load_runs() -> None:
    """Saved runs survive a restart; a run that was mid-flight when the server stopped is marked failed."""
    for f in sorted(OUT.glob("*/run.json")):
        job = json.loads(f.read_text(encoding="utf-8"))
        if job["state"] == "running":
            job.update(state="error", error="Interrupted: the server stopped during this run", finished=job["started"])
        if (job.get("review") or {}).get("state") in ("running", "queued"):
            job.pop("review")
        if (job.get("audit") or {}).get("state") == "running":
            job.pop("audit")
        if (job.get("smartfill") or {}).get("state") == "running":
            job["smartfill"].update(state="error", error="Interrupted: the server stopped during the handoff")
        JOBS[f.parent.name] = job


def job_opts(job: dict) -> dict:
    """Speed and effort of the run — the audit and review must use the same ones to read the cached sources."""
    opts = job.get("opts") or {}
    return {"fast": opts.get("fast", True), "effort": opts.get("effort", "medium"),
            "on_wait": lambda label, wait, attempt: jlog(
                job, "extraction", f"Rate limit — {label}: waited {wait:.0f}s for input-token allowance" if not attempt
                else f"Rate limit reached — {label}: waiting {wait:.0f}s before retry {attempt}")}


def job_paths(job: dict, job_dir: Path, used: bool = True) -> list[Path]:
    """The source files of a run; with used=True, only those that fitted the budget and were actually read."""
    return [job_dir / p for p in (used and job.get("used")) or job.get("sources") or [job["source"]["File"]]]


def role_engine(job: dict, role: str, key: str | None = None):
    """The engine doing `role` ("extract" or "review") for this run, as chosen when the run was started."""
    choice = ((job.get("opts") or {}).get("engines") or settings.roles())[role]
    return engines.make(choice, key if choice["provider"] == "claude" else None)


def docs_for(job: dict, job_dir: Path, engine) -> list[dict]:
    """Content blocks of the files this run read, in the engine's own format. PDFs are uploaded to that provider's
    Files API on first use and referenced by id afterwards, so every request sends the same small, cacheable prefix."""
    paths = job_paths(job, job_dir)
    ids = job.setdefault("file_ids", {}).setdefault(engine.provider, {})
    missing = [p for p in paths if p.suffix.lower() == ".pdf" and str(p.relative_to(job_dir)) not in ids]
    if missing:
        uploaded = engine.upload(missing)
        ids.update({str(Path(p).relative_to(job_dir)): i for p, i in uploaded.items()})
        jlog(job, "encoding", f"Uploaded {len(missing)} PDF file(s) to the {engine.provider} Files API")
    return engine.blocks(paths, {str(job_dir / rel): i for rel, i in ids.items()})


def drop_files(job: dict, key: str | None = None) -> None:
    """Deletes the run's PDFs from every provider's Files API: nothing of the tender stays stored there after the run."""
    for provider, ids in (job.pop("file_ids", None) or {}).items():
        if not ids or not isinstance(ids, dict):
            continue
        try:
            engine = engines.make({"provider": provider, "model": settings.PROVIDERS[provider]["default"]}, key if provider == "claude" else None)
            removed = engine.delete(ids)
            jlog(job, job["stage"], f"Removed {removed} uploaded PDF file(s) from the {provider} Files API")
        except Exception as e:  # noqa: BLE001 — cleanup must not fail the run
            jlog(job, job["stage"], f"Could not remove uploaded files from {provider}: {engines.explain(e)}")


def add_usage(job: dict, engine, tin: int, cached: int, tout: int) -> None:
    """Running token totals of the run, and the cost estimate for the requests whose provider has list prices here."""
    u = job.setdefault("usage", {"input": 0, "cached": 0, "output": 0, "requests": 0, "cost": 0.0})
    u["input"] += tin
    u["cached"] += cached
    u["output"] += tout
    u["requests"] += 1
    by = u.setdefault("by_provider", {})
    by[engine.provider] = by.get(engine.provider, 0) + 1
    price = getattr(engine, "price", None)
    if price:
        rate = price["fast_multiplier"] if (job.get("opts") or {}).get("fast", True) else 1.0
        u["cost"] = round(u["cost"] + rate * ((tin - cached) * price["input"] + cached * price["cache_read"] + tout * price["output"]) / 1e6, 2)
    else:
        u["unpriced"] = u.get("unpriced", 0) + 1     # requests the estimate leaves out


def source_text(job: dict, job_dir: Path) -> tuple[str, int]:
    """Plain text of the HTML/text sources (for string checks) and how many sources are PDFs (not text-checked)."""
    parts, pdfs = [], 0
    for p in job_paths(job, job_dir):
        suffix = p.suffix.lower()
        if suffix == ".pdf":
            pdfs += 1
        elif suffix in (".html", ".htm"):
            parts.append(src_files.html_text(p.read_text(encoding="utf-8", errors="replace")))
        else:
            parts.append(p.read_text(encoding="utf-8", errors="replace"))
    return "\n".join(parts), pdfs


def run_smartfill(job: dict, job_dir: Path, comp: str) -> None:
    """Hand the saved result to Tanfeeth smart fill; the proposal is stored, never applied (HITL)."""
    t0 = time.time()
    job["smartfill"] = {"state": "running", "competition": comp, "start": t0}
    jlog(job, "handoff", f"Sending result to Tanfeeth smart fill (competition {comp[:8]}…)")
    try:
        resp = tanfeeth.smart_fill(json.loads((job_dir / "result.json").read_text(encoding="utf-8")), comp)
        (job_dir / "smartfill.json").write_text(json.dumps(resp, ensure_ascii=False, indent=1), encoding="utf-8")
        show = lambda v: v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)  # noqa: E731
        grounded = set(resp.get("groundedKeys", []))
        job["smartfill"] = {
            "state": "done", "competition": comp, "secs": time.time() - t0, "generatedBy": resp.get("generatedBy"),
            "grounded": len(grounded), "url": f"/files/{job_dir.name}/smartfill.json",
            "fields": [{"key": k, "value": show(v)[:400], "grounded": k in grounded} for k, v in resp.get("payload", {}).items()],
        }
        jlog(job, "handoff", f"Smart fill returned {len(resp.get('payload', {}))} fields in {time.time() - t0:.1f}s "
                             f"(generatedBy={resp.get('generatedBy')}); proposal saved, not applied")
    except Exception as e:  # noqa: BLE001 — surface the reason in the UI
        job["smartfill"] = {"state": "error", "competition": comp, "error": str(e), "secs": time.time() - t0}
        jlog(job, "handoff", f"Smart fill FAILED: {e}")
    save(job_dir, job)


def push_rules(job: dict, job_dir: Path, recs: list[dict]) -> int:
    """A person accepted these corrections: their general rules go to Tanfeeth, where smart fill reads them from the next fill on."""
    sent = 0
    for r in recs:
        if r.get("status") != "accepted" or not r.get("rule") or r.get("rule_id"):
            continue
        try:
            r["rule_id"] = tanfeeth.add_rule(r["field"], r["rule"], f"booklet-lab {job_dir.name}")
            r.pop("rule_error", None)
            sent += 1
        except Exception as e:  # noqa: BLE001 — the correction itself stays accepted
            r["rule_error"] = str(e)
            jlog(job, "review", f"Could not send the rule for {r['field']} to Tanfeeth: {e}")
    if sent:
        jlog(job, "review", f"{sent} rule(s) now active in Tanfeeth smart fill")
    save(job_dir, job)
    return sent


def write_final(job: dict, job_dir: Path) -> None:
    """final.json = the current fields: smart-fill proposal plus every accepted change (also written to the run's test project, when it has one)."""
    final = job_dir / "final.json"
    payload = json.loads(final.read_text(encoding="utf-8"))
    for r in job["review"]["recs"]:
        if r["status"] == "accepted":
            payload[r["field"]] = r["proposed"]
    final.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    accepted = {r["field"]: r["proposed"] for r in job["review"]["recs"] if r["status"] == "accepted"}
    if accepted and (job.get("tanfeeth") or {}).get("saved"):  # the test project follows the accepted changes
        try:
            tanfeeth.save_fields(job["tanfeeth"]["id"], accepted)
            jlog(job, "review", f"{len(accepted)} accepted change(s) written to the test project in Tanfeeth")
        except Exception as e:  # noqa: BLE001
            jlog(job, "review", f"Could not write the accepted changes to the test project: {e}")
    save(job_dir, job)


def run_audit(job: dict, job_dir: Path, key: str) -> None:
    """Independent second read of the source files to confirm the extracted BoQ line by line."""
    t0 = time.time()
    job["audit"] = {"state": "running", "start": t0}
    jlog(job, "audit", "Independent BoQ audit against the source files started")
    try:
        boq = json.loads((job_dir / "result.json").read_text(encoding="utf-8"))["boq"]
        engine = role_engine(job, "review", key)
        out = reviewer.audit_boq(engine, docs_for(job, job_dir, engine), boq, **job_opts(job))
        add_usage(job, engine, out["in"], out["cached"], out["out"])
        job["audit"] = {"state": "done", "secs": time.time() - t0, **out}
        (job_dir / "audit.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
        total = out["lines"] + len(out["missing"])
        job["checks"] += [
            {"name": "BoQ lines confirmed by independent audit", "detail": f"{out['correct']}/{out['lines']}",
             "status": "PASS" if out["correct"] == out["lines"] else "FAIL"},
            {"name": "Source BoQ lines captured", "detail": f"{out['lines']}/{total}" if total else "no BoQ in source",
             "status": "PASS" if not out["missing"] else "FAIL"},
        ]
        jlog(job, "audit", f"BoQ audit: {out['correct']}/{out['lines']} lines correct, {len(out['missing'])} missing "
                           f"from the extraction ({time.time() - t0:.1f}s, {out['cached']:,} input tokens from cache)")
        for i in out["issues"]:
            jlog(job, "audit", f"Line {i['line']}: {i['verdict']} — {i['note']}")
        for m in out["missing"]:
            jlog(job, "audit", f"Missing line: {m['description']} ({m['quantity']} {m['unit']})")
    except Exception as e:  # noqa: BLE001 — surface the reason in the UI
        job["audit"] = {"state": "error", "error": engines.explain(e), "secs": time.time() - t0, "accuracy": None}
        job["checks"].append({"name": "BoQ independent audit", "detail": "failed", "status": "WARN"})
        jlog(job, "audit", f"BoQ audit FAILED: {engines.explain(e)}")
    save(job_dir, job)


def run_review(job: dict, job_dir: Path, key: str, auto: bool, rounds: int = 3) -> None:
    """Verdict per smart-fill field against the source files -> rubric score + recommended changes.
    With auto-accept the changes are applied and the result is judged again, up to `rounds` times."""
    history = (job.get("review") or {}).get("history") or []
    final = job_dir / "final.json"
    try:
        if not final.exists():
            final.write_text(json.dumps(json.loads((job_dir / "smartfill.json").read_text(encoding="utf-8"))["payload"],
                                        ensure_ascii=False, indent=1), encoding="utf-8")
        engine = role_engine(job, "review", key)
        docs = docs_for(job, job_dir, engine)
        show = lambda v: v if isinstance(v, str) else json.dumps(v, ensure_ascii=False, indent=1)  # noqa: E731
        while True:
            t0 = time.time()
            job["review"] = {"state": "running", "start": t0, "history": history}
            jlog(job, "review", f"Round {len(history) + 1}: judging each field against the source files and the filling instructions")
            out = reviewer.review(engine, docs, json.loads(final.read_text(encoding="utf-8")),
                                  (job.get("audit") or {}).get("accuracy"), **job_opts(job))
            add_usage(job, engine, out["in"], out["cached"], out["out"])
            history.append({"round": len(history) + 1, "score": out["score"], "fields": out["fields_score"], "boq": out["boq_score"],
                            "secs": time.time() - t0, "in": out["in"], "cached": out["cached"], "out": out["out"]})
            job["review"] = {
                "state": "done", "secs": time.time() - t0, "score": out["score"], "fields_score": out["fields_score"],
                "boq_score": out["boq_score"], "counts": out["counts"], "verdicts": out["verdicts"], "unrated": out["unrated"],
                "history": history, "cached": out["cached"],
                "summary": out["summary"], "auto": auto, "guide_found": out["guide_found"], "in": out["in"], "out": out["out"],
                "url": f"/files/{job_dir.name}/final.json",
                "recs": [{**r, "current_text": show(r["current"]), "proposed_text": show(r["proposed"]),
                          "status": "accepted" if auto else "pending"} for r in out["recommendations"]],
            }
            jlog(job, "review", f"Round {len(history)}: score {out['score']}/100 (fields {out['fields_score']}, BoQ {out['boq_score']}) — "
                                f"{len(out['recommendations'])} recommended changes" + (" auto-accepted" if auto and out["recommendations"] else "")
                                + f" ({time.time() - t0:.1f}s, {out['cached']:,} of {out['in']:,} input tokens from cache)")
            write_final(job, job_dir)
            improved = len(history) < 2 or history[-1]["score"] > history[-2]["score"]
            if not (auto and out["recommendations"] and len(history) < rounds and out["score"] < 95 and improved):
                break
    except Exception as e:  # noqa: BLE001 — surface the reason in the UI
        job["review"] = {"state": "error", "error": engines.explain(e), "history": history}
        jlog(job, "review", f"Review FAILED: {engines.explain(e)}")
        save(job_dir, job)


def register(job_id: str, title: str, files: list[Path], info: dict, opts: tuple) -> str:
    key, want, fast, effort, comp, auto = opts
    job_dir = OUT / job_id
    job = JOBS[job_id] = {
        "state": "running", "started": time.time(), "stage": "intake", "checks": None, "title": title, "source": info,
        "opts": {"fast": fast, "effort": effort, "want": sorted(want), "comp": comp, "auto": auto, "engines": settings.roles(), "engine": ENGINE},
        "sources": [str(p.relative_to(job_dir)) for p in files],
        "log": [{"t": time.time(), "stage": "intake", "msg": f"Received {title[:80]} — {len(files)} source file(s)"}],
        "tasks": {k: {"state": "queued"} for k in ("boq", "specs", "scope") if k in want}}
    threading.Thread(target=run_job, daemon=True, args=(job, files, job_dir, key, want, fast, effort, comp, auto)).start()
    return job_id


STEPS = {"extraction": "extraction", "audit": "BoQ audit", "handoff": "smart fill", "review": "fidelity review"}


def failed_step(job: dict) -> str | None:
    """The first step of the run that failed — where a retry picks up. None when nothing failed."""
    if job["state"] == "error":
        return "extraction"
    for step, part in (("audit", "audit"), ("handoff", "smartfill"), ("review", "review")):
        if (job.get(part) or {}).get("state") == "error":
            return step
    return None


def retry(job_id: str, key: str) -> None:
    """Pick a failed tender up at the step that failed, keeping everything that already succeeded:
    finished extractions are reused, and a run whose audit, hand-off or review failed keeps its deliverables."""
    job, job_dir = JOBS[job_id], OUT / job_id
    step, o, now = failed_step(job), job.get("opts") or {}, time.time()
    if step == "extraction":
        want = set(o.get("want") or ["boq", "specs", "scope"])
        kept = sorted(k for k in want if extract.part_file(job_dir, k).exists())
        for k in ("error", "result", "smartfill", "review", "audit", "finished"):
            job.pop(k, None)
        for f in ("final.json", "smartfill.json", "audit.json", "result.json"):
            (job_dir / f).unlink(missing_ok=True)
        job.update(state="running", stage="intake", checks=None, started=now,
                   tasks={k: {"state": "queued"} for k in ("boq", "specs", "scope") if k in want})
        jlog(job, "intake", "Retry requested — resuming at extraction" + (
            f"; kept the finished extraction(s): {', '.join(kept)}" if kept else " from the saved source files"))
        threading.Thread(target=run_job, daemon=True, args=(
            job, job_paths(job, job_dir, used=False), job_dir, key, want, o.get("fast", True), o.get("effort", "medium"),
            o.get("comp", ""), o.get("auto", False))).start()
        return
    todo = [s for s, part in (("audit", "audit"), ("handoff", "smartfill"), ("review", "review"))
            if (job.get(part) or {}).get("state") == "error"]
    jlog(job, step, f"Retry requested — resuming at the {STEPS[step]}; the extraction and deliverables are kept")
    if "audit" in todo:                 # shown as running from the first moment, so the run reads as busy
        job["audit"] = {"state": "running", "start": now}
    if "handoff" in todo:
        job["smartfill"] = {"state": "running", "start": now}
    if "handoff" in todo or "review" in todo:
        job["review"] = {**(job.get("review") or {}), "state": "queued"}
    threading.Thread(target=resume_tail, daemon=True, args=(job, job_dir, key, todo)).start()


def resume_tail(job: dict, job_dir: Path, key: str, todo: list[str]) -> None:
    """The steps after extraction, starting at the one that failed."""
    o = job.get("opts") or {}
    try:
        if "audit" in todo:
            job["checks"] = [c for c in job.get("checks") or [] if c["name"] not in AUDIT_CHECKS]
            run_audit(job, job_dir, key)
        if "handoff" in todo:
            handoff(job, job_dir, key, o.get("comp", ""), o.get("auto", False))
        elif "review" in todo:
            run_review(job, job_dir, key, o.get("auto", False))
    finally:
        drop_files(job, key)
        save(job_dir, job)


BOOKLET_PDF = "كراسة-تنفيذ.pdf"


def tender_facts(job: dict, job_dir: Path) -> dict:
    """What Etimad states for the booklet cover and model (name, booklet number, activity); {} for a bare upload."""
    try:
        return etimad.tender_facts(job_paths(job, job_dir, used=False))
    except (KeyError, TypeError, OSError):
        return {}


def fetch_booklet(job: dict, job_dir: Path) -> Path | None:
    """Tanfeeth's printed booklet for the run's test project, saved beside the run (the Compare page shows it)."""
    comp = (job.get("tanfeeth") or {}).get("id")
    if not comp:
        return None
    try:
        out = job_dir / BOOKLET_PDF
        out.write_bytes(tanfeeth.booklet_pdf(comp))
        job["tanfeeth"]["booklet"] = {"url": f"/files/{job_dir.name}/{quote(BOOKLET_PDF)}", "at": time.time()}
        jlog(job, "handoff", "Tanfeeth's booklet for the test project saved (PDF, Ministry model)")
        return out
    except Exception as e:  # noqa: BLE001 — the run is complete without it
        job["tanfeeth"]["booklet"] = {"error": str(e), "at": time.time()}
        jlog(job, "handoff", f"Could not get Tanfeeth's booklet: {e}")
        return None


def handoff(job: dict, job_dir: Path, key: str, comp: str, auto: bool, audit: threading.Thread | None = None) -> None:
    """Smart fill on a draft competition, then the fidelity review of what it proposed."""
    job["review"] = {"state": "queued"}
    created, keep = comp in ("auto", "auto-keep"), comp == "auto-keep"
    if created:
        try:
            comp = tanfeeth.create_competition(job.get("title") or job["source"].get("File", "Tender"), test=keep)
            jlog(job, "handoff", f"{'Test project' if keep else 'Draft competition'} created in Tanfeeth ({comp[:8]}…)")
        except Exception as e:  # noqa: BLE001
            job["smartfill"] = {"state": "error", "error": f"Could not create a draft competition in Tanfeeth: {e}"}
            jlog(job, "handoff", job["smartfill"]["error"])
    if (job.get("smartfill") or {}).get("state") != "error":
        run_smartfill(job, job_dir, comp)
        if keep:                    # asked for: a test project in Tanfeeth, filled, for a person to review there
            job["tanfeeth"] = {"id": comp, "url": f"{TANFEETH_WEB_URL}/portal/competitions/{comp}/tender" if TANFEETH_WEB_URL else ""}
            if job["smartfill"]["state"] == "done":
                try:
                    keys = tanfeeth.save_proposal(json.loads((job_dir / "result.json").read_text(encoding="utf-8")),
                                                  json.loads((job_dir / "smartfill.json").read_text(encoding="utf-8")), comp,
                                                  tender_facts(job, job_dir))
                    job["tanfeeth"]["saved"] = len(keys)
                    jlog(job, "handoff", f"Saved {len(keys)} fields into the test project in Tanfeeth ({comp[:8]}…), tagged {tanfeeth.TEST_TAG}")
                    fetch_booklet(job, job_dir)
                except Exception as e:  # noqa: BLE001 — the proposal is still in the lab
                    job["tanfeeth"]["error"] = str(e)
                    jlog(job, "handoff", f"Could not save the result into the test project: {e}")
            save(job_dir, job)
        elif created:               # the draft only carried the call: do not leave empty drafts in Tanfeeth
            try:
                tanfeeth.delete_competition(comp)
                jlog(job, "handoff", "Draft competition removed from Tanfeeth (the proposal is kept here)")
            except Exception as e:  # noqa: BLE001 — a leftover draft must not fail the run
                jlog(job, "handoff", f"Could not remove the draft competition from Tanfeeth: {e}")
    if audit:
        audit.join()
    if job["smartfill"]["state"] == "done":
        run_review(job, job_dir, key, auto)
    else:
        job.pop("review")
        save(job_dir, job)


def previous_run(digest: str, ref: str, opts: tuple) -> str | None:
    """A run of the same tender from the same archive with the same options, if one exists."""
    _, want, fast, effort, comp, _ = opts
    for job_id, j in JOBS.items():
        o = j.get("opts") or {}
        if o.get("engine") != ENGINE:
            continue                                # read by older code: run it again rather than serve its result
        if j["source"].get("Archive SHA-256") == digest and j["source"].get("Tender") == ref \
                and set(o.get("want") or []) == want and o.get("effort") == effort and bool(o.get("comp")) == bool(comp):
            return job_id
    return None


def start_file(name: str, data: bytes, opts: tuple) -> str:
    job_id = uuid.uuid4().hex[:8]
    src = OUT / job_id / "src" / name
    src.parent.mkdir(parents=True)
    src.write_bytes(data)
    info = {"File": name, "Size": f"{len(data):,} bytes", "SHA-256": hashlib.sha256(data).hexdigest()}
    return register(job_id, name, [src], info, opts)


def start_zip(name: str, data: bytes, opts: tuple, force: bool = False, meta: dict | None = None) -> list[str]:
    """One run per tender folder in the archive (a folder with its booklet and attachments); a flat archive is one tender."""
    batch = uuid.uuid4().hex[:8]
    tmp = OUT / f"_zip_{batch}"
    tmp.mkdir(parents=True)
    digest = hashlib.sha256(data).hexdigest()
    try:
        (tmp / "_upload.zip").write_bytes(data)
        root = tmp / "x"
        src_files.unzip(tmp / "_upload.zip", root)
        has = lambda d: any(f.suffix.lower() in src_files.SOURCE_SUFFIXES for f in d.rglob("*") if f.is_file())  # noqa: E731
        tenders = [d for d in sorted(root.iterdir()) if d.is_dir() and has(d)]
        if len(tenders) == 1 and not any(f.is_file() and f.suffix.lower() in src_files.SOURCE_SUFFIXES for f in root.iterdir()) \
                and all(c.is_dir() for c in tenders[0].iterdir()):
            root, tenders = tenders[0], [d for d in sorted(tenders[0].iterdir()) if has(d)]  # single wrapper folder
        if not tenders:
            if not has(root):
                raise RuntimeError("The archive has no PDF, HTML or text files")
            tenders = [root]
        titles = {}
        index = root / "_index.json"
        if index.exists():
            titles = {t.get("ref"): t.get("title") for t in json.loads(index.read_text(encoding="utf-8")).get("tenders", [])}
        size = lambda d: sum(f.stat().st_size for f in d.rglob("*") if f.is_file())  # noqa: E731
        jobs = []
        for d in sorted(tenders, key=size):  # small tenders first: they finish while the large ones are still reading
            ref = d.name if d != root else Path(name).stem
            old = None if force else previous_run(digest, ref, opts)
            if old:  # same archive, same tender, same options: keep a finished run, re-run a failed one
                if JOBS[old]["state"] == "error":
                    retry(old, opts[0])
                else:
                    JOBS[old]["log"].append({"t": time.time(), "stage": JOBS[old]["stage"],
                                             "msg": "Archive uploaded again — this finished run was kept, not repeated"})
                jobs.append(old)
                continue
            job_id = uuid.uuid4().hex[:8]
            src = OUT / job_id / "src"
            src.parent.mkdir(parents=True)
            shutil.move(str(d), src)
            files = [f for f in src.rglob("*") if f.is_file() and f.suffix.lower() in src_files.SOURCE_SUFFIXES and not f.name.startswith("_index")]
            # booklet first, then the rest smallest-first so an oversized annex is the one left out
            files.sort(key=src_files.source_rank)
            title = (titles.get(ref) or "").strip()
            info = {"Tender": ref, "Files": str(len(files)), "Size": f"{sum(f.stat().st_size for f in files):,} bytes",
                    "Archive": name, "Archive SHA-256": digest, **(meta or {})}
            jobs.append(register(job_id, f"{ref} — {title}" if title else ref, files, info, opts))
        return jobs
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def run_job(job: dict, src: list[Path], job_dir: Path, key: str, want: set[str], fast: bool, effort: str,
            comp: str = "", auto: bool = False) -> None:
    if not SLOTS.acquire(blocking=False):
        job["queued"] = True
        jlog(job, "intake", "Waiting for a processing slot")
        SLOTS.acquire()
        job["queued"] = False
    try:
        _run_job(job, src, job_dir, key, want, fast, effort, comp, auto)
    finally:
        SLOTS.release()


def _run_job(job: dict, src: list[Path], job_dir: Path, key: str, want: set[str], fast: bool, effort: str,
             comp: str = "", auto: bool = False) -> None:
    try:
        def log(stage: str, msg: str) -> None:
            jlog(job, stage, msg)

        engine = role_engine(job, "extract", key)
        log("encoding", f"Measuring {len(src)} source file(s) with {engine.provider} · {engine.model}")
        src, skipped_files, tokens, counts = src_files.select_sources(
            engine, src, min(engine.source_budget, role_engine(job, "review", key).source_budget))
        job["file_tokens"] = {str(Path(p).relative_to(job_dir)): n for p, n in counts.items()}
        job["used"] = [str(p.relative_to(job_dir)) for p in src]
        job["source"]["Tokens"] = f"{tokens:,}"
        job.pop("usage", None)
        for item in skipped_files:
            log("encoding", f"Skipped source file: {item}")
        docs_for(job, job_dir, engine)  # uploads the PDFs once; every later request references them
        readers = {e.provider + e.model: e for e in (engine, role_engine(job, "review", key))}.values()
        while not all(e.fits(docs_for(job, job_dir, e)) for e in readers):
            if len(src) == 1:
                raise RuntimeError(f"{src[0].name} alone is more than {engine.model} can read in one request")
            dropped = src.pop()         # sources are in priority order: the last one matters least
            tokens -= counts[str(dropped)]
            job["used"] = [str(p.relative_to(job_dir)) for p in src]
            job["source"]["Tokens"] = f"{tokens:,}"
            log("encoding", f"Skipped source file: {dropped.name} ({counts[str(dropped)]:,} tokens — with it the "
                            f"tender is more than the model accepts in one request)")
        boq, files = extract.process(src, job_dir, engine, want, fast, effort, job["tasks"], log, tokens,
                                     {str(job_dir / rel): i for rel, i in job["file_ids"].get(engine.provider, {}).items()})
        for t in job["tasks"].values():
            add_usage(job, engine, t["in"], t["cached"], t["out"])
        items = boq["items"]
        log("validation", "Running structural checks on extracted data")
        chk = lambda name, bad, total, fail=False: {"name": name, "detail": f"{total - bad}/{total}",  # noqa: E731
                                                    "status": "PASS" if not bad else ("FAIL" if fail else "WARN")}
        nos = [(i["section"], i["item_no"]) for i in items if i["item_no"]]  # numbering restarts in each table
        job["checks"] = [
            {"name": "All requested extractions returned", "detail": f"{len(want)}/{len(want)}", "status": "PASS"},
            {"name": "Deliverables written to disk", "detail": f"{sum(p.exists() for p in files)}/{len(files)}",
             "status": "PASS" if all(p.exists() for p in files) else "FAIL"},
        ] + ([
            {"name": "BoQ contains line items", "detail": str(len(items)), "status": "PASS" if items else "WARN"},
            chk("Line items with a description", sum(not i["description"].strip() for i in items), len(items), True),
            chk("Line items with a numeric quantity", sum(isinstance(render.to_number(i["quantity"]), str) for i in items), len(items)),
            chk("Line items with a unit", sum(not i["unit"].strip() for i in items), len(items)),
            chk("Unique item numbers within each section", len(nos) - len(set(nos)), len(nos)),
        ] if "boq" in want else [])
        text, pdfs = source_text(job, job_dir)
        if pdfs:  # the string check cannot read PDF pages, so it would under-count: say so instead of showing a number
            job["checks"].append({"name": f"Word-for-word string check (not applicable: {pdfs} of the sources are PDF)",
                                  "detail": "—", "status": "N/A"})
        elif text.strip():  # word-for-word string checks against the text sources — no model involved
            res = json.loads((job_dir / "result.json").read_text(encoding="utf-8"))
            note = f" (text sources only; {pdfs} PDF not text-checked)" if pdfs else ""
            for label, md in (("Specifications", res["specs_md"]), ("Scope", res["scope_md"])):
                found, checked = reviewer.verbatim_share(md, text)
                if checked:
                    job["checks"].append({"name": f"{label} lines found word for word in the source{note}",
                                          "detail": f"{found}/{checked}", "status": "PASS" if found >= 0.9 * checked or pdfs else "WARN"})
            found, checked = reviewer.boq_in_text(items, text)
            if checked:
                job["checks"].append({"name": f"BoQ descriptions found word for word in the source{note}",
                                      "detail": f"{found}/{checked}", "status": "PASS" if found == checked or pdfs else "WARN"})
        skipped = [x["msg"] for x in job["log"] if x["msg"].startswith("Skipped source file")]
        n = len(job.get("sources") or [1])
        job["checks"].insert(0, {"name": "All source files read", "detail": f"{n - len(skipped)}/{n}",
                                 "status": "WARN" if skipped else "PASS"})
        for c in job["checks"]:
            log("validation", f"{c['status']}  {c['name']} ({c['detail']})")
        top = lambda field: [{"name": n or "(none)", "count": c} for n, c in Counter(i[field] for i in items).most_common(12)]  # noqa: E731
        job["result"] = {
            "items": len(items), "project": boq["project_name"], "sections": top("section"), "units": top("unit"),
            "preview": items[:50],
            "files": [{"name": LABELS.get(p.name, p.name), "url": f"/files/{job_dir.name}/{quote(p.name)}"} for p in files if p.exists()],
        }
        if not job.get("category") and (boq.get("category") or "").strip():   # a category someone set by hand is kept
            job["category"] = boq["category"].strip()[:60]
            log("validation", f"Classified as: {job['category']}")
        log("complete", f"{len(job['result']['files'])} deliverables released")
        job["state"] = "done"
    except Exception as e:  # noqa: BLE001 — surface the reason in the UI
        job.update(state="error", error=engines.explain(e))
    job["finished"] = time.time()
    save(job_dir, job)
    audit = None
    if job["state"] == "done" and "boq" in want:
        audit = threading.Thread(target=run_audit, args=(job, job_dir, key))
        audit.start()
    if comp and job["state"] == "done":
        handoff(job, job_dir, key, comp, auto, audit)
    if audit:
        audit.join()
    drop_files(job, key)
    save(job_dir, job)


def lookup(refs: list[str], keys: list[str]) -> dict:
    """The latest run of each tender asked about, by its reference number or by the key the sender gave it.
    Lets a sender show what the lab already has instead of sending (and paying for) the same tender twice."""
    out = {"refs": {}, "keys": {}}
    for job_id, job in sorted(JOBS.items(), key=lambda kv: kv[1]["started"]):   # later runs overwrite earlier ones
        src = job.get("source") or {}
        brief = None
        for field, wanted, bucket in (("Tender", refs, "refs"), ("Etimad key", keys, "keys")):
            if src.get(field) and src[field] in wanted:
                brief = brief or run_brief(job_id, job)
                out[bucket][src[field]] = brief
    return out


def run_brief(job_id: str, job: dict) -> dict:
    """What a sender needs to show about a run without loading all of it."""
    audit, review, result = job.get("audit") or {}, job.get("review") or {}, job.get("result") or {}
    return {"id": job_id, "title": job.get("title", ""), "state": job["state"], "busy": is_busy(job), "stage": job.get("stage"),
            "started": job["started"], "error": job.get("error"), "retry_from": STEPS.get(failed_step(job)),
            "items": result.get("items"), "files": result.get("files") or [],
            "audit": {"state": audit.get("state"), "correct": audit.get("correct"), "lines": audit.get("lines"),
                      "missing": len(audit.get("missing") or [])} if audit else None,
            "smartfill": (job.get("smartfill") or {}).get("state"), "score": review.get("score"),
            "review": review.get("state"), "tanfeeth": job.get("tanfeeth")}


def rerun_review(job: dict, job_dir: Path, key: str) -> None:
    """One more review round on the current fields (after the reviewer accepted changes)."""
    run_review(job, job_dir, key, auto=False, rounds=1)
    drop_files(job, key)
    save(job_dir, job)


def is_busy(job: dict) -> bool:
    return job["state"] == "running" or (job.get("smartfill") or {}).get("state") == "running" \
        or (job.get("review") or {}).get("state") in ("queued", "running") or (job.get("audit") or {}).get("state") == "running"


AUDIT_CHECKS = ("BoQ lines confirmed by independent audit", "Source BoQ lines captured", "BoQ independent audit")
NOTE = re.compile(r"finished run was kept|by the reviewer")                       # log entries that are not pipeline work
RESTING = re.compile(r"recommended changes|Review FAILED|Removed \d+ uploaded|deliverables released$|Smart fill FAILED")

PHASE_OF = {"intake": "measure", "encoding": "measure", "extraction": "extract", "rendering": "render", "validation": "render",
            "complete": "handoff", "audit": "handoff", "handoff": "handoff", "review": "review"}


def phases(job: dict) -> dict:
    """Seconds spent in each phase, read off the log: the time between two entries belongs to the earlier one's stage."""
    out = dict.fromkeys(["measure", "extract", "render", "handoff", "review"], 0.0)
    log = [x for x in job["log"] if not NOTE.search(x["msg"])]
    for a, b in zip(log, log[1:]):
        if not RESTING.search(a["msg"]):  # the gap after the pipeline came to rest is idle time, not work
            out[PHASE_OF.get(a["stage"], "measure")] += max(0.0, b["t"] - a["t"])
    return {k: round(v, 1) for k, v in out.items()}


def field_verdicts(review: dict) -> dict:
    """Verdict per smart-fill field. Runs reviewed before verdicts were stored only know the fields that got a
    recommendation; the rest stay unknown rather than being guessed."""
    if review.get("verdicts"):
        return review["verdicts"]
    return {r["field"]: r["verdict"] for r in review.get("recs") or [] if r.get("verdict")}


def summary(job_id: str, job: dict) -> dict:
    """One row of the lab's run table."""
    review, audit, result = job.get("review") or {}, job.get("audit") or {}, job.get("result") or {}
    usage = job.get("usage") or {}
    worked = sum(phases(job).values())
    return {
        "job": job_id, "title": job.get("title") or job["source"].get("File", ""), "tender": job["source"].get("Tender", ""),
        "archive": job["source"].get("Archive", ""), "category": job.get("category", ""), "state": job["state"], "busy": is_busy(job), "queued": bool(job.get("queued")),
        "started": job["started"], "secs": round(time.time() - job["started"] if is_busy(job) and not job.get("finished") else worked),
        "files": len(job.get("sources") or [1]), "used": len(job.get("used") or job.get("sources") or [1]),
        "tokens": job["source"].get("Tokens"), "items": result.get("items"), "boq_accuracy": audit.get("accuracy"),
        "score": review.get("score"), "first_score": (review.get("history") or [{}])[0].get("score"),
        "fields_score": review.get("fields_score"), "counts": review.get("counts"),
        "recs": len(review.get("recs") or []), "pending": sum(r["status"] == "pending" for r in review.get("recs") or []),
        "checks": Counter(c["status"] for c in job.get("checks") or []), "usage": usage, "error": job.get("error"),
        "smartfill": (job.get("smartfill") or {}).get("generatedBy"),
        "verdicts": field_verdicts(review), "phases": phases(job),
        "stage": job.get("stage"), "last": job["log"][-1]["msg"] if job["log"] else "",
    }


def stats() -> dict:
    """Totals across every saved run, for the lab overview."""
    rows = [summary(k, j) for k, j in sorted(JOBS.items(), key=lambda x: -x[1]["started"])]
    scored = [r["first_score"] for r in rows if r["first_score"] is not None]
    audited = [r["boq_accuracy"] for r in rows if r["boq_accuracy"] is not None]
    verdicts = Counter()
    for r in rows:
        verdicts.update(r["counts"] or {})
    bucket = claude.BUCKET
    return {
        "runs": rows,
        "limits": {"itpm": int(bucket.capacity), "available": int(min(bucket.capacity, bucket.tokens + (time.time() - bucket.last) * bucket.rate)),
                   "slots": SLOT_COUNT, "max_source_tokens": MAX_SOURCE_TOKENS},
        "totals": {
            "runs": len(rows), "done": sum(r["state"] == "done" for r in rows), "failed": sum(r["state"] == "error" for r in rows),
            "busy": sum(r["busy"] for r in rows), "items": sum(r["items"] or 0 for r in rows),
            "avg_score": round(sum(scored) / len(scored)) if scored else None,
            "avg_boq": round(sum(audited) / len(audited)) if audited else None,
            "input": sum((r["usage"] or {}).get("input", 0) for r in rows),
            "cached": sum((r["usage"] or {}).get("cached", 0) for r in rows),
            "output": sum((r["usage"] or {}).get("output", 0) for r in rows),
            "cost": round(sum((r["usage"] or {}).get("cost", 0) for r in rows), 2),
            "verdicts": verdicts,
        },
    }


def anatomy() -> dict:
    """How the lab talks to the model: the fixed parts of every request, the prompts, the rubric and the limits."""
    from .config import ITPM, MAX_FILE_BYTES, MODEL
    req = lambda name, kind, prompt, schema, effort, reads, makes: {  # noqa: E731
        "name": name, "kind": kind, "prompt_chars": len(prompt), "schema_fields": _schema_fields(schema) if schema else 0,
        "effort": effort, "reads": reads, "makes": makes}
    return {
        "model": MODEL, "roles": settings.roles(), "max_tokens": claude.MAX_TOKENS, "betas": claude.BETAS, "fallbacks": "default",
        "thinking": "adaptive, always on (the parameter is omitted)", "streaming": True,
        "system_prompt": claude.SYSTEM, "system_chars": len(claude.SYSTEM),
        "cache": "one breakpoint on the last source block; system prompt, effort and speed are identical across a run "
                 "and no request uses output_config.format, so every request reads the same cached sources",
        "requests": [
            req("scope", "text → markdown", extract.SCOPE_PROMPT, None, "run effort", ["sources"], ["scope pdf", "smart-fill brief"]),
            req("specs", "text → markdown", extract.SPECS_PROMPT, None, "run effort", ["sources"], ["specifications pdf", "smart-fill brief"]),
            req("boq", "json (schema in prompt, checked in code)", extract.BOQ_PROMPT, extract.BOQ_SCHEMA, "run effort", ["sources"], ["boq xlsx", "smart-fill brief"]),
            req("audit", "json (schema in prompt, checked in code)", reviewer.AUDIT_PROMPT, reviewer.AUDIT_SCHEMA, "run effort", ["sources", "boq"], ["boq accuracy"]),
            req("review", "json (schema in prompt, checked in code)", reviewer.REVIEW_PROMPT, reviewer.REVIEW_SCHEMA, "run effort",
                ["sources", "smart-fill proposal", "filling instructions", "boq accuracy"], ["verdict per field", "recommended changes", "score"]),
        ],
        "rubric": {"points": reviewer.VERDICT_POINTS, "fields_weight": reviewer.FIELDS_WEIGHT, "boq_weight": reviewer.BOQ_WEIGHT,
                   "formula": "score = 0.75 × mean(points of judged fields) + 0.25 × BoQ audit accuracy; 'not in booklet' fields are left out"},
        "limits": {"input_tokens_per_minute": ITPM, "max_source_tokens_per_tender": MAX_SOURCE_TOKENS, "tenders_at_once": SLOT_COUNT,
                   "max_pdf_bytes": MAX_FILE_BYTES, "rate_limit_retries": 12},
        "source_priority": ["booklet (كراسة)", "tender details", "scope / specs / BoQ / criteria annexes", "other files", "bidder forms"],
        "price_per_mtok": PRICE,
    }


def _schema_fields(schema: dict) -> int:
    """Number of leaf fields in a JSON schema."""
    if schema.get("type") == "object":
        return sum(_schema_fields(s) for s in schema.get("properties", {}).values())
    if schema.get("type") == "array":
        return _schema_fields(schema.get("items", {}))
    return 1


def export_csv() -> str:
    """Every run as one CSV row — for the batch report."""
    import csv
    import io
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["run", "tender", "title", "state", "seconds", "source files", "files read", "source tokens", "BoQ lines",
                "BoQ audit %", "smart fill as received %", "current score %", "fields %", "faithful", "partial", "generic",
                "contradicts", "not in booklet", "recommended changes", "pending", "input tokens", "from cache",
                "output tokens", "estimated cost USD", "error"])
    for r in stats()["runs"]:
        c, u = r["counts"] or {}, r["usage"] or {}
        w.writerow([r["job"], r["tender"], r["title"], r["state"], r["secs"], r["files"], r["used"], r["tokens"], r["items"],
                    r["boq_accuracy"], r["first_score"], r["score"], r["fields_score"], c.get("faithful"), c.get("partial"),
                    c.get("generic"), c.get("contradicts"), c.get("not_in_booklet"), r["recs"], r["pending"], u.get("input"),
                    u.get("cached"), u.get("output"), u.get("cost"), r["error"]])
    return out.getvalue()
