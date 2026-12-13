#!/usr/bin/env python3
"""Report every remaining legacy brand token in tracked working-tree files.

This is intentionally report-only during the cutover. Historical Prisma
migration identifiers are classified separately because renaming applied
migration history can make Prisma re-run or lose track of migrations.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NEEDLE = "".join(("z", "r", "p"))
SKIP = {
    ".git", "node_modules", ".next", "dist", "build", "target",
    "Pods", "DerivedData", ".gradle", "coverage", ".vercel",
}
hits = 0
path_hits = 0

import os

for current_root, directories, filenames in os.walk(ROOT, topdown=True):
    # Prune excluded directories before os.walk descends into them.
    directories[:] = sorted(name for name in directories if name not in SKIP)

    for filename in sorted(filenames):
        path = Path(current_root) / filename
        rel = path.relative_to(ROOT).as_posix()
        if NEEDLE in rel.casefold():
            print(f"PATH: {rel}")
            path_hits += 1
        try:
            raw = path.read_bytes()
            if b"\\x00" in raw:
                continue
            content = raw.decode("utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        category = "HISTORICAL_MIGRATION" if rel.startswith("prisma/migrations/") else "SOURCE"
        for number, line in enumerate(content.splitlines(), 1):
            if NEEDLE in line.casefold():
                print(f"{category}: {rel}:{number}: {line[:300]}")
                hits += 1

print(f"SUMMARY: {hits} text-line hits; {path_hits} path-name hits.")
