#!/usr/bin/env python3
"""Fail on every remaining legacy-brand reference in tracked repository files.

DuskVorn is a clean-slate product. No legacy API headers, translation keys,
migration names, package aliases, hostnames, or historical source references
are grandfathered in by this audit. Binary files are ignored.
"""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
NEEDLE = "".join(("z", "r", "p"))
LEGACY_WORD = re.compile(re.escape(NEEDLE), re.IGNORECASE)
SKIP = {
    ".git", "node_modules", ".next", "dist", "build", "target",
    "Pods", "DerivedData", ".gradle", "coverage", ".vercel",
}

result = subprocess.run(
    ["git", "ls-files", "-z"],
    cwd=ROOT,
    check=True,
    stdout=subprocess.PIPE,
)

hits = 0
path_hits = 0
tracked_paths = (item for item in result.stdout.split(b"\\0") if item)

for raw_path in tracked_paths:
    rel = raw_path.decode("utf-8", errors="surrogateescape")
    if any(part in SKIP for part in Path(rel).parts):
        continue

    if NEEDLE in rel.casefold():
        print(f"PATH: {rel}")
        path_hits += 1

    path = ROOT / rel
    try:
        with path.open("r", encoding="utf-8", errors="strict") as handle:
            for number, line in enumerate(handle, 1):
                if "\\x00" in line:
                    break
                if LEGACY_WORD.search(line):
                    print(f"CONTENT: {rel}:{number}: {line[:300].rstrip()}")
                    hits += 1
    except (OSError, UnicodeDecodeError):
        continue

print(f"SUMMARY: {hits} content hits; {path_hits} path hits.")
if hits or path_hits:
    print("ERROR: remove every legacy-brand reference before release.", file=sys.stderr)
    sys.exit(1)
