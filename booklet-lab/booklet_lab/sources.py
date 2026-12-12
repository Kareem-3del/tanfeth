"""Source files of a tender: unpacking archives, ordering, measuring, and packaging them for a request."""
import base64
import zipfile
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path

from .config import MAX_FILE_BYTES, MAX_SOURCE_TOKENS, MAX_UNZIPPED

SOURCE_SUFFIXES = {".pdf", ".html", ".htm", ".json", ".txt", ".md"}
CORE_WORDS = ("نطاق", "مواصفات", "كميات", "شروط", "معايير", "غرامات", "برنامج", "جدول", "RFQ", "الشراء المباشر")


FORM_WORDS = ("نموذج العقد", "نموذج عقد", "خطاب", "تعهد", "وثائق العرض", "الاجتماع", "الزيارة")


TEXT_SUFFIXES = {".txt", ".md", ".json", ".csv"}


class _Text(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.out: list[str] = []
        self.skip = 0

    def handle_starttag(self, tag, attrs) -> None:
        self.skip += tag in ("script", "style")

    def handle_endtag(self, tag) -> None:
        self.skip -= tag in ("script", "style")

    def handle_data(self, data) -> None:
        if not self.skip and data.strip():
            self.out.append(data.strip())


def html_text(raw: str) -> str:
    parser = _Text()
    parser.feed(raw)
    return "\n".join(parser.out)


def source_rank(path: Path) -> tuple[int, int]:
    """Reading order and, when a tender is over the size budget, what is kept: the booklet, then tender details,
    then scope/specs/BoQ/criteria annexes, then other files, and last the forms bidders fill in."""
    name = path.name
    if "كراسة" in name:
        rank = 0
    elif name.startswith("تفاصيل") or "تقرير_تفاصيل" in name:
        rank = 1
    elif any(w in name for w in CORE_WORDS):
        rank = 2
    elif any(w in name for w in FORM_WORDS):
        rank = 4
    else:
        rank = 3
    return rank, path.stat().st_size







def unzip(data_path: Path, dest: Path, depth: int = 0) -> None:
    """Extract with path-traversal and size guards; archives inside archives are opened too (three levels deep)."""
    dest = dest.resolve()
    with zipfile.ZipFile(data_path) as z:
        if sum(i.file_size for i in z.infolist()) > MAX_UNZIPPED:
            raise RuntimeError("Archive is too large when unpacked")
        for i in z.infolist():
            name = i.filename if i.flag_bits & 0x800 else i.filename.encode("cp437").decode("utf-8", "replace")
            target = (dest / name).resolve()
            if dest not in target.parents or i.is_dir():
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(z.read(i))
            if target.suffix.lower() == ".zip" and depth < 3:
                try:
                    unzip(target, target.with_suffix(""), depth + 1)
                except zipfile.BadZipFile:
                    pass
                target.unlink()


def source_blocks(paths: list[Path], file_ids: dict[str, str] | None = None) -> list[dict]:
    """Source files -> content blocks, in the given order. A PDF goes as a document: by its Files API id when it
    was uploaded (the request stays small and identical across calls), otherwise inline. HTML goes as its text,
    other text files as they are. The last block carries the cache breakpoint, so later requests reuse the sources."""
    file_ids = file_ids or {}
    blocks = []
    for path in paths:
        suffix = path.suffix.lower()
        if suffix == ".pdf":
            if str(path) in file_ids:
                source = {"type": "file", "file_id": file_ids[str(path)]}
            else:
                source = {"type": "base64", "media_type": "application/pdf",
                          "data": base64.standard_b64encode(path.read_bytes()).decode()}
            blocks.append({"type": "text", "text": f"File: {path.name}"})
            blocks.append({"type": "document", "source": source})
        elif suffix in (".html", ".htm") or suffix in TEXT_SUFFIXES:
            text = path.read_text(encoding="utf-8", errors="replace")
            text = html_text(text) if suffix.startswith(".htm") else text
            blocks.append({"type": "text", "text": f'<file name="{path.name}">\n{text}\n</file>'})
    if not blocks:
        raise RuntimeError("No readable source files (PDF, HTML or text)")
    blocks[-1] = {**blocks[-1], "cache_control": {"type": "ephemeral"}}
    return blocks


def select_sources(engine, paths: list[Path], budget: int | None = None) -> tuple[list[Path], list[str], int, dict[str, int]]:
    """Counts each file's tokens (exact, via the provider) and keeps files in priority order within the
    budget (the smallest one among the engines that will read them). Returns (kept, skipped-with-reason, total tokens, tokens per measured file). Nothing is cut: a
    file is either in or out. An account problem (credit, key) is raised, never mistaken for an unreadable file."""
    from .engines import Unreadable
    budget = budget or getattr(engine, "source_budget", MAX_SOURCE_TOKENS)

    def count(path: Path):
        suffix = path.suffix.lower()
        if suffix not in SOURCE_SUFFIXES:
            return path, None, "unsupported file type"
        if suffix == ".pdf" and path.stat().st_size > MAX_FILE_BYTES:
            return path, None, f"{path.stat().st_size:,} bytes — too large to measure in one request"
        try:
            return path, engine.count(path), ""
        except Unreadable as e:
            return path, None, f"unreadable ({e})"

    with ThreadPoolExecutor(6) as pool:
        counted = list(pool.map(count, sorted(paths, key=source_rank)))
    kept, skipped, tokens = [], [], 0
    for path, n, why in counted:
        if n is None:
            skipped.append(f"{path.name} ({why})")
        elif tokens + n > budget:
            skipped.append(f"{path.name} ({n:,} tokens — over the {budget:,}-token budget one request can carry)")
        else:
            kept.append(path)
            tokens += n
    if not kept:
        raise RuntimeError("No readable source files — " + "; ".join(skipped))
    return kept, skipped, tokens, {str(path): n for path, n, _ in counted if n is not None}
