"""The ground-truth reader lives in the lab now (`booklet_lab.etimad`), which also uses it to take the BoQ straight
from Etimad's page; the quality suite keeps importing it under this name."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from booklet_lab import etimad as _etimad  # noqa: E402

sys.modules[__name__] = _etimad
