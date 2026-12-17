#!/usr/bin/env python3
"""Fail on retired public-brand references outside immutable migrations/contracts."""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
NEEDLE = "".join(("z", "r", "p"))
LEGACY_WORD = re.compile(r"\b" + re.escape(NEEDLE) + r"\b", re.IGNORECASE)
EMAIL = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.IGNORECASE)
SKIP = {
    ".git", "node_modules", ".next", "dist", "build", "target",
    "Pods", "DerivedData", ".gradle", "coverage", ".vercel",
}
# Preserve these exact backend compatibility headers until the backend
# contract is explicitly retired and verified across all native clients.
PRESERVED_CONTRACTS = (
    "X-" + NEEDLE.title() + "-Platform",
    "x-" + NEEDLE + "-native-app",
)

source_hits = 0
source_path_hits = 0
historical_hits = 0
historical_path_hits = 0
preserved_contract_hits = 0
preserved_email_hits = 0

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

    try:
        with path.open("r", encoding="utf-8", errors="strict") as handle:
            for number, line in enumerate(handle, 1):
                if "\x00" in line:
                    break
                scan_line = EMAIL.sub("", line)
                if EMAIL.search(line):
                    preserved_email_hits += 1
                if not LEGACY_WORD.search(scan_line):
                    continue

                if historical:
                    print(f"HISTORICAL_MIGRATION: {rel}:{number}: {line[:300]}")
                    historical_hits += 1
                    continue

                if any(token.casefold() in line.casefold() for token in PRESERVED_CONTRACTS):
                    print(f"PRESERVED_CONTRACT: {rel}:{number}: backend contract retained")
                    preserved_contract_hits += 1
                    continue

                print(f"SOURCE: {rel}:{number}: {line[:300]}")
                source_hits += 1
    except (OSError, UnicodeDecodeError):
        continue

print(
    "SUMMARY: "
    f"{source_hits} source text hits; {source_path_hits} source path hits; "
    f"{historical_hits} preserved migration text hits; "
    f"{historical_path_hits} preserved migration path hits; "
    f"{preserved_contract_hits} preserved API contract hits; "
    f"{preserved_email_hits} lines with preserved email addresses."
)
if source_hits or source_path_hits:
    print(
        "ERROR: retired public-brand references remain outside immutable migrations "
        "and explicitly preserved API contracts.",
        file=sys.stderr,
    )
    sys.exit(1)
