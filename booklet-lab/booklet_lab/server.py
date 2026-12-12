"""HTTP API and static files for the lab UI. Standard library only; binds to localhost."""
import json
import re
import shutil
import sys
import threading
import time
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

from . import engines, pipeline, render, settings, tanfeeth
from .config import CATEGORIES, EXTENSION_ZIP, HOST, MAX_UPLOAD_BYTES, MODEL, PORT, RUNS, WEB
from .pipeline import JOBS

ASSET_TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
               ".svg": "image/svg+xml", ".woff2": "font/woff2", ".map": "application/json"}
TYPES = {".pdf": "application/pdf", ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8",
         ".md": "text/plain; charset=utf-8", ".csv": "text/plain; charset=utf-8",
         ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}
JOB_ID = re.compile(r"[0-9a-f]{8}")
UPLOAD_ID = re.compile(r"[0-9a-f]{16,32}")
UPLOADS = RUNS / "_uploads"                     # archives arriving in pieces


def extension_info() -> dict:
    """The Etimad extension offered for download: its version is read from the manifest inside the archive."""
    if not EXTENSION_ZIP.is_file():
        return {"available": False}
    try:
        with zipfile.ZipFile(EXTENSION_ZIP) as z:
            version = json.loads(z.read("manifest.json")).get("version", "")
    except (KeyError, ValueError, zipfile.BadZipFile):
        return {"available": False}
    stat = EXTENSION_ZIP.stat()
    return {"available": True, "version": version, "size": stat.st_size, "updated": stat.st_mtime}


