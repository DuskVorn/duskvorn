#!/usr/bin/env python3
"""Fail on legacy brand references outside immutable or normalized catalogs.

Prisma migration history is immutable. The web translation catalog and the
iOS extra-string catalog intentionally retain old source wording for
backward-compatible keys, but their respective runtime/generator normalizers
ensure that wording is never displayed. Technical request headers are kept
until the backend compatibility contract is explicitly retired.
"""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
NEEDLE = "".join(("z", "r", "p"))
LEGACY_WORD = re.compile(r"\\b" + NEEDLE + r"\\b", re.IGNORECASE)
SKIP = {
    ".git", "node_modules", ".next", "dist", "build", "target",
    "Pods", "DerivedData", ".gradle", "coverage", ".vercel",
}
# These catalogs are normalized before rendering. Their internal translation
# keys are stable identifiers, not user-visible brand copy.
NORMALIZED_CATALOGS = {
    "src/lib/translations.ts",
    "ios-native/Tools/ios-extra-strings.json",
    "src/contexts/LanguageContext.tsx",
    "ios-native/Tools/generate-localizations.py",
}
# Backend contract names are intentionally retained pending explicit backend
# compatibility verification. Do not broaden this allowlist.
PRESERVED_CONTRACTS = (
    "X-Zrp-Platform",
    "x-zrp-native-app",
)
source_hits = 0
source_path_hits = 0
historical_hits = 0
historical_path_hits = 0
normalized_catalog_hits = 0
preserved_contract_hits = 0

result = subprocess.run(
    ["git", "ls-files", "-z"],
    cwd=ROOT,
    check=True,
    stdout=subprocess.PIPE,
)
tracked_paths = (item for item in result.stdout.split(b"\\0") if item)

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

    if historical:
        category = "HISTORICAL_MIGRATION"
    elif rel in NORMALIZED_CATALOGS:
        category = "NORMALIZED_CATALOG"
    else:
        category = "SOURCE"

    try:
        with path.open("r", encoding="utf-8", errors="strict") as handle:
            for number, line in enumerate(handle, 1):
                if "\\x00" in line:
                    break
                if not LEGACY_WORD.search(line):
                    continue

                if historical:
                    print(f"{category}: {rel}:{number}: {line[:300]}")
                    historical_hits += 1
                    continue

                if rel in NORMALIZED_CATALOGS:
                    normalized_catalog_hits += 1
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
    f"{normalized_catalog_hits} normalized catalog hits; "
    f"{preserved_contract_hits} preserved API contract hits."
)
if source_hits or source_path_hits:
    print(
        "ERROR: legacy brand references remain outside immutable migrations, "
        "normalized catalogs, and explicitly preserved API contracts.",
        file=sys.stderr,
    )
    sys.exit(1)
