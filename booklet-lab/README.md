# Booklet Lab

Takes Etimad tender booklets — a single file, or an archive with one folder per tender — and for each tender:

1. extracts the **bill of quantities** (Excel), the **specifications and conditions** (PDF) and the **scope of work** (PDF);
2. **audits** the bill of quantities line by line with a second, independent read of the source;
3. sends the result to **Tanfeeth's smart fill** (`POST /competitions/:id/generate-from-brief`);
4. **scores** what smart fill proposed against the source booklet and Tanfeeth's filling instructions, and
   recommends corrections the reviewer can accept one by one, all at once, or automatically.

By default everything runs on `claude-fable-5-2` through the Claude API; either role can be moved to OpenAI.

## Run it

```bash
./run.sh                      # http://localhost:8765
```

`run.sh` reads the Claude API key from the macOS Keychain (`security find-generic-password -a anthropic -s anthropic-api-key -w`)
unless `ANTHROPIC_API_KEY` is already set. Google Chrome must be installed: the PDFs are typeset with it.

From the terminal, without the UI:

```bash
ANTHROPIC_API_KEY=... uv run --no-dev python -m booklet_lab split booklet.pdf -o out/
```

The interface is a React + Material UI app in `frontend/`. Its build is checked in under `booklet_lab/web/`, so
`./run.sh` needs no Node. After changing anything in `frontend/src`:

```bash
cd frontend && npm install && npm run build      # writes booklet_lab/web/
npm run dev                                      # or: live reload on :5173, proxied to the server on :8765
```

Tests (no network, no API key needed):

```bash
uv run --group dev pytest
```

## Settings (environment)

| Variable | Default | Meaning |
|---|---|---|
| `ANTHROPIC_API_KEY` | from Keychain | Claude API key |
| `TANFEETH_API_URL` | `http://localhost:3100/api` | Tanfeeth API that receives the smart-fill hand-off |
| `TANFEETH_EMAIL`, `TANFEETH_PASSWORD` | local dev admin | account used for the hand-off |
| `CLAUDE_ITPM` | `450000` | input tokens per minute the lab allows itself (set it just under the organisation's limit) |
| `MAX_SOURCE_TOKENS` | `400000` | token budget per tender; lower-priority files beyond it are left out and listed |
| `OPENAI_SOURCE_TOKENS` | `250000` | first cut of the per-tender budget on OpenAI; the lab then asks the model whether the set fits and drops the least important file until it does (PDF pages also go in as images, which the token count does not show) |
| `BOOKLET_LAB_SLOTS` | `3` | tenders processed at the same time |
| `BOOKLET_LAB_PORT` | `8765` | UI port (localhost only) |
| `BOOKLET_LAB_DATA` | `./data` | where runs are stored |

## Layout

```
booklet_lab/
  config.py     settings
  settings.py   provider keys (Keychain) and the role assignment
  engines.py    Claude and OpenAI behind one interface
  claude.py     the Claude request function: streaming, shared system prompt, token bucket, rate-limit waits, JSON checks
  sources.py    archives, file priority, token measurement, Files API upload, content blocks
  extract.py    prompts and the three extraction requests
  render.py     BoQ workbook, PDFs, generated-booklet page
  review.py     BoQ audit, fidelity review and its rubric, word-for-word string checks
  tanfeeth.py   Tanfeeth API client (login, draft competition, smart fill)
  pipeline.py   a run from intake to review; saved runs; retry; totals and CSV export
  server.py     HTTP API + static UI
  web/          the built UI (do not edit — build it from frontend/)
frontend/       React + Material UI source: pages (Overview, NewRun, Run, Compare), the pipeline diagram, the terminal panel
tests/          unit tests
data/runs/<id>/ sources, deliverables, result.json, audit.json, smartfill.json, final.json, run.json
```

## How the score is computed

The reviewer reads the **original source files**, not our extraction. Every smart-fill field gets one verdict:
faithful 100, partial 60, generic 25, contradicts 0. Fields the booklet does not cover are left out. The fields
average counts for 75% and the BoQ audit accuracy for 25%; the arithmetic is in `review.py`, not in the model.
When changes are accepted and the result is judged again, the later rounds grade corrections the reviewer itself
proposed — the first-round number is the measure of smart fill.

## Engines: Claude or OpenAI

The **Engines** page assigns a provider and model to each of two roles — *Extraction* (the three extraction
requests) and *Audit and review* (the BoQ audit and the fidelity review) — and stores the API keys. Keys go to the
macOS Keychain (`anthropic-api-key` / `openai-api-key`) or come from `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`; they are
never written to a file. Putting the review on a different provider from the extraction gives the score an
independent judge. A run keeps the assignment it was started with.

`engines.py` holds the two implementations behind one interface (package files, count tokens, upload PDFs, one
streamed request). OpenAI uses the Responses API; fast mode and the cost estimate apply to Claude only.

## The terminal panel

“Open terminal” in the top bar opens a panel that shows the machinery in characters, scoped to the run on screen:
`anatomy` (the parameters and parts of every request, the five requests of a run, the rubric, the limits),
`relations` (what reads what, as a matrix and as a drawing), `similarity` (how far each smart-fill field was from
the recommended text, extraction vs. source, verdict agreement between tenders), `tokens` (per request, cache
share, cost arithmetic, source files by size), `ps` (runs and the rate limiter) and `tail` (the audit log).

## Server deployment

`./deploy/deploy.sh` bundles the app (with the fonts and the current filling guide from backend `origin/staging`),
copies it to the `tanfeeth` server and rebuilds the container `tanfeeth-lab` (compose file
`/opt/tanfeeth/docker-compose.lab.yml`, data in the `lab-data` volume, environment in `/opt/tanfeeth/.env.lab`).
The container publishes no port: the edge proxy serves it at `scan.tanfeeth.sa` behind a password
(`nginx/conf.d/tanfeeth-lab-sa.conf`, `lab.htpasswd`). On the server there is no Keychain, so keys come from
`.env.lab` or, when saved in the UI, from `/data/keys.json` (readable by the service user only).

## The Etimad extension

The lab's **Etimad extension** page offers the Chrome extension that sends tenders here from inside Etimad
(`GET /extension/etimad-collector.zip`, version read from its manifest). `deploy.sh` packs it from
`~/ext-morajaa/etimad-collector` (override with `ETIMAD_EXTENSION_DIR`), so a deploy always publishes the current build.
The extension uses `POST /api/lookup` (which tenders the lab already has), `GET /api/brief/<id>` (a run in short),
`POST /api/chunk/<upload-id>` + `X-Upload-Id` on `/api/split` (an archive in pieces), `X-Tender-Key` (Etimad's own id of
the tender) and `X-Keep-Draft` (leave the draft competition in Tanfeeth; nothing is written into it).

## Things worth knowing

- **Nothing is written to a Tanfeeth competition.** Smart fill returns a proposal; accepted changes go to
  `final.json` in the run folder. With "Create a draft competition per tender", an empty draft is created to
  hold the smart-fill call.
- **Requests share one cached copy of the sources.** That only works when system prompt, effort and speed are
  identical across requests, and when no request uses `output_config.format` — which is why JSON schemas are
  stated in the prompt and checked in code (`claude.ask_json`).
- **PDFs go through the Files API.** A large PDF sent inline is rejected by the rate limiter on request size
  alone. Uploaded files are deleted when the run ends.
- **Tender documents are sent to the Claude API.** That is outside the Kingdom; use it on documents where that
  is acceptable (published Etimad tenders are public).
- **Word-for-word string checks only cover HTML and text sources.** For PDF sources the BoQ audit is the check.
