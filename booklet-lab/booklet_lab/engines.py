"""One interface over the model providers. An engine knows how to package source files for its provider,
measure them, upload PDFs, and run one streamed request — everything else in the lab is provider-neutral."""
import base64
import re
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import anthropic
import openai

from . import claude, settings
from . import sources as src_files
from .config import MAX_SOURCE_TOKENS, OPENAI_SOURCE_TOKENS, PRICE

ACCOUNT_WORDS = ("credit", "billing", "balance", "quota")
BIDI_MARKS = re.compile("[\u202a-\u202e\u2066-\u2069\u200e\u200f]")


class Unreadable(Exception):
    """This one file cannot be read by the provider (not an account or network problem)."""


class ClaudeEngine:
    provider = "claude"
    price = PRICE                    # USD per million tokens; used for the cost estimate
    supports_fast = True
    source_budget = MAX_SOURCE_TOKENS

    def __init__(self, key: str, model: str) -> None:
        self.model, self.client = model, anthropic.Anthropic(api_key=key)

    def blocks(self, paths: list[Path], file_ids: dict[str, str] | None = None) -> list[dict]:
        return src_files.source_blocks(paths, file_ids)

    def fits(self, docs: list[dict]) -> bool:
        return True                  # the counted budget is exact for Claude

    def count(self, path: Path) -> int:
        blocks = self.blocks([path])
        blocks[-1].pop("cache_control", None)
        try:
            return self.client.messages.count_tokens(model=self.model, messages=[{"role": "user", "content": blocks}]).input_tokens
        except anthropic.BadRequestError as e:
            if any(w in e.message.lower() for w in ACCOUNT_WORDS):
                raise
            raise Unreadable(e.message[:80]) from None

    def upload(self, paths: list[Path]) -> dict[str, str]:
        with ThreadPoolExecutor(4) as pool:
            ids = list(pool.map(lambda p: self.client.files.upload(file=(p.name, p.read_bytes(), "application/pdf")).id, paths))
        return {str(p): i for p, i in zip(paths, ids)}

    def delete(self, file_ids: dict[str, str]) -> int:
        removed = 0
        for file_id in file_ids.values():
            try:
                self.client.files.delete(file_id)
                removed += 1
            except anthropic.APIStatusError:
                pass
        return removed

    def ask(self, docs: list[dict], prompt: str, label: str, fast: bool = True, effort: str = "low", **hooks) -> tuple[str, int, int, int]:
        return claude.ask(self.client, docs, prompt, label, None, fast, effort, None, model=self.model, **hooks)

    def check(self) -> None:
        self.client.models.retrieve(self.model)


