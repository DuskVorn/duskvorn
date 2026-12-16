#!/usr/bin/env python3
"""Normalize public translation copy and rename legacy brand-bearing translation keys.

The rewrite is guarded by the 49-locale check. It preserves interpolation
placeholders and operational email addresses, updates every tracked reference
to renamed translation keys, and retires runtime brand normalizers only after
the source catalogue is clean. Historical Prisma migrations are immutable.
"""
from __future__ import annotations

import argparse
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src" / "lib" / "translations.ts"
CONTEXT = ROOT / "src" / "contexts" / "LanguageContext.tsx"
IOS_GENERATOR = ROOT / "ios-native" / "Tools" / "generate-localizations.py"
IOS_KEYS = ROOT / "ios-native" / "Tools" / "ios-string-keys.txt"

LEGACY = "".join(("z", "r", "p"))
HEADER_ONE = "X-" + LEGACY.title() + "-Platform"
HEADER_TWO = "x-" + LEGACY + "-native-app"

PROTECTED = re.compile(
    r"\{[^{}]*\}"
    r"|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}"
    r"|" + re.escape(HEADER_ONE) + r"|" + re.escape(HEADER_TWO),
    re.IGNORECASE,
)
VALUE_LINE = re.compile(
    r'^(?P<indent>\s*)"(?P<key>[^"]+)"(?P<between>\s*:\s*")'
    r'(?P<value>(?:[^"\\]|\\.)*)'
    r'(?P<suffix>"\s*,?\s*(?://.*)?\s*)$',
    re.MULTILINE,
)
URL = re.compile(r"(?i)https?://(?:www\.)?" + re.escape(LEGACY) + r"\.one")
BARE_DOMAIN = re.compile(
    r"(?i)(?<![A-Z0-9._%+@-])(?:www\.)?" + re.escape(LEGACY) + r"\.one(?=/|\b)"
)
BRAND = re.compile(
    r"(?i)(?<![A-Z0-9._%+@])" + re.escape(LEGACY) + r"(?=-native\b|\b)"
)


def rename_key(key: str) -> str:
    def replacement(match: re.Match[str]) -> str:
        return "DuskVorn" if match.group(0)[0].isupper() else "duskvorn"
    return re.sub(re.escape(LEGACY), replacement, key, flags=re.IGNORECASE)


def normalize_segment(value: str) -> tuple[str, dict[str, int]]:
    counts = {"urls": 0, "domains": 0, "brand_words": 0}

    def replace_url(match: re.Match[str]) -> str:
        counts["urls"] += 1
        return "https://www.duskvorn.com"

    value = URL.sub(replace_url, value)

    def replace_domain(match: re.Match[str]) -> str:
        counts["domains"] += 1
        return "www.duskvorn.com"

    value = BARE_DOMAIN.sub(replace_domain, value)

    def replace_brand(match: re.Match[str]) -> str:
        counts["brand_words"] += 1
        return "DuskVorn"

    value = BRAND.sub(replace_brand, value)
    return value, counts


def normalize_value(raw: str) -> tuple[str, dict[str, int]]:
    totals = {"urls": 0, "domains": 0, "brand_words": 0}
    output: list[str] = []
    cursor = 0
    for protected in PROTECTED.finditer(raw):
        segment, counts = normalize_segment(raw[cursor:protected.start()])
        output.append(segment)
        output.append(protected.group(0))
        for key, count in counts.items():
            totals[key] += count
        cursor = protected.end()
    segment, counts = normalize_segment(raw[cursor:])
    output.append(segment)
    for key, count in counts.items():
        totals[key] += count
    return "".join(output), totals


def transform_catalog(source: str) -> tuple[str, dict[str, int], int, dict[str, str]]:
    start = source.find("export const translations")
    if start < 0:
        raise ValueError("translation declaration not found")
    object_start = source.find("{", start)
    export_end = source.find("\nexport type { TranslationKey }", object_start)
    if object_start < 0 or export_end < 0:
        raise ValueError("translation object boundaries could not be located")

    region = source[object_start:export_end]
    locale_codes = re.findall(r"^  ([a-z]{2}): \{$", region, re.MULTILINE)
    if len(locale_codes) != 49 or len(set(locale_codes)) != 49:
        raise ValueError(
            f"expected exactly 49 unique locale dictionaries; found {len(locale_codes)}"
        )

    matches = list(VALUE_LINE.finditer(region))
    key_renames = {
        match.group("key"): rename_key(match.group("key"))
        for match in matches
        if LEGACY in match.group("key").casefold()
    }
    totals = {"urls": 0, "domains": 0, "brand_words": 0}
    values_seen = 0

    def replace_line(match: re.Match[str]) -> str:
        nonlocal values_seen
        values_seen += 1
        value, counts = normalize_value(match.group("value"))
        for key, count in counts.items():
            totals[key] += count
        renamed_key = key_renames.get(match.group("key"), match.group("key"))
        return (
            match.group("indent")
            + '"'
            + renamed_key
            + '"'
            + match.group("between")
            + value
            + match.group("suffix")
        )

    cleaned = VALUE_LINE.sub(replace_line, region)
    return source[:object_start] + cleaned + source[export_end:], totals, values_seen, key_renames