class Handler(BaseHTTPRequestHandler):
    def send(self, code: int, body: bytes, ctype: str, extra: dict | None = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, code: int, obj) -> None:
        self.send(code, json.dumps(obj, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def key(self) -> str | None:
        return self.headers.get("X-Api-Key")

    def missing_keys(self) -> list[str]:
        """Providers the current role assignment needs but has no key for."""
        need = {choice["provider"] for choice in settings.roles().values()}
        return sorted(p for p in need if not (settings.key(p) or (p == "claude" and self.headers.get("X-Api-Key"))))

    def no_key_error(self) -> str | None:
        missing = self.missing_keys()
        return f"No API key for {', '.join(settings.PROVIDERS[p]['label'] for p in missing)} — add it under Engines" if missing else None

    def body_json(self) -> dict:
        try:
            return json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        except ValueError:
            return {}

    def save_settings(self) -> None:
        """Stores keys in the Keychain and the role assignment in data/settings.json. Keys are never echoed back."""
        body = self.body_json()
        try:
            for provider, value in (body.get("keys") or {}).items():
                if provider in settings.PROVIDERS and str(value).strip():
                    settings.store_key(provider, str(value).strip())
            if body.get("roles"):
                settings.save_roles(body["roles"])
        except RuntimeError as e:
            return self.send_json(400, {"error": str(e)})
        self.send_json(200, settings.describe())

    def test_engine(self) -> None:
        """Asks the provider for the chosen model: proves the key works and the model exists, without spending tokens."""
        body = self.body_json()
        provider = body.get("provider")
        if provider not in settings.PROVIDERS:
            return self.send_json(400, {"error": "Unknown provider"})
        model = (body.get("model") or "").strip() or settings.PROVIDERS[provider]["default"]
        try:
            engines.make({"provider": provider, "model": model}).check()
        except Exception as e:  # noqa: BLE001 — the reason is the answer
            return self.send_json(200, {"ok": False, "detail": engines.explain(e)})
        self.send_json(200, {"ok": True, "detail": f"{settings.PROVIDERS[provider]['label']} accepted the key and knows {model}"})

    def job(self, job_id: str) -> dict | None:
        return JOBS.get(job_id) if JOB_ID.fullmatch(job_id) else None

    # ------------------------------------------------------------------ GET
    def do_GET(self) -> None:
        path = self.path.split("?")[0]
        if path == "/" or path.startswith("/assets/"):  # the built React app
            target = (WEB / ("index.html" if path == "/" else path.lstrip("/"))).resolve()
            if target.is_file() and WEB.resolve() in target.parents:
                return self.send(200, target.read_bytes(), ASSET_TYPES.get(target.suffix, "application/octet-stream"))
            return self.send_json(404, {"error": "UI not built — run: cd frontend && npm run build"})
        if path == "/api/extension":
            return self.send_json(200, extension_info())
        if path == "/extension/etimad-collector.zip" and EXTENSION_ZIP.is_file():
            return self.send(200, EXTENSION_ZIP.read_bytes(), "application/zip",
                             {"Content-Disposition": 'attachment; filename="etimad-collector.zip"'})
        if path == "/api/anatomy":
            return self.send_json(200, pipeline.anatomy())
        if path == "/api/config":
            return self.send_json(200, {"has_key": not self.missing_keys(), "model": MODEL, "roles": settings.roles()})
        if path == "/api/settings":
            return self.send_json(200, settings.describe())
        if path == "/api/stats":
            return self.send_json(200, {**pipeline.stats(), "now": time.time()})
        if path == "/api/export.csv":
            return self.send(200, ("﻿" + pipeline.export_csv()).encode(), "text/csv; charset=utf-8",
                             {"Content-Disposition": 'attachment; filename="booklet-lab-runs.csv"'})
        if path == "/api/categories":                  # the starter list first, then whatever runs already carry
            used = [j.get("category") for j in JOBS.values() if j.get("category")]
            return self.send_json(200, {"items": list(dict.fromkeys([*CATEGORIES, *used]))})
        if path == "/api/rules":
            try:
                return self.send_json(200, {"items": tanfeeth.list_rules()})
            except Exception as e:  # noqa: BLE001
                return self.send_json(200, {"items": [], "error": str(e)})
        if path == "/api/competitions":
            try:
                return self.send_json(200, {"items": tanfeeth.list_competitions()})
            except Exception as e:  # noqa: BLE001 — Tanfeeth being down must not break the lab
                return self.send_json(200, {"items": [], "error": str(e)})
        parts = path.strip("/").split("/")
        if parts[:2] == ["api", "run"] and len(parts) == 3:
            job = self.job(parts[2])
            if job:
                return self.send_json(200, {**job, "id": parts[2], "busy": pipeline.is_busy(job), "now": time.time(),
                                            "retry_from": pipeline.STEPS.get(pipeline.failed_step(job)),
                                            "worked": sum(pipeline.phases(job).values())})
        if parts[:2] == ["api", "brief"] and len(parts) == 3 and self.job(parts[2]):
            return self.send_json(200, pipeline.run_brief(parts[2], self.job(parts[2])))
        if parts[0] == "preview" and len(parts) == 3 and parts[2] == "generated":
            job = self.job(parts[1])
            page = render.generated_html(RUNS / parts[1], job.get("title", "")) if job else None
            if page:
                return self.send(200, page.encode(), "text/html; charset=utf-8", {"Content-Security-Policy": "sandbox"})
        if parts[0] == "files" and len(parts) >= 3:
            target = (RUNS / unquote("/".join(parts[1:]))).resolve()
            if target.is_file() and RUNS.resolve() in target.parents:
                suffix = target.suffix.lower()
                if suffix in (".html", ".htm"):  # source pages come from outside: never let them run script
                    return self.send(200, target.read_bytes(), "text/html; charset=utf-8", {"Content-Security-Policy": "sandbox"})
                return self.send(200, target.read_bytes(), TYPES.get(suffix, "application/octet-stream"))
        self.send_json(404, {"error": "Not found"})

    # ----------------------------------------------------------------- POST
    def do_POST(self) -> None:
        parts = self.path.split("?")[0].strip("/").split("/")
        if parts[:1] != ["api"] or len(parts) < 2:
            return self.send_json(404, {"error": "Not found"})
        action = parts[1]
        if action == "split":
            return self.split()
        if action == "settings":
            return self.test_engine() if parts[2:] == ["test"] else self.save_settings()
        if action == "lookup":
            body = self.body_json()
            as_list = lambda v: [str(x) for x in v][:1000] if isinstance(v, list) else []  # noqa: E731
            return self.send_json(200, pipeline.lookup(as_list(body.get("refs")), as_list(body.get("keys"))))
        if action == "chunk" and len(parts) == 3:
            return self.chunk(parts[2])
        if action == "rules" and len(parts) == 4 and parts[3] == "delete":
            try:
                tanfeeth.delete_rule(parts[2])
            except Exception as e:  # noqa: BLE001
                return self.send_json(502, {"error": str(e)})
            for other_id, other in JOBS.items():   # the run that sent it no longer shows it as active
                for r in (other.get("review") or {}).get("recs") or []:
                    if r.get("rule_id") == parts[2]:
                        r.pop("rule_id")
                        pipeline.save(RUNS / other_id, other)
            return self.send_json(200, {"ok": True})
        job = self.job(parts[2]) if len(parts) > 2 else None
        if not job:
            return self.send_json(404, {"error": "Unknown run"})
        job_id, job_dir = parts[2], RUNS / parts[2]

        if action == "retry":
            if pipeline.is_busy(job) or not pipeline.failed_step(job):
                return self.send_json(400, {"error": "Only a run with a failed step can be retried"})
            if self.no_key_error():
                return self.send_json(400, {"error": self.no_key_error()})
            pipeline.retry(job_id, self.key())
            return self.send_json(200, {"job": job_id})

        if action == "category":                       # a person names what the tender is; this wins over the automatic one
            job["category"] = str(self.body_json().get("category") or "").strip()[:60]
            job["category_by"] = "user"
            pipeline.jlog(job, "review", f"Category set to: {job['category'] or '(none)'}")
            pipeline.save(job_dir, job)
            return self.send_json(200, {"ok": True, "category": job["category"]})

        if action == "booklet":                        # fetch Tanfeeth's printed booklet again (people may have edited the project)
            if not (job.get("tanfeeth") or {}).get("id"):
                return self.send_json(400, {"error": "This run kept no test project in Tanfeeth, so Tanfeeth has no booklet for it"})
            pipeline.fetch_booklet(job, job_dir)
            pipeline.save(job_dir, job)
            return self.send_json(200, {"ok": True, "booklet": job["tanfeeth"].get("booklet")})

        if action == "delete":
            if pipeline.is_busy(job):
                return self.send_json(400, {"error": "A run in progress cannot be deleted"})
            JOBS.pop(job_id)
            shutil.rmtree(job_dir, ignore_errors=True)
            return self.send_json(200, {"ok": True})

        if action == "review" and len(parts) == 5:  # /api/review/<job>/<index|all|rerun>/<accept|reject|run>
            which, verb = parts[3], parts[4]
            if which == "rerun" and (job_dir / "smartfill.json").exists():
                if self.no_key_error():
                    return self.send_json(400, {"error": self.no_key_error()})
                if (job.get("review") or {}).get("state") != "running":
                    job["review"] = {**(job.get("review") or {}), "state": "running", "start": time.time()}
                    threading.Thread(target=pipeline.rerun_review, daemon=True, args=(job, job_dir, self.key())).start()
                return self.send_json(200, {"ok": True})
            recs = (job.get("review") or {}).get("recs")
            if recs is not None and verb == "rule" and which.isdigit():   # an auto-accepted change: the person confirms its rule
                pipeline.push_rules(job, job_dir, recs[int(which):int(which) + 1])
                return self.send_json(200, {"ok": True})
            if recs is not None and verb == "unrule" and which.isdigit() and int(which) < len(recs) and recs[int(which)].get("rule_id"):
                try:
                    tanfeeth.delete_rule(recs[int(which)].pop("rule_id"))
                except Exception as e:  # noqa: BLE001
                    return self.send_json(502, {"error": str(e)})
                pipeline.jlog(job, "review", f"Rule for {recs[int(which)]['field']} removed from Tanfeeth smart fill")
                pipeline.save(job_dir, job)
                return self.send_json(200, {"ok": True})
            if recs is None or verb not in ("accept", "reject"):
                return self.send_json(400, {"error": "No review for this run"})
            targets = [r for r in recs if r["status"] == "pending"] if which == "all" else \
                recs[int(which):int(which) + 1] if which.isdigit() else []
            for r in targets:
                r["status"] = "accepted" if verb == "accept" else "rejected"
            pipeline.jlog(job, "review", f"{len(targets)} recommendation(s) {verb}ed by the reviewer")
            pipeline.write_final(job, job_dir)
            if verb == "accept":
                pipeline.push_rules(job, job_dir, targets)
            return self.send_json(200, {"ok": True})

        self.send_json(404, {"error": "Not found"})

    def chunk(self, upload_id: str) -> None:
        """One piece of a large archive. Pieces arrive in order (X-Chunk: 0, 1, 2 …); /api/split with X-Upload-Id finishes it."""
        if not UPLOAD_ID.fullmatch(upload_id):
            return self.send_json(400, {"error": "Bad upload id"})
        data = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        UPLOADS.mkdir(parents=True, exist_ok=True)
        part, index = UPLOADS / f"{upload_id}.part", int(self.headers.get("X-Chunk") or 0)
        count = UPLOADS / f"{upload_id}.n"
        have = int(count.read_text()) if count.exists() else 0
        if index == 0:                                  # a first piece starts over, so a repeated attempt cannot double the file
            part.unlink(missing_ok=True)
            have = 0
        if index != have:
            return self.send_json(409, {"error": f"Expected piece {have}, got {index}", "next": have})
        if (part.stat().st_size if part.exists() else 0) + len(data) > MAX_UPLOAD_BYTES:
            part.unlink(missing_ok=True)
            count.unlink(missing_ok=True)
            return self.send_json(413, {"error": f"The archive is larger than {MAX_UPLOAD_BYTES // 1_000_000} MB"})
        with part.open("ab") as f:
            f.write(data)
        count.write_text(str(have + 1))
        self.send_json(200, {"next": have + 1, "bytes": part.stat().st_size})

    def split(self) -> None:
        if self.no_key_error():
            return self.send_json(400, {"error": self.no_key_error()})
        key = self.headers.get("X-Api-Key")   # optional one-off Claude key; stored keys are used otherwise
        want = set(self.headers.get("X-Outputs", "boq,specs,scope").split(",")) & {"boq", "specs", "scope"}
        if not want:
            return self.send_json(400, {"error": "Pick at least one output"})
        effort = self.headers.get("X-Effort", "medium")
        name = Path(unquote(self.headers.get("X-Filename", "booklet.pdf"))).name
        data = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        upload_id = self.headers.get("X-Upload-Id", "")
        if upload_id:                                   # the archive came in pieces through /api/chunk
            part = UPLOADS / f"{upload_id}.part"
            if not UPLOAD_ID.fullmatch(upload_id) or not part.exists():
                return self.send_json(400, {"error": "Unknown upload — send its pieces first"})
            data = part.read_bytes()
            part.unlink()
            (UPLOADS / f"{upload_id}.n").unlink(missing_ok=True)
        if not data:
            return self.send_json(400, {"error": "The upload is empty"})
        comp = self.headers.get("X-Competition-Id", "")
        if comp == "auto" and self.headers.get("X-Keep-Draft") == "1":
            comp = "auto-keep"
        tender_key = unquote(self.headers.get("X-Tender-Key", ""))[:400]
        opts = (key, want, self.headers.get("X-Speed", "fast") == "fast", effort if effort in ("low", "medium", "high") else "medium",
                comp, self.headers.get("X-Auto-Accept") == "1")
        try:
            if name.lower().endswith(".zip"):
                jobs = pipeline.start_zip(name, data, opts, self.headers.get("X-Force") == "1",
                                          {"Etimad key": tender_key} if tender_key else None)
            else:
                jobs = [pipeline.start_file(name, data, opts)]
        except Exception as e:  # noqa: BLE001 — a bad archive is the user's to fix
            return self.send_json(400, {"error": str(e)})
        category = unquote(self.headers.get("X-Category", "")).strip()[:60]
        for job_id in jobs if category else []:      # what the sender pulled it as; kept over the automatic classification
            if job_id in JOBS and not JOBS[job_id].get("category"):
                JOBS[job_id].update(category=category, category_by="sender")
                pipeline.save(RUNS / job_id, JOBS[job_id])
        self.send_json(200, {"job": jobs[0], "jobs": jobs})

    def log_message(self, *args) -> None:
        pass


def serve() -> None:
    RUNS.mkdir(parents=True, exist_ok=True)
    shutil.rmtree(UPLOADS, ignore_errors=True)       # pieces of uploads the last process never finished
    pipeline.load_runs()
    print(f"Booklet Lab: http://{HOST}:{PORT} ({len(JOBS)} saved runs)", file=sys.stderr)
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
