#!/usr/bin/env python3
"""Validate the canonical 49-language translation catalog.

The one-time migration of retired naming has already been completed. This
script is intentionally a validator only: it never rewrites user copy,
translation keys, persisted identifiers, or migration metadata.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src" / "lib" / "translations.ts"
LANGUAGE_BLOCK = re.compile(r"^  ([a-z]{2}): \{$", re.MULTILINE)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.parse_args()

    if not CATALOG.is_file():
        print(f"error: translation catalog not found: {CATALOG}", file=sys.stderr)
        return 1

    source = CATALOG.read_text(encoding="utf-8")
    languages = LANGUAGE_BLOCK.findall(source)
    if len(languages) != 49:
        print(
            f"error: expected 49 language blocks, found {len(languages)}",
            file=sys.stderr,
        )
        return 1
    if len(set(languages)) != len(languages):
        print("error: duplicate language blocks found", file=sys.stderr)
        return 1

    print(f"Validated canonical translation catalog: {len(languages)} languages.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