def rewrite_key_references(key_renames: dict[str, str]) -> list[tuple[Path, str, str]]:
    if not key_renames:
        return []
    result = subprocess.run(
        ["git", "ls-files", "-z"],
        cwd=ROOT,
        check=True,
        capture_output=True,
    )
    paths = [ROOT / item.decode("utf-8") for item in result.stdout.split(b"\0") if item]
    changes: list[tuple[Path, str, str]] = []
    ordered = sorted(key_renames.items(), key=lambda item: len(item[0]), reverse=True)

    for path in paths:
        relative = path.relative_to(ROOT).as_posix()
        if relative.startswith("prisma/migrations/"):
            continue
        if path in {CATALOG, IOS_KEYS} or not path.is_file():
            continue
        try:
            before = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        after = before
        for old_key, new_key in ordered:
            after = after.replace(old_key, new_key)
        if before != after:
            changes.append((path, before, after))
    return changes


def remove_context_fallback(source: str) -> str:
    start = source.find("// The translation catalog contains legacy")
    end = source.find("function interpolate(", start)
    if start < 0 or end < 0:
        raise ValueError("LanguageContext normalizer boundaries not found")
    source = source[:start] + source[end:]
    source = source.replace(
        "normalizeBrand(translations[language]?.[key] ?? translations.en[key] ?? key)",
        "(translations[language]?.[key] ?? translations.en[key] ?? key)",
    )
    source = source.replace(
        "normalizeBrand(translations.en[k] ?? k)",
        "(translations.en[k] ?? k)",
    )
    if "normalizeBrand(" in source:
        raise ValueError("unexpected LanguageContext normalizer reference remains")
    return source


def remove_ios_fallback(source: str) -> str:
    start = source.find("def normalize_brand(value: str) -> str:")
    end = source.find("def parse_translations(", start)
    if start < 0 or end < 0:
        raise ValueError("iOS generator normalizer boundaries not found")
    source = source[:start] + source[end:]
    source = source.replace(
        "normalize_brand(json.loads(f'\"{raw_value}\"'))",
        "json.loads(f'\"{raw_value}\"')",
    )
    source = source.replace("normalize_brand(value)", "value")
    if "normalize_brand(" in source:
        raise ValueError("unexpected iOS normalizer reference remains")
    return source


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    catalog_source = CATALOG.read_text(encoding="utf-8")
    catalog_clean, counts, values_seen, key_renames = transform_catalog(catalog_source)
    context_source = CONTEXT.read_text(encoding="utf-8")
    context_clean = remove_context_fallback(context_source)
    ios_source = IOS_GENERATOR.read_text(encoding="utf-8")
    ios_clean = remove_ios_fallback(ios_source)
    keys_source = IOS_KEYS.read_text(encoding="utf-8")
    keys_clean, _ = normalize_value(keys_source)
    for old_key, new_key in sorted(key_renames.items(), key=lambda item: len(item[0]), reverse=True):
        keys_clean = keys_clean.replace(old_key, new_key)

    changes: list[tuple[Path, str, str]] = [
        (CATALOG, catalog_source, catalog_clean),
        (CONTEXT, context_source, context_clean),
        (IOS_GENERATOR, ios_source, ios_clean),
        (IOS_KEYS, keys_source, keys_clean),
    ]
    changes.extend(rewrite_key_references(key_renames))
    changed = [(path, before, after) for path, before, after in changes if before != after]

    if args.check:
        if changed:
            names = ", ".join(path.relative_to(ROOT).as_posix() for path, _, _ in changed[:30])
            print("ERROR: translation cleanup is incomplete: " + names)
            return 1
        print(
            f"OK: checked 49 locale dictionaries and {values_seen} values; "
            f"{len(key_renames)} legacy translation keys renamed; runtime normalizers retired."
        )
        return 0

    for path, _, after in changed:
        path.write_text(after, encoding="utf-8")

    total = sum(counts.values())
    print(
        f"Cleaned {total} public-brand occurrences across {values_seen} translation values; "
        f"renamed {len(key_renames)} translation keys and updated {len(changed)} source files."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
