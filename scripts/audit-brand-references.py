#!/usr/bin/env python3
"""Fail on legacy brand references outside immutable Prisma migration history.

Historical Prisma migration identifiers and their contents are reported but
preserved: renaming applied migration history can desynchronize Prisma.
All other tracked source/path references are a hard CI failure.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
NEEDLE = "".join(("z", "r", "p"))
SKIP = {
    ".git", "node_modules", ".next", "dist", "build", "target",
    "Pods", "DerivedData", ".gradle", "coverage", ".vercel",
}
source_hits = 0
source_path_hits = 0
historical_hits = 0
historical_path_hits = 0

# Scan tracked files only; dependency trees, build outputs, caches, and
# untracked generated files are intentionally outside this repository audit.
result = subprocess.run(
    ["git", "ls-files", "-z"],
    cwd=ROOT,
    check=True,
    stdout=subprocess.PIPE,
)
tracked_paths = (item for item in result.stdout.split(b"\0") if item)

for raw_path in tracked_paths:
    rel = raw_path.decode("utf-8", errors="surrogateescape")
    parts = Path(rel).parts
    if any(part in SKIP for part in parts):
        continue

    path = ROOT / rel
    historical = rel.startswith("prisma/migrations/")
    if NEEDLE in rel.casefold():
        if historical:
            print(f"HISTORICAL_PATH: {rel}")
            historical_path_hits += 1
        else:
            print(f"SOURCE_PATH: {rel}")
            source_path_hits += 1

    category = "HISTORICAL_MIGRATION" if historical else "SOURCE"
    try:
        # Stream line-by-line to avoid loading large tracked assets into memory.
        with path.open("r", encoding="utf-8", errors="strict") as handle:
            for number, line in enumerate(handle, 1):
                if "\x00" in line:
                    break
                if NEEDLE in line.casefold():
                    print(f"{category}: {rel}:{number}: {line[:300]}")
                    if historical:
                        historical_hits += 1
                    else:
                        source_hits += 1
    except (OSError, UnicodeDecodeError):
        # Binary assets and unreadable files are not source-text evidence.
        continue

print(
    "SUMMARY: "
    f"{source_hits} source text hits; {source_path_hits} source path hits; "
    f"{historical_hits} preserved migration text hits; "
    f"{historical_path_hits} preserved migration path hits."
)
if source_hits or source_path_hits:
    print(
        "ERROR: legacy brand references remain outside prisma/migrations/. "
        "Remove or explicitly review them before merging.",
        file=sys.stderr,
    )
    sys.exit(1)
