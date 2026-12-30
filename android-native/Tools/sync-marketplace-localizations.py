#!/usr/bin/env python3
"""Sync Android's Marketplace specialist section heading from the iOS 49-locale catalog.

The iOS localization generator is the canonical source for this copy. This
script deliberately fails if any Android locale has no matching iOS string,
so adding a locale or changing the key cannot silently fall back to English.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2]
ANDROID_RES = ROOT / "android-native" / "app" / "src" / "main" / "res"
IOS_RES = ROOT / "ios-native" / "DuskVorn" / "Resources"
KEY = "marketplace.specialist.details"
ANDROID_NAME = "marketplace_specialist_details"
PATTERN = re.compile(r'^"' + re.escape(KEY) + r'"\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)";', re.M)


def decode_strings_value(raw: str) -> str:
    return json.loads('"' + raw + '"')


def main() -> int:
    resource_dirs = [ANDROID_RES / "values"] + sorted(
        p for p in ANDROID_RES.glob("values-*") if p.is_dir()
    )
    failures: list[str] = []
    updated = 0

    for android_dir in resource_dirs:
        locale = "en" if android_dir.name == "values" else android_dir.name.removeprefix("values-")
        ios_file = IOS_RES / f"{locale}.lproj" / "Localizable.strings"
        android_file = android_dir / "strings.xml"
        if not ios_file.is_file() or not android_file.is_file():
            failures.append(f"{locale}: missing iOS catalog or Android strings.xml")
            continue

        match = PATTERN.search(ios_file.read_text(encoding="utf-8"))
        if not match:
            failures.append(f"{locale}: {KEY} missing from generated iOS catalog")
            continue

        value = decode_strings_value(match.group(1))
        xml_value = escape(value, {'"': '&quot;', "'": '&apos;'})
        source = android_file.read_text(encoding="utf-8")
        resource = re.compile(
            r'<string\\s+name="' + re.escape(ANDROID_NAME) + r'"[^>]*>.*?</string>',
            re.S,
        )
        replacement = f'<string name="{ANDROID_NAME}">{xml_value}</string>'
        if resource.search(source):
            new_source = resource.sub(replacement, source, count=1)
        else:
            new_source = source.replace("</resources>", f"    {replacement}\\n</resources>")
        if new_source == source:
            continue
        android_file.write_text(new_source, encoding="utf-8")
        updated += 1

    if failures:
        print("Localization sync failed:", file=sys.stderr)
        for failure in failures:
            print(f"  - {failure}", file=sys.stderr)
        return 1

    print(f"Synchronized {ANDROID_NAME} for {len(resource_dirs)} Android locales; changed {updated} files.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