class OpenAIEngine:
    provider = "openai"
    price = None                     # not estimated: prices differ per model
    supports_fast = False

    def __init__(self, key: str, model: str) -> None:
        self.model, self.client = model, openai.OpenAI(api_key=key)
        # What one request may carry in sources. gpt-5 accepts 272,000 input tokens; the rest of that is left for
        # the system prompt and the instructions. The 1M-token gpt-4.1 family gets the lab's own ceiling.
        window = MAX_SOURCE_TOKENS if model.startswith("gpt-4.1") else OPENAI_SOURCE_TOKENS
        self.source_budget = min(MAX_SOURCE_TOKENS, window)

    def blocks(self, paths: list[Path], file_ids: dict[str, str] | None = None) -> list[dict]:
        """Same order and wording as the Claude blocks, in the Responses API content format."""
        file_ids = file_ids or {}
        out = []
        for path in paths:
            suffix = path.suffix.lower()
            if suffix == ".pdf":
                out.append({"type": "input_text", "text": f"File: {path.name}"})
                if str(path) in file_ids:
                    out.append({"type": "input_file", "file_id": file_ids[str(path)]})
                else:
                    data = base64.standard_b64encode(path.read_bytes()).decode()
                    out.append({"type": "input_file", "filename": path.name, "file_data": f"data:application/pdf;base64,{data}"})
            elif suffix in (".html", ".htm") or suffix in src_files.TEXT_SUFFIXES:
                text = path.read_text(encoding="utf-8", errors="replace")
                text = src_files.html_text(text) if suffix.startswith(".htm") else text
                out.append({"type": "input_text", "text": f'<file name="{path.name}">\n{text}\n</file>'})
        if not out:
            raise RuntimeError("No readable source files (PDF, HTML or text)")
        return out

    def count(self, path: Path) -> int:
        try:
            return self.client.responses.input_tokens.count(model=self.model, input=[{"role": "user", "content": self.blocks([path])}]).input_tokens
        except openai.BadRequestError as e:
            if any(w in str(e).lower() for w in ACCOUNT_WORDS):
                raise
            raise Unreadable(str(getattr(e, "message", e))[:80]) from None

    def fits(self, docs: list[dict]) -> bool:
        """Whether one request can carry these sources. The token count is not the whole story for PDFs: the model
        also receives every page as an image, and rejects a set well under its counted limit. So ask it — a
        16-token request that costs little and leaves the sources cached for the real ones."""
        params = dict(model=self.model, max_output_tokens=16,
                      input=[{"role": "user", "content": [*docs, {"type": "input_text", "text": "Reply OK"}]}])
        if not self.model.startswith("gpt-4"):
            params["reasoning"] = {"effort": "minimal"}
        try:
            self.client.responses.create(**params)
        except openai.BadRequestError as e:
            if "context window" in str(e).lower():
                return False
            raise
        return True

    def upload(self, paths: list[Path]) -> dict[str, str]:
        with ThreadPoolExecutor(4) as pool:
            ids = list(pool.map(lambda p: self.client.files.create(file=(p.name, p.read_bytes(), "application/pdf"), purpose="user_data").id, paths))
        return {str(p): i for p, i in zip(paths, ids)}

    def delete(self, file_ids: dict[str, str]) -> int:
        removed = 0
        for file_id in file_ids.values():
            try:
                self.client.files.delete(file_id)
                removed += 1
            except openai.APIStatusError:
                pass
        return removed

    def ask(self, docs: list[dict], prompt: str, label: str, fast: bool = True, effort: str = "low",
            on_start=None, on_wait=None, on_delta=None, reserve: int = 0) -> tuple[str, int, int, int]:
        """One streamed Responses API request. Returns (text, input tokens, output tokens, input tokens read from cache).
        `fast` has no equivalent here and is ignored; OpenAI caches a repeated prefix on its own."""
        params = dict(model=self.model, instructions=claude.SYSTEM, stream=True,
                      input=[{"role": "user", "content": [*docs, {"type": "input_text", "text": prompt}]}])
        if not self.model.startswith("gpt-4"):          # reasoning effort only exists on reasoning models
            params["reasoning"] = {"effort": effort}
        waited = claude.BUCKET.take(reserve) if reserve else 0
        if waited > 2 and on_wait:
            on_wait(label, waited, 0)

        def run():
            text, final, first = [], None, True
            for event in self.client.responses.create(**params):
                if first:
                    first = False
                    if on_start:
                        on_start()
                if event.type == "response.output_text.delta":
                    text.append(event.delta)
                    if on_delta:
                        on_delta(len(event.delta))
                elif event.type == "response.completed":
                    final = event.response
                elif event.type == "response.failed":
                    raise RuntimeError(f"{label}: {event.response.error.message if event.response.error else 'the request failed'}")
                elif event.type == "response.incomplete":
                    reason = event.response.incomplete_details.reason if event.response.incomplete_details else "unknown"
                    raise RuntimeError(f"{label}: the answer was cut off ({reason})")
            if final is None:
                raise RuntimeError(f"{label}: the stream ended without a result")
            return "".join(text), final

        attempt = 0
        while True:
            try:
                text, final = run()
                break
            except openai.RateLimitError as e:
                if getattr(e, "code", None) == "insufficient_quota":   # out of credit: waiting will not help
                    raise
                attempt += 1
                if attempt > 12:
                    raise
                try:
                    wait = min(90.0, float(e.response.headers.get("retry-after", "")))
                except (TypeError, ValueError, AttributeError):
                    wait = min(60.0, 15.0 * attempt)
                wait = max(wait, 5.0)
                if on_wait:
                    on_wait(label, wait, attempt)
                time.sleep(wait)
        text = BIDI_MARKS.sub("", text)   # direction marks copied out of a PDF's text layer are not content
        if not text.strip():
            raise RuntimeError(f"{label}: the model returned no text (it may have declined the request)")
        usage = final.usage
        cached = (usage.input_tokens_details.cached_tokens or 0) if usage and usage.input_tokens_details else 0
        return text, usage.input_tokens if usage else 0, usage.output_tokens if usage else 0, cached

    def check(self) -> None:
        self.client.models.retrieve(self.model)


ENGINES = {"claude": ClaudeEngine, "openai": OpenAIEngine}


class MissingKey(RuntimeError):
    pass


def make(choice: dict, override_key: str | None = None):
    """An engine for {provider, model}. Raises MissingKey when the provider has no key."""
    provider = choice["provider"]
    key = override_key or settings.key(provider)
    if not key:
        raise MissingKey(f"No API key for {settings.PROVIDERS[provider]['label']} — add it under Engines")
    return ENGINES[provider](key, choice["model"])


def explain(error: Exception) -> str:
    """A readable reason for a provider error."""
    if isinstance(error, (anthropic.AuthenticationError, openai.AuthenticationError)):
        return f"The {'Claude' if isinstance(error, anthropic.AuthenticationError) else 'OpenAI'} API key was rejected"
    if isinstance(error, anthropic.APIStatusError):
        return f"Claude API error ({error.status_code}): {error.message}"
    if isinstance(error, openai.APIStatusError):
        return f"OpenAI API error ({error.status_code}): {getattr(error, 'message', error)}"
    if isinstance(error, (anthropic.APIConnectionError, openai.APIConnectionError)):
        return "The model provider could not be reached"
    return str(error)
