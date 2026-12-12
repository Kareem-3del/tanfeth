"""Extraction: the booklet (with its annexes) -> BoQ data, specifications text, scope text."""
import json
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from . import etimad
from .claude import LEAD, ask_json
from .config import CATEGORIES
from .render import write_boq, write_pdf

VERBATIM = (
    "انقل النص من الكراسة حرفيًا وكاملًا: لا تلخّص ولا تُعِد الصياغة ولا تضف شيئًا غير موجود. "
    "إن لم يوجد المحتوى المطلوب في الملفات فقل ذلك صراحة. "
)


BOQ_PROMPT = VERBATIM + (
    "استخرج جدول الكميات والأسعار كاملًا من الكراسة: كل بند في كل جدول، بنفس الترتيب والتقسيم "
    "(الأقسام/المجموعات). الكمية رقم فقط بلا وحدة. إن لم يُذكر حقل فاتركه نصًا فارغًا. "
    "لا تترك الكمية فارغة ما دام الجدول يذكر رقمًا للبند. إن وُزّعت كمية البند على سنوات أو فترات: "
    "فاكتب مجموعها على كل الفترات (ولو تساوت) واذكر في الملاحظات كمية كل فترة. "
    "في بنود القوى العاملة الكمية هي العدد والوحدة «فرد» ما لم يذكر الجدول غيرها، وتُذكر الساعات الأساسية والإضافية في الملاحظات. "
    "إن ورد جدول الكميات نفسه في أكثر من ملف أو بلغتين (كنسخة إنجليزية «BILL OF QUANTITY» في مرفق آخر) فانقل جدول "
    "اعتماد الرسمي مرة واحدة ولا تكرر بنوده، واذكر في ملاحظات البند ما يختلف فيه عن النسخة الأخرى (كمية أو وحدة أو سعر). "
    "لا تخترع بنودًا؛ إن لم يكن في الكراسة جدول كميات فأرجع قائمة بنود فارغة. "
    "وصنّف المنافسة في الحقل category بحسب موضوعها الفعلي: اختر الأدق من هذه القائمة — " + "، ".join(CATEGORIES) +
    " — وإن لم يصفها أي منها بدقة فاكتب تصنيفًا قصيرًا محددًا من كلمتين إلى أربع (مثل: نظافة المدن، صيانة المساجد)."
)


SPECS_PROMPT = VERBATIM + (
    "استخرج من الكراسة كل ما يخص «المواصفات والشروط»: المواصفات الفنية، شروط المنافسة والتعاقد، "
    "الشروط الخاصة، متطلبات التأهيل والتقييم، الضمانات والغرامات، وما في حكمها. "
    "استثنِ نطاق العمل التفصيلي وجدول الكميات لأنهما يُستخرجان في ملفين مستقلين. "
    "أخرج Markdown فقط (عناوين ## و ###، قوائم، وجداول Markdown عند وجود جداول) بنفس ترتيب وترقيم الكراسة، دون مقدمة أو تعليق منك. "
    "إن احتجت إلى ملاحظة منك (مثل غياب جزء من الكراسة أو ترجيح في موضع غامض) فضعها في آخر الناتج تحت عنوان «## ملاحظات الاستخراج» ولا تخلطها بالنص المنقول."
)


SCOPE_PROMPT = VERBATIM + (
    "استخرج من الكراسة قسم «نطاق العمل» كاملًا: وصف المشروع، الأعمال والخدمات المطلوبة، المخرجات، "
    "مكان التنفيذ، مدة التنفيذ وبرنامج العمل والمراحل، ومتطلبات فريق العمل إن وردت ضمن النطاق. "
    "أخرج Markdown فقط (عناوين ## و ###، قوائم، وجداول Markdown عند وجود جداول) بنفس ترتيب وترقيم الكراسة، دون مقدمة أو تعليق منك. "
    "إن احتجت إلى ملاحظة منك (مثل غياب جزء من الكراسة أو ترجيح في موضع غامض) فضعها في آخر الناتج تحت عنوان «## ملاحظات الاستخراج» ولا تخلطها بالنص المنقول."
)


