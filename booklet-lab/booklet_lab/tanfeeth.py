"""Hand a saved split result to Tanfeeth's smart fill (POST /competitions/:id/generate-from-brief).

The server returns a proposal only. The lab stores it; it is written into a competition only when the
lab created that competition itself as a test project (title tagged «[تجربة]»), so a person can review
it in the wizard. An existing competition is never written to (HITL, R-03).

Config (env): TANFEETH_API_URL (default http://localhost:3100/api), TANFEETH_EMAIL, TANFEETH_PASSWORD.
CLI:  python tanfeeth.py <run-folder> <competition-id>
"""
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

MAX_SECTION_CHARS = 120_000  # backend MAX_BRIEF_SECTION_CHARS
MAX_TABLES = 20              # backend ArrayMaxSize on boqTables
COLUMNS = {"item_no": "رقم البند", "description": "وصف البند", "specs": "المواصفات",
           "unit": "الوحدة", "quantity": "الكمية", "notes": "ملاحظات"}


class TanfeethError(RuntimeError):
    pass


def _call(method: str, path: str, body: dict | None = None, token: str | None = None, timeout: int = 60):
    base = os.environ.get("TANFEETH_API_URL", "http://localhost:3100/api").rstrip("/")
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(base + path, method=method, headers=headers,
                                 data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
            return json.loads(raw) if raw.strip() else None  # DELETE answers 204 with no body
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        try:
            msg = json.loads(detail).get("message", detail)
        except ValueError:
            msg = detail
        raise TanfeethError(f"Tanfeeth API {e.code} on {path}: {msg}") from None
    except urllib.error.URLError as e:
        raise TanfeethError(f"Cannot reach Tanfeeth API at {base}: {e.reason}") from None


def fetch_file(path: str, token: str, timeout: int = 180) -> bytes:
    """A file the API serves (PDF/Word): the raw bytes, or TanfeethError with the API's own reason."""
    base = os.environ.get("TANFEETH_API_URL", "http://localhost:3100/api").rstrip("/")
    req = urllib.request.Request(base + path, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        try:
            msg = json.loads(detail).get("message", detail)
        except ValueError:
            msg = detail
        raise TanfeethError(f"Tanfeeth API {e.code} on {path}: {msg}") from None
    except urllib.error.URLError as e:
        raise TanfeethError(f"Cannot reach Tanfeeth API at {base}: {e.reason}") from None


def booklet_pdf(competition_id: str) -> bytes:
    """The booklet Tanfeeth prints for this project: the Ministry's model for its activity, filled with its data."""
    return fetch_file(f"/competitions/{competition_id}/booklet-document/file?format=pdf", login())


_TOKEN: dict = {}
_TOKEN_LOCK = threading.Lock()


def login() -> str:
    """An access token, kept until a minute before it expires.

    Every helper asks for one, and the API rate-limits /auth/login: logging in on each call got 429 after a few
    tenders. The cache is per API, user and process, so changing TANFEETH_API_URL or the account logs in again.
    """
    email, password = os.environ.get("TANFEETH_EMAIL"), os.environ.get("TANFEETH_PASSWORD")
    if not email or not password:
        raise TanfeethError("Set TANFEETH_EMAIL and TANFEETH_PASSWORD")
    who = (os.environ.get("TANFEETH_API_URL", ""), email)
    with _TOKEN_LOCK:
        kept = _TOKEN.get(who)
        if kept and kept[1] > time.time():
            return kept[0]
        tokens = _call("POST", "/auth/login", {"email": email, "password": password})["tokens"]
        life = tokens.get("expiresIn") if isinstance(tokens.get("expiresIn"), (int, float)) else 900
        _TOKEN[who] = (tokens["accessToken"], time.time() + max(30, life - 60))
        return tokens["accessToken"]


def list_competitions() -> list[dict]:
    data = _call("GET", "/competitions", token=login())
    return [{"id": c["id"], "title": c.get("title") or "", "status": c.get("status") or ""} for c in data.get("items", [])]


TEST_TAG = "[تجربة]"  # in the title: the one place every Tanfeeth list shows


def create_competition(title: str, test: bool = False) -> str:
    """Create a draft competition to hold a smart-fill proposal; returns its id."""
    title = f"{TEST_TAG} {title.strip()}" if test else title.strip()
    return _call("POST", "/competitions", {"title": title[:250]}, login())["id"]


def delete_competition(competition_id: str) -> None:
    """Remove a draft the lab created only to hold a smart-fill call."""
    _call("DELETE", f"/competitions/{competition_id}", token=login())


def plain(md: str) -> str:
    """Extracted markdown as the text smart fill should read: the booklet's words without markdown, and without the
    extractor's «ملاحظات الاستخراج» (they are the lab's remarks, not the booklet, and were pasted into fields)."""
    out = []
    for line in md.splitlines():
        bare = line.strip()
        if re.match(r"^#{1,6}\s*ملاحظات الاستخراج", bare):
            break
        if re.fullmatch(r"\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?", bare):
            continue                                          # a table's separator row
        if bare.startswith("|") and bare.endswith("|"):
            bare = " — ".join(c.strip() for c in bare.strip("|").split("|") if c.strip())
        bare = re.sub(r"^#{1,6}\s*", "", bare)
        bare = re.sub(r"^[-*+]\s+", "• ", bare)
        bare = re.sub(r"(\*\*|__)(.+?)\1", r"\2", bare)
        out.append(bare)
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip()


def build_brief(result: dict) -> dict:
    """Split result -> smart-fill brief: scope, specs, BoQ text and BoQ tables (one per section)."""
    items = result["boq"]["items"]
    sections: dict[str, list[dict]] = {}
    for it in items:
        sections.setdefault(it["section"] or "جدول الكميات", []).append(it)
    cols = list(COLUMNS.values())
    row = lambda it: {COLUMNS[k]: it[k] for k in COLUMNS}  # noqa: E731
    if len(sections) > MAX_TABLES:  # too many sections for the API: one table, section as a column
        tables = [{"name": "جدول الكميات", "columns": ["القسم", *cols],
                   "rows": [{"القسم": it["section"], **row(it)} for it in items]}]
    else:
        tables = [{"name": name, "columns": cols, "rows": [row(it) for it in rows]} for name, rows in sections.items()]
    boq_text = "\n".join(
        f"{it['item_no']} | {it['description']} | {it['unit']} | {it['quantity']}" + (f" | {it['specs']}" if it["specs"] else "")
        for it in items)
    brief = {"scope": plain(result.get("scope_md", "")), "specs": plain(result.get("specs_md", "")), "boq": boq_text,
             "boqTables": tables}
    for k in ("scope", "specs", "boq"):
        if len(brief[k]) > MAX_SECTION_CHARS:
            raise TanfeethError(f"'{k}' is {len(brief[k]):,} characters; smart fill accepts {MAX_SECTION_CHARS:,} per section")
    return {k: v for k, v in brief.items() if v}


def _filled(v) -> bool:
    return v is not None and (v.strip() != "" if isinstance(v, str) else len(v) > 0 if isinstance(v, (list, dict)) else True)


def merge_proposal(resp: dict, existing: dict) -> dict:
    """The wizard's own merge (frontend-v3 lib/merge-smart-fill.ts): drafts and similar values only fill gaps and
    never carry a guessed date; what the booklet itself states (groundedKeys) wins."""
    grounded = set(resp.get("groundedKeys") or [])
    is_date = lambda k: k.endswith("Date") or k == "bookletIssueDay"  # noqa: E731
    gap = lambda part: {k: v for k, v in part.items() if not is_date(k) and not _filled(existing.get(k))}  # noqa: E731
    payload = resp.get("payload") or {}
    return {**gap({k: v for k, v in payload.items() if k not in grounded}), **gap(resp.get("similarPayload") or {}),
            **{k: v for k, v in payload.items() if k in grounded}}


def wizard_boq(result: dict) -> list[dict]:
    """The split BoQ as wizard tables: one per section, titled with it, every row marked as read from the file by AI."""
    sections: dict[str, list[dict]] = {}
    for it in result["boq"]["items"]:
        sections.setdefault(it["section"] or "جدول الكميات", []).append(it)
    num = lambda q: float(q) if isinstance(q, str) and q.replace(".", "", 1).isdigit() else q  # noqa: E731
    return [{
        "type": "الخدمات والمخرجات", "name": name, "mode": "table", "verification": "ai_transcription",
        "customColumns": [{"key": "itemNo", "label": COLUMNS["item_no"], "group": None, "type": "text"}],
        "rows": [{"itemNo": it["item_no"], "category": "", "item": it["description"], "unit": it["unit"], "quantity": num(it["quantity"]),
                  "description": it["notes"], "specifications": it["specs"]} for it in rows],
        "rowMeta": [{"source": "file"} for _ in rows],
    } for name, rows in sections.items()]


def save_proposal(result: dict, resp: dict, competition_id: str, etimad: dict | None = None) -> list[str]:
    """Write the proposal and the BoQ into a test project the lab created; returns the keys written.

    `etimad` is what Etimad states (`etimad.tender_facts`): the tender's name and booklet number, which Tanfeeth prints
    on the booklet cover, and its activity, from which Tanfeeth chooses the Ministry booklet model (without it there is
    no booklet to print). Etimad is the source of truth (R-08), so these fill a gap but never overwrite a person's edit.
    """
    token = login()
    existing = (_call("GET", f"/competitions/{competition_id}/tender-data", token=token) or {}).get("data") or {}
    data = merge_proposal(resp, existing)
    for key, value in (etimad or {}).items():
        if value and not _filled(existing.get(key)):
            data[key] = value
    if result["boq"]["items"]:
        data["boqTables"] = wizard_boq(result)
    save_fields(competition_id, data, token)
    return list(data)


def save_fields(competition_id: str, data: dict, token: str | None = None) -> None:
    _call("PATCH", f"/competitions/{competition_id}/tender-data", {"data": data}, token or login(), timeout=120)


def add_rule(field: str, text: str, source: str) -> str:
    """A reviewer-approved rule smart fill reads on every later fill; returns its id."""
    return _call("POST", "/smart-fill-rules", {"fieldKey": field, "text": text, "source": source}, login())["id"]


def list_rules() -> list[dict]:
    return _call("GET", "/smart-fill-rules", token=login()) or []


def delete_rule(rule_id: str) -> None:
    _call("DELETE", f"/smart-fill-rules/{rule_id}", token=login())


def smart_fill(result: dict, competition_id: str) -> dict:
    """Send the split result to smart fill and return the server's proposal (SmartFillResult)."""
    return _call("POST", f"/competitions/{competition_id}/generate-from-brief", build_brief(result), login(), timeout=900)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python tanfeeth.py <run-folder> <competition-id>")
    run = Path(sys.argv[1])
    try:
        resp = smart_fill(json.loads((run / "result.json").read_text(encoding="utf-8")), sys.argv[2])
    except TanfeethError as e:
        sys.exit(str(e))
    (run / "smartfill.json").write_text(json.dumps(resp, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"generatedBy={resp.get('generatedBy')}  fields={len(resp.get('payload', {}))}  saved: {run / 'smartfill.json'}")
