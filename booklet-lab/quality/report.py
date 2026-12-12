"""One table per tender: which quality checks fail, grouped by where the problem is.

    uv run --group dev python quality/report.py            # runs the suite, prints Markdown
    uv run --group dev python quality/report.py -o out.md  # also writes it to a file
"""
import argparse
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent
GROUPS = {"test_01": "Booklet (Etimad's own documents)", "test_02": "Lab: bill of quantities",
          "test_03": "Lab: specifications & scope PDFs", "test_04": "Smart fill (Tanfeeth)",
          "test_05": "Generated booklet vs Etimad's page"}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("-o", "--out")
    args = ap.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        xml = Path(tmp) / "r.xml"
        subprocess.run([sys.executable, "-m", "pytest", str(HERE), "-q", "-p", "no:cacheprovider", f"--junitxml={xml}"],
                       cwd=HERE.parent, capture_output=True)
        root = ET.parse(xml).getroot()
    table = defaultdict(lambda: defaultdict(lambda: [0, 0, []]))   # tender → group → [passed, failed, msgs]
    for tc in root.iter("testcase"):
        file = tc.get("classname", "").split(".")[-1]
        group = next((g for k, g in GROUPS.items() if file.startswith(k)), None)
        m = re.search(r"\[(\d{12})", tc.get("name", ""))
        if not group or not m or tc.find("skipped") is not None:
            continue
        cell = table[m.group(1)][group]
        fail = tc.find("failure")
        if fail is None:
            cell[0] += 1
        else:
            cell[1] += 1
            msg = (fail.get("message") or "").splitlines()[0].replace("AssertionError: ", "")
            test = tc.get("name", "").split("[")[0]
            cell[2].append(f"`{test}` — {msg[:220]}")
    lines = ["# Booklet quality report", ""]
    lines += ["| Tender | " + " | ".join(GROUPS.values()) + " |", "|---|" + "---|" * len(GROUPS)]
    for ref in sorted(table):
        lines.append(f"| {ref} | " + " | ".join(
            f"{table[ref][g][0]} ok / **{table[ref][g][1]} fail**" if table[ref][g][1] else f"{table[ref][g][0]} ok"
            for g in GROUPS.values()) + " |")
    for ref in sorted(table):
        lines += ["", f"## {ref}"]
        for g in GROUPS.values():
            if table[ref][g][2]:
                lines += ["", f"**{g}**", ""] + [f"- {x}" for x in table[ref][g][2]]
    text = "\n".join(lines) + "\n"
    print(text)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
