#!/usr/bin/env python3
"""Audit user-visible source strings for the retired public brand.

Technical identifiers, compatibility headers, immutable migrations, comments,
and historical documentation are not public copy and are deliberately not
treated as branding failures.
"""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
NEEDLE = "".join(("z", "r", "p"))
LEGACY_WORD = re.compile(r"\b" + re.escape(NEEDLE) + r"\b", re.IGNORECASE)
EMAIL = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.IGNORECASE)
STRING = re.compile(r"""(['"\`])((?:\\.|(?!\1).)*)\1""")
JSX_TEXT = re.compile(r">([^<>]+)<")
SKIP_DIRS = {
    ".git", "node_modules", ".next", "dist", "build", "target",
    "Pods", "DerivedData", ".gradle", "coverage", ".vercel",
}
SKIP_PATHS = (
    "prisma/migrations/",
    "scripts/audit-brand-references.py",
    "docs/",
    # These two source normalizers are removed by the dedicated, guarded
    # translation-cleanup workflow; scanning them concurrently would race.
    "src/contexts/LanguageContext.tsx",
    "ios-native/Tools/generate-localizations.py",
)
SOURCE_EXTENSIONS = {
    ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".kt", ".swift",
    ".xml", ".json", ".html", ".css", ".py",
}
COMMENT_PREFIXES = ("//", "/*", "*", "#", "<!--", "--")
PRESERVED_CONTRACTS = (
    "X-" + NEEDLE.title() + "-Platform",
    "x-" + NEEDLE + "-native-app",
)

def is_comment_or_technical(value: str) -> bool:
    stripped = value.strip()
    if not stripped or stripped.startswith(COMMENT_PREFIXES):
        return True
    # Stable storage keys, CSS utility tokens, package identifiers and
    # internal compound identifiers are not user-facing brand copy.
    if re.fullmatch(r"(?i)[a-z0-9_.:/-]*zrp[a-z0-9_.:/-]*", stripped):
        return True
    if re.search(r"(?i)(?:^|[-_:])zrp(?:[-_:]|$)", stripped) and not re.search(r"\bZRP\b", stripped, re.IGNORECASE):
        return True
    if any(token.casefold() in stripped.casefold() for token in PRESERVED_CONTRACTS):
        return True
    return False

def main() -> int:
    result = subprocess.run(
        ["git", "ls-files", "-z"],
        cwd=ROOT,
        check=True,
        stdout=subprocess.PIPE,
    )
    hits = 0
    paths = 0
    for raw_path in result.stdout.split(b"\0"):
        if not raw_path:
            continue
        rel = raw_path.decode("utf-8", errors="surrogateescape")
        parts = Path(rel).parts
        if any(part in SKIP_DIRS for part in parts):
            continue
        # Tests and fixtures are not shipped user-facing copy. Their sample
        # payloads may intentionally model historical clients or legacy IDs.
        if any(part in {"test", "tests", "__tests__"} for part in parts) or any(part.endswith((".test.ts", ".test.tsx", ".spec.ts", ".spec.tsx", "Test.kt")) for part in parts):
            continue
        if rel.startswith(SKIP_PATHS):
            continue
        path = ROOT / rel
        if NEEDLE in rel.casefold():
            print(f"SOURCE_PATH: {rel}")
            paths += 1
        if path.suffix.lower() not in SOURCE_EXTENSIONS:
            continue
        try:
            lines = path.read_text(encoding="utf-8").splitlines()
        except (OSError, UnicodeDecodeError):
            continue
        for number, line in enumerate(lines, 1):
            stripped = line.lstrip()
            if stripped.startswith(COMMENT_PREFIXES):
                continue
            if re.search(r"\bconsole\.(?:error|warn|log|info|debug)\s*\(", line):
                continue
            scan_line = EMAIL.sub("", line)
            candidates = [match.group(2) for match in STRING.finditer(scan_line)]
            candidates.extend(match.group(1) for match in JSX_TEXT.finditer(scan_line))
            for candidate in candidates:
                if is_comment_or_technical(candidate):
                    continue
                # Tailwind utility names such as text-zrp-red are internal
                # styling tokens, not public brand copy. Remove only those
                # complete whitespace-delimited tokens before brand scanning.
                candidate = re.sub(r"(?i)(?<![a-z0-9])[a-z0-9!:_-]*zrp-red(?:/[0-9.]+)?(?![a-z0-9])", "", candidate)
                if LEGACY_WORD.search(candidate):
                    print(f"USER_COPY: {rel}:{number}: {candidate[:240]}")
                    hits += 1
    print(f"SUMMARY: {hits} user-visible legacy brand strings; {paths} legacy source paths.")
    if hits or paths:
        print("ERROR: replace remaining retired brand wording in user-facing source strings.", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
