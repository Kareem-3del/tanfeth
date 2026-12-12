"""Settings in one place. Everything can be overridden from the environment."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]   # booklet-lab/
REPO = ROOT.parent                           # the tanfeeth meta-repo
DATA = Path(os.environ.get("BOOKLET_LAB_DATA", ROOT / "data"))
RUNS = DATA / "runs"                         # one folder per run: sources, deliverables, run record
WEB = Path(__file__).parent / "web"
PORT = int(os.environ.get("BOOKLET_LAB_PORT", "8765"))
HOST = os.environ.get("BOOKLET_LAB_HOST", "127.0.0.1")   # the server image sets 0.0.0.0; access control is the proxy's job

MODEL = "claude-fable-5-2"
ITPM = int(os.environ.get("CLAUDE_ITPM", "450000"))                     # input tokens per minute we allow ourselves
MAX_SOURCE_TOKENS = int(os.environ.get("MAX_SOURCE_TOKENS", "400000"))  # per tender: one request must fit a minute's allowance
OPENAI_SOURCE_TOKENS = int(os.environ.get("OPENAI_SOURCE_TOKENS", "250000"))  # gpt-5 takes 272,000 input tokens per request
MAX_FILE_BYTES = 22_000_000                  # one PDF: larger cannot be token-counted in a single request
MAX_UNZIPPED = 600_000_000
TANFEETH_WEB_URL = os.environ.get("TANFEETH_WEB_URL", "").rstrip("/")   # the portal that shows a kept draft; empty = no link
# Tender categories offered first; a run may carry any other text when none of these says exactly what it is.
CATEGORIES = ["نظافة المدن", "التشغيل والصيانة", "الإنشاءات والمباني", "الطرق والجسور", "تقنية المعلومات والاتصالات", "التوريدات",
              "الخدمات الاستشارية", "الإعاشة والتغذية", "الأمن والحراسة", "النقل", "الخدمات والمستلزمات الطبية", "التشجير والحدائق",
              "المياه والصرف الصحي", "الكهرباء والطاقة"]
MAX_UPLOAD_BYTES = 500_000_000               # an archive sent in pieces
SLOTS = int(os.environ.get("BOOKLET_LAB_SLOTS", "3"))                   # tenders processed at once

# USD per million tokens, used only for the cost estimate shown in the lab
PRICE = {"input": 8.0, "cache_read": 0.20, "output": 40.0, "fast_multiplier": 2.0}

FONTS = Path(os.environ.get("BOOKLET_LAB_FONTS", REPO / "docs" / "commercial" / "fonts"))
GUIDE = Path(os.environ.get("BOOKLET_LAB_GUIDE", REPO / "backend" / "src" / "modules" / "competitions" / "domain" / "smart-fill-field-guide.ts"))
CHROME_NO_SANDBOX = os.environ.get("BOOKLET_LAB_CHROME_NO_SANDBOX") == "1"   # needed when Chrome runs inside a container
CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome", "chromium", "chromium-browser",
]

# the Etimad browser extension offered for download in the lab (built into the bundle by deploy/deploy.sh)
EXTENSION_ZIP = Path(os.environ.get("BOOKLET_LAB_EXTENSION", ROOT / "extension" / "etimad-collector.zip"))

# Bumped whenever the readers or the reconciliation change what a run produces: an earlier run of the same archive
# is then not offered as "already done".
ENGINE = "2026-11-22"
