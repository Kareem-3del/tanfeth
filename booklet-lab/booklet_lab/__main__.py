"""Command line:  python -m booklet_lab serve            start the lab UI
                  python -m booklet_lab split <file> [-o dir]   split one booklet from the terminal"""
import argparse
import sys
from pathlib import Path

from . import engines, extract, server, settings, sources


def split(args: argparse.Namespace) -> None:
    src: Path = args.booklet
    if not src.exists():
        sys.exit(f"File not found: {src}")
    out_dir = args.out or src.parent / f"{src.stem}-outputs"
    engine = engines.make(settings.roles()["extract"])
    kept, skipped, tokens, _ = sources.select_sources(engine, [src])
    for item in skipped:
        print(f"Skipped: {item}", file=sys.stderr)
    file_ids = engine.upload([p for p in kept if p.suffix.lower() == ".pdf"])
    try:
        boq, files = extract.process(kept, out_dir, engine, effort=args.effort, tokens=tokens, file_ids=file_ids,
                                     log=lambda stage, msg: print(f"{stage:<11}{msg}", file=sys.stderr))
    finally:
        engine.delete(file_ids)
    print(f"\nBoQ: {len(boq['items'])} line items")
    for p in files:
        print(p)


def main() -> None:
    parser = argparse.ArgumentParser(prog="booklet-lab", description="Etimad tender booklet lab")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("serve", help="start the lab UI on localhost")
    one = sub.add_parser("split", help="split one booklet into BoQ Excel + specifications PDF + scope PDF")
    one.add_argument("booklet", type=Path)
    one.add_argument("-o", "--out", type=Path)
    one.add_argument("--effort", choices=["low", "medium", "high"], default="medium")
    args = parser.parse_args()
    try:
        server.serve() if args.command == "serve" else split(args)
    except Exception as e:  # noqa: BLE001 — a readable reason instead of a traceback
        sys.exit(engines.explain(e))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
