#!/usr/bin/env python3
"""Report legacy brand tokens in tracked repository files.

Historical Prisma migration identifiers are reported separately. They must
not be renamed because applied migration names are part of Prisma's history.
"""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
NEEDLE = "".join(("z", "r", "p"))
SKIP = {
    ".git", "node_modules", ".next", "dist", "build", "target",
    "Pods", "DerivedData", ".gradle", "coverage", ".vercel",
}
hits = 0
path_hits = 0

# Use Git's tracked-file list: this avoids walking dependency trees, build
# outputs, caches, and untracked generated files in the CI workspace.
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
    if NEEDLE in rel.casefold():
        print(f"PATH: {rel}")
        path_hits += 1

    category = (
        "HISTORICAL_MIGRATION"
        if rel.startswith("prisma/migrations/")
        else "SOURCE"
    )
    try:
        # Stream text line-by-line so large assets cannot exhaust runner memory.
        with path.open("r", encoding="utf-8", errors="strict") as handle:
            for number, line in enumerate(handle, 1):
                if "\x00" in line:
                    break
                if NEEDLE in line.casefold():
                    print(f"{category}: {rel}:{number}: {line[:300]}")
                    hits += 1
    except (OSError, UnicodeDecodeError):
        # Binary assets and unreadable files are not source-text evidence.
        continue

print(f"SUMMARY: {hits} text-line hits; {path_hits} path-name hits.")
