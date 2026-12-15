#!/usr/bin/env python3
"""Rewrite legacy public-brand wording in translation values only.

Translation keys, locale identifiers, placeholders, operational email
addresses, and technical identifiers are deliberately protected.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src" / "lib" / "translations.ts"

# These are data/contract tokens, not public brand copy.
PROTECTED = re.compile(
    r"\{[^{}]*\}"                                  # interpolation placeholders
    r"|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}"      # email addresses
    r"|(?<![A-Z0-9_])(?:X-Zrp-Platform|x-zrp-native-app)(?![A-Z0-9_])",
    re.IGNORECASE,
)

VALUE_LINE = re.compile(
    r'^(?P<prefix>\s*"[^"]+"\s*:\s*")'
    r'(?P<value>(?:[^"\\]|\\.)*)'
    r'(?P<suffix>"\s*,?\s*(?://.*)?\s*)$',
    re.MULTILINE,
)

URL = re.compile(r"(?i)https?://(?:www\.)?zrp\.one")
BARE_DOMAIN = re.compile(r"(?i)(?<![A-Z0-9._%+@-])(?:www\.)?zrp\.one(?=/|\b)")
BRAND = re.compile(r"(?i)(?<![A-Z0-9._%+@-])zrp(?![A-Z0-9._%+@-])")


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


def transform(source: str) -> tuple[str, dict[str, int], int]:
    # Restrict edits to string-valued properties in the locale dictionaries.
    start = source.find("export const translations")
    if start < 0:
        raise ValueError("export const translations declaration not found")
    object_start = source.find("{", start)
    export_end = source.find("\nexport type { TranslationKey }", object_start)
    if object_start < 0 or export_end < 0:
        raise ValueError("translation object boundaries could not be located")
    region = source[object_start:export_end]
    locale_codes = re.findall(r"^  ([a-z]{2}): \\{$", region, re.MULTILINE)
    if len(locale_codes) != 49 or len(set(locale_codes)) != 49:
        raise ValueError(
            f"expected exactly 49 unique locale dictionaries; found {len(locale_codes)}"
        )
    totals = {"urls": 0, "domains": 0, "brand_words": 0}
    values_seen = 0

    def replace_line(match: re.Match[str]) -> str:
        nonlocal values_seen
        values_seen += 1
        value, counts = normalize_value(match.group("value"))
        for key, count in counts.items():
            totals[key] += count
        return match.group("prefix") + value + match.group("suffix")

    cleaned = VALUE_LINE.sub(replace_line, region)
    return source[:object_start] + cleaned + source[export_end:], totals, values_seen


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail if legacy public-brand copy remains")
    args = parser.parse_args()

    source = CATALOG.read_text(encoding="utf-8")
    cleaned, counts, values_seen = transform(source)
    if args.check:
        if cleaned != source:
            print("ERROR: translation source still contains legacy public-brand wording; run this script.")
            return 1
        print(f"OK: checked {values_seen} translation values; no eligible legacy brand wording remains.")
        return 0

    if cleaned == source:
        print(f"No changes needed across {values_seen} translation values.")
        return 0

    CATALOG.write_text(cleaned, encoding="utf-8")
    total = sum(counts.values())
    print(
        f"Updated {total} occurrences across {values_seen} translation values "
        f"(URLs={counts['urls']}, domains={counts['domains']}, brand_words={counts['brand_words']})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