BOQ_SCHEMA = {
    "type": "object",
    "properties": {
        "project_name": {"type": "string"},
        "tender_number": {"type": "string"},
        "entity": {"type": "string"},
        "category": {"type": "string"},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "section": {"type": "string"},
                    "item_no": {"type": "string"},
                    "description": {"type": "string"},
                    "specs": {"type": "string"},
                    "unit": {"type": "string"},
                    "quantity": {"type": "string"},
                    "notes": {"type": "string"},
                },
                "required": ["section", "item_no", "description", "specs", "unit", "quantity", "notes"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["project_name", "tender_number", "entity", "category", "items"],
    "additionalProperties": False,
}


def official_boq(boq: dict, paths: list[Path], log) -> dict:
    """Where Etimad states the BoQ itself, its lines win over the model's reading.

    Etimad's booklet page holds the BoQ as a table: it is read line for line, with every column, so no line is
    doubled, dropped or re-numbered. Without that page, Etimad's «جدول الكميات» PDF decides which of the model's
    lines are the official ones (an English copy in another attachment is not read twice) and their quantities.
    """
    model_items = boq.get("items") or []
    exact = etimad.booklet_boq(paths)
    if exact:
        log("rendering", f"BoQ taken from Etimad's booklet page: {len(exact)} lines (the model read {len(model_items)})")
        problems = etimad.booklet_boq_problems(paths)
        for x in problems:                              # a row the reader could not place is said, never dropped quietly
            log("rendering", f"BoQ warning — {x}")
        if len(exact) != len(model_items):
            log("rendering", f"BoQ check: Etimad's page has {len(exact)} lines and the model read {len(model_items)} — Etimad's are used")
        return {**boq, "items": exact, "boq_source": "etimad-booklet", **({"boq_warnings": problems} if problems else {})}
    official = etimad.boq_pdf_lines(paths)
    if not official and any(p.suffix.lower() == ".pdf" and "جدول الكميات" in p.name for p in paths):
        import shutil
        log("rendering", "Etimad's «جدول الكميات» PDF could not be read as rows"
            + ("" if shutil.which("pdftotext") else " (pdftotext is not installed on this machine)") + " — the model's BoQ is used unchecked")
    if official:
        kept = etimad.keep_official(model_items, official)
        if len(kept) != len(model_items):
            log("rendering", f"BoQ cut to Etimad's «جدول الكميات» PDF: {len(kept)} lines (the model read {len(model_items)})")
        return {**boq, "items": kept, "boq_source": "etimad-pdf" if kept is not model_items else "model"}
    return {**boq, "boq_source": "model"}


def part_file(out_dir: Path, k: str) -> Path:
    """Where a finished extraction is kept, so a retry after a failure does not ask for it again."""
    return out_dir / f".part-{k}.json"


def process(src: Path | list[Path], out_dir: Path, engine, want: set[str] | None = None,
            fast: bool = True, effort: str = "low", progress: dict | None = None, log=None,
            tokens: int = 0, file_ids: dict[str, str] | None = None) -> tuple[dict, list[Path]]:
    """src: the booklet file, or the booklet with its annexes/attachments. want: any of boq / specs / scope."""
    want = want or {"boq", "specs", "scope"}
    paths = [src] if isinstance(src, Path) else list(src)
    out_dir.mkdir(parents=True, exist_ok=True)
    progress = {} if progress is None else progress
    log = log or (lambda stage, msg: None)
    log("encoding", f"Encoding {len(paths)} source file(s) ({sum(p.stat().st_size for p in paths):,} bytes)")
    docs = engine.blocks(paths, file_ids)
    log("extraction", f"Dispatching {len(want)} extraction requests to {engine.model} (effort={effort}, fast={fast and engine.supports_fast})")
    jobs = {"boq": (BOQ_PROMPT, "جدول الكميات", BOQ_SCHEMA), "specs": (SPECS_PROMPT, "المواصفات والشروط", None),
            "scope": (SCOPE_PROMPT, "نطاق العمل", None)}
    order = sorted((k for k in jobs if k in want), key=lambda k: k != "scope")  # scope is the shortest: it leads
    def waiting(label: str, wait: float, attempt: int) -> None:
        log("extraction", f"Rate limit — {label}: waited {wait:.0f}s for input-token allowance" if not attempt
            else f"Rate limit reached — {label}: waiting {wait:.0f}s before retry {attempt}")

    warm = threading.Event()  # set once the first request is accepted, so the others read the sources from cache
    kept = {}
    for k in order:               # extractions that finished before an earlier failure of this run
        try:
            kept[k] = json.loads(part_file(out_dir, k).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pass
    todo = [k for k in order if k not in kept]

    def run(k: str) -> str:
        if k in kept:
            progress[k] = kept[k]["progress"]
            log("extraction", f"[{k}] kept from the earlier attempt")
            return kept[k]["text"]
        # the first request leads; the others start once it is accepted, so they read the sources from cache
        lead = k == todo[0]
        if lead:
            LEAD.acquire()  # one uncached first read at a time across tenders: those are what hit the rate limit
        else:
            warm.wait(600)
        t0 = time.time()
        progress[k] = {"state": "running", "start": t0, "chars": 0}
        log("extraction", f"[{k}] request opened")

        def started() -> None:
            if not warm.is_set():
                warm.set()
                LEAD.release()

        def delta(n: int) -> None:
            progress[k]["chars"] = progress[k].get("chars", 0) + n

        # the first request sends the sources uncached, so it books their full size; the others read them from cache
        hooks = {"on_wait": waiting, "on_delta": delta, "reserve": tokens if lead else 0}
        try:
            prompt, label, schema = jobs[k]
            if schema:
                data, tin, tout, cached = ask_json(engine, docs, prompt, label, schema, fast, effort, started if lead else None, **hooks)
                text = json.dumps(data, ensure_ascii=False)
            else:
                text, tin, tout, cached = engine.ask(docs, prompt, label, fast, effort, on_start=started if lead else None, **hooks)
        except Exception:
            progress[k] = {"state": "error", "secs": time.time() - t0}
            log("extraction", f"[{k}] FAILED after {time.time() - t0:.1f}s")
            raise
        finally:
            if lead:
                started()
        progress[k] = {"state": "done", "start": t0, "secs": time.time() - t0, "in": tin, "out": tout, "cached": cached,
                       "words": len(text.split())}
        log("extraction", f"[{k}] completed in {time.time() - t0:.1f}s — {tin:,} input ({cached:,} from cache) / {tout:,} output tokens")
        part_file(out_dir, k).write_text(json.dumps({"text": text, "progress": progress[k]}, ensure_ascii=False), encoding="utf-8")
        return text

    with ThreadPoolExecutor(3) as pool:
        futs = {k: pool.submit(run, k) for k in order}
        res = {k: f.result() for k, f in futs.items()}

    log("rendering", "All extractions returned; rendering deliverables")
    boq = json.loads(res["boq"]) if "boq" in res else {"project_name": paths[0].stem, "tender_number": "", "entity": "", "items": []}
    if "boq" in res:
        boq = official_boq(boq, paths, log)
    (out_dir / "result.json").write_text(json.dumps(
        {"source": [p.name for p in paths], "boq": boq, "specs_md": res.get("specs", ""), "scope_md": res.get("scope", "")},
        ensure_ascii=False, indent=1), encoding="utf-8")
    log("rendering", "Structured result saved (result.json)")
    for k in order:               # the result is on disk now: the parts were only for a retry, and are paid for
        part_file(out_dir, k).unlink(missing_ok=True)
    files = []
    if "boq" in res:
        files.append(out_dir / "جدول-الكميات.xlsx")
        write_boq(boq, files[-1])
        log("rendering", f"Workbook written: {len(boq['items'])} line items, totals formula attached")
    for k, title in (("specs", "المواصفات والشروط"), ("scope", "نطاق العمل")):
        if k in res:
            files.append(out_dir / f"{title.replace(' ', '-')}.pdf")
            write_pdf(title, res[k], boq, files[-1])
            log("rendering", f"[{k}] PDF typeset (A4, RTL)")
    return boq, files

