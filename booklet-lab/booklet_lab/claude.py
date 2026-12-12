"""The single way this project talks to Claude: one streamed request, rate-limit aware, cache friendly."""
import json
import threading
import time

import anthropic

from .config import ITPM, MODEL

# One system prompt for every request about a tender (extraction, BoQ audit, review). The cached copy of the
# source files is only reused when system prompt, effort and speed are identical, so the task goes in the user turn.
SYSTEM = (
    "You work on Saudi government tender booklets from the Etimad platform. The attached files are the original "
    "booklet with its annexes, attachments and tender details: treat them as one document and as the only authority "
    "for facts. Never invent figures, durations, percentages, line items or requirements; when the files are silent "
    "on something, say so. Each request gives you one task: do that task only."
)


MAX_TOKENS = 128000
BETAS = ["server-side-fallback-2026-07-01"]
LEAD = threading.Lock()


class Bucket:
    """Token bucket shared by every request in this process, so one large tender cannot starve the others."""

    def __init__(self, per_minute: int) -> None:
        self.capacity = self.tokens = float(per_minute)
        self.rate = per_minute / 60.0
        self.last = time.time()
        self.lock = threading.Lock()

    def take(self, n: int) -> float:
        """Blocks until n tokens are available; returns the seconds waited."""
        n, start = min(float(n), self.capacity), time.time()
        while True:
            with self.lock:
                now = time.time()
                self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
                self.last = now
                if self.tokens >= n:
                    self.tokens -= n
                    return now - start
                wait = (n - self.tokens) / self.rate
            time.sleep(min(wait, 5.0))


BUCKET = Bucket(ITPM)


def ask(client: anthropic.Anthropic, docs: list[dict], prompt: str, label: str, schema: dict | None = None,
        fast: bool = True, effort: str = "low", system: str | None = None, on_start=None,
        on_wait=None, on_delta=None, reserve: int = 0, model: str = MODEL) -> tuple[str, int, int, int]:
    """One streamed request. Returns (text, input tokens incl. cache, output tokens, input tokens read from cache)."""
    output_config: dict = {"effort": effort}
    if schema:
        output_config["format"] = {"type": "json_schema", "schema": schema}
    params = dict(
        model=model,
        max_tokens=MAX_TOKENS,
        system=system or SYSTEM,
        betas=BETAS,
        fallbacks="default",
        output_config=output_config,
        messages=[{"role": "user", "content": [*docs, {"type": "text", "text": prompt}]}],
    )

    def run():
        first = True
        with client.beta.messages.stream(**params, **({"speed": "fast"} if fast else {})) as stream:
            for event in stream:
                if first:  # first event = the request is accepted and the sources are being cached
                    first = False
                    if on_start:
                        on_start()
                if on_delta and event.type == "text":
                    on_delta(len(event.text))
            return stream.get_final_message()

    # A rate limit is waited out at the same speed: switching speed would throw away the cached sources and
    # send them again at full price, which makes the limit worse.
    waited = BUCKET.take(reserve) if reserve else 0
    if waited > 2 and on_wait:
        on_wait(label, waited, 0)
    attempt = 0
    while True:
        try:
            msg = run()
            break
        except anthropic.RateLimitError as e:
            attempt += 1
            if attempt > 12:
                raise
            try:
                wait = min(90.0, float(e.response.headers.get("retry-after", "")))
            except (TypeError, ValueError):
                wait = min(60.0, 15.0 * attempt)
            wait = max(wait, 5.0)
            if on_wait:
                on_wait(label, wait, attempt)
            time.sleep(wait)
    if msg.stop_reason == "refusal":
        raise RuntimeError(f"{label}: the model declined the request")
    if msg.stop_reason == "max_tokens":
        raise RuntimeError(f"{label}: output hit the length limit and was cut off — split the booklet")
    u = msg.usage
    cached = u.cache_read_input_tokens or 0
    total_in = u.input_tokens + cached + (u.cache_creation_input_tokens or 0)
    return "".join(b.text for b in msg.content if b.type == "text"), total_in, u.output_tokens, cached


def check_json(value, schema: dict, path: str = "$") -> None:
    """Minimal JSON Schema check (object/array/string/integer/enum/required) — raises ValueError with the path."""
    kind = schema.get("type")
    if kind == "object":
        if not isinstance(value, dict):
            raise ValueError(f"{path} must be an object")
        for key in schema.get("required", []):
            if key not in value:
                raise ValueError(f"{path}.{key} is missing")
        for key, sub in schema.get("properties", {}).items():
            if key in value:
                check_json(value[key], sub, f"{path}.{key}")
    elif kind == "array":
        if not isinstance(value, list):
            raise ValueError(f"{path} must be an array")
        for i, item in enumerate(value):
            check_json(item, schema.get("items", {}), f"{path}[{i}]")
    elif kind == "string":
        if not isinstance(value, str):
            raise ValueError(f"{path} must be a string")
        if "enum" in schema and value not in schema["enum"]:
            raise ValueError(f"{path} must be one of {schema['enum']}")
    elif kind == "integer" and (not isinstance(value, int) or isinstance(value, bool)):
        raise ValueError(f"{path} must be an integer")


def ask_json(engine, docs: list[dict], prompt: str, label: str, schema: dict,
             fast: bool = True, effort: str = "low", on_start=None, **hooks) -> tuple[dict, int, int, int]:
    """A JSON answer checked against `schema`, with one retry. The schema is stated in the prompt instead of
    `output_config.format`: a request with a format does not share the cached sources with the other requests."""
    full = (f"{prompt}\n\nReturn only one JSON object that validates against this JSON Schema — no text before or "
            f"after it and no code fence:\n{json.dumps(schema, ensure_ascii=False)}")
    tin = tout = cached = 0
    for _ in range(2):
        text, a, b, c = engine.ask(docs, full, label, fast, effort, on_start=on_start, **hooks)
        tin, tout, cached = tin + a, tout + b, cached + c
        try:
            data = json.loads(text[text.index("{"):text.rindex("}") + 1])
            check_json(data, schema)
            return data, tin, tout, cached
        except ValueError as e:
            error = e
            full += f"\n\nYour previous reply was not usable ({e}). Return the JSON object only."
    raise RuntimeError(f"{label}: the model did not return valid JSON ({error})")

