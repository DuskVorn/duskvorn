#!/usr/bin/env python3
"""Normalize every translation source before removing runtime brand fallbacks.

Only explicitly mapped legacy translation keys and user-visible legacy source
copy are rewritten. Locale identifiers, translated values, interpolation
placeholders, email addresses, and API contract identifiers are preserved. The runtime
normalizers are removed only after the catalog has passed the 49-locale
guard and has been normalized.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src" / "lib" / "translations.ts"
CONTEXT = ROOT / "src" / "contexts" / "LanguageContext.tsx"
IOS_GENERATOR = ROOT / "ios-native" / "Tools" / "generate-localizations.py"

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
    r'^(?P<prefix>\s*"[^"]+"\s*:\s*")'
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
DUSKVORN_SOCIAL = re.compile(r"(?i)\bDuskVorn\s+Social\b")


# Translation-key renames are explicit so code references, all 49 locale
# dictionaries, and generated iOS resources move together without changing
# translated values or interpolation placeholders.
KEY_RENAMES = {
    "home.trendingOnZrp": "home.trendingOnDuskVorn",
    "home.openZrpMusic": "home.openDuskVornMusic",
    "footer.zrpNews": "footer.duskVornNews",
    "careers.learnAboutZrp": "careers.learnAboutDuskVorn",
    "investors.whatIsZrp.heading": "investors.whatIsDuskVorn.heading",
    "investors.whatIsZrp.p1": "investors.whatIsDuskVorn.p1",
    "investors.whatIsZrp.p2": "investors.whatIsDuskVorn.p2",
    "charity.learnAboutZrp": "charity.learnAboutDuskVorn",
    "faq.ctaAboutZrp": "faq.ctaAboutDuskVorn",
    "faq.whatIsZrp.q": "faq.whatIsDuskVorn.q",
    "faq.whatIsZrp.p1Bold": "faq.whatIsDuskVorn.p1Bold",
    "faq.whatIsZrp.p1": "faq.whatIsDuskVorn.p1",
    "faq.whatIsZrp.p2": "faq.whatIsDuskVorn.p2",
    "faq.whatIsZrp.p3": "faq.whatIsDuskVorn.p3",
    "faq.whatIsZrp.noteBold": "faq.whatIsDuskVorn.noteBold",
    "faq.whatIsZrp.noteText": "faq.whatIsDuskVorn.noteText",
    "faq.web3Zrp.q": "faq.web3DuskVorn.q",
    "faq.web3Zrp.p1": "faq.web3DuskVorn.p1",
    "faq.web3Zrp.p2": "faq.web3DuskVorn.p2",
    "faq.web3Zrp.p3": "faq.web3DuskVorn.p3",
    "faq.web3Zrp.calloutBold": "faq.web3DuskVorn.calloutBold",
    "faq.web3Zrp.calloutText": "faq.web3DuskVorn.calloutText",
    "help.backToZrp": "help.backToDuskVorn",
    "help.corporateAccounts.talkToZrp": "help.corporateAccounts.talkToDuskVorn",
    "profile.milestoneYearsOnZRP": "profile.milestoneYearsOnDuskVorn",
    "ai.chat.suggestionWhatIsZrp": "ai.chat.suggestionWhatIsDuskVorn",
    "trust.statOnZrp": "trust.statOnDuskVorn",
    "trust.categoryZrp": "trust.categoryDuskVorn",
    "trust.categoryZrpDesc": "trust.categoryDuskVornDesc",
    "nav.aboutZrp": "nav.aboutDuskVorn",
}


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
    value = DUSKVORN_SOCIAL.sub("DuskVorn", value)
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


def transform_catalog(source: str) -> tuple[str, dict[str, int], int]:
    start = source.find("export const translations")
    if start < 0:
        raise ValueError("translation declaration not found")
    object_start = source.find("{", start)
    export_end = source.find("\nexport type { TranslationKey }", object_start)
    if object_start < 0 or export_end < 0:
        raise ValueError("translation object boundaries could not be located")

    # Keep the exported TranslationKey union in sync with the 49 locale
    # dictionaries. The union appears before the translations object, so
    # update exactly its first occurrence; the guarded 49-locale pass below
    # handles every dictionary entry.
    type_start = source.find("type TranslationKey =")
    type_end = source.find(";", type_start) if type_start >= 0 else -1
    # Small test fixtures intentionally omit the production-only union; the
    # real catalog must update it, while fixtures still exercise locale guards.
    if type_start >= 0:
        if type_end < 0 or type_start > object_start:
            raise ValueError("TranslationKey type declaration is malformed")
        type_region = source[type_start:type_end]
        for old_key, new_key in KEY_RENAMES.items():
            old_token = f'"{old_key}"'
            new_token = f'"{new_key}"'
            if old_token in type_region:
                if new_token in type_region:
                    raise ValueError(f"{new_key} already exists in TranslationKey; refusing to overwrite")
                type_region = type_region.replace(old_token, new_token)

        # Retired Launchpad/token-detail keys are removed from every locale
        # dictionary below, so they must also be removed from the key union.
        # Otherwise Record<TranslationKey, string> still requires hundreds
        # of keys that the guarded cleanup intentionally deletes.
        type_region, retired_type_keys = re.subn(
            r'\s*\|\s*"[^"\n]*(?:launchpad|faq\.zrpToken|tokenDetail\.)[^"\n]*"',
            "",
            type_region,
            flags=re.IGNORECASE,
        )
        source = source[:type_start] + type_region + source[type_end:]

    # Type-key replacements change the source length; recalculate object
    # boundaries before slicing the locale dictionaries.
    object_start = source.find("{", source.find("export const translations"))
    export_end = source.find("\nexport type { TranslationKey }", object_start)
    if object_start < 0 or export_end < 0:
        raise ValueError("translation object boundaries changed unexpectedly")

    region = source[object_start:export_end]
    locale_codes = re.findall(r"^  ([a-z]{2}): \{$", region, re.MULTILINE)
    if len(locale_codes) != 49 or len(set(locale_codes)) != 49:
        raise ValueError(
            f"expected exactly 49 unique locale dictionaries; found {len(locale_codes)}"
        )

    # Rename active legacy-brand keys in lockstep across the complete locale
    # catalog. Test fixtures may omit these production-only keys; real source
    # entries must exist in all 49 dictionaries or the cleanup fails closed.
    for old_key, new_key in KEY_RENAMES.items():
        old_entry = f'"{old_key}":'
        new_entry = f'"{new_key}":'
        count = region.count(old_entry)
        if count not in (0, 49):
            raise ValueError(
                f"expected {old_key} in all 49 locales or none; found {count}"
            )
        if count == 49:
            if new_entry in region:
                raise ValueError(f"{new_key} already exists; refusing to overwrite")
            region = region.replace(old_entry, new_entry)

    # The profile milestone was already translated in all 49 generated
    # iOS .strings files, but its shared web-catalog entry was missing.
    # Restore it from those committed translations rather than inventing
    # English fallbacks or dropping the native translations during generation.
    milestone_key = "profile.milestoneYearsOnDuskVorn"
    if f'"{milestone_key}":' not in region:
        for code in locale_codes:
            native_file = (
                ROOT / "ios-native" / "DuskVorn" / "Resources"
                / f"{code}.lproj" / "Localizable.strings"
            )
            if not native_file.is_file():
                raise ValueError(
                    f"cannot preserve {code} milestone translation: {native_file} is missing"
                )
            native_source = native_file.read_text(encoding="utf-8")
            native_match = re.search(
                r'^"profile\\.milestoneYearsOnZRP"\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)";',
                native_source,
                re.MULTILINE,
            )
            if not native_match:
                raise ValueError(
                    f"cannot preserve {code} milestone translation: legacy key is missing"
                )
            value = json.loads(f'"{native_match.group(1)}"')
            encoded = json.dumps(value, ensure_ascii=False)
            locale_pattern = re.compile(
                rf'(^  {re.escape(code)}: \\{{\\n)(.*?)(^  \\}},?$)',
                re.MULTILINE | re.DOTALL,
            )
            locale_match = locale_pattern.search(region)
            if not locale_match:
                raise ValueError(f"could not locate {code} locale block")
            locale_body = locale_match.group(2)
            if f'"{milestone_key}":' in locale_body:
                continue
            charity_line = re.search(
                r'^([ \\t]*)"profile\\.charityNote":[^\\n]*    # status label still used by announcements is switched to the existing
    # translated adminNewsNetwork.failed key in the two consuming screens.
    region, retired_keys = re.subn(
        r'^[ \t]*"[^"\n]*(?:launchpad|faq\.zrpToken|tokenDetail\.)[^"\n]*"[ \t]*:[ \t]*[^\n]*(?:\n|$)',
        "",
        region,
        flags=re.IGNORECASE | re.MULTILINE,
    )
    if 0 < retired_keys < 49:
        raise ValueError(
            "expected retired token-launch translation keys to cover all locales; "
            f"only {retired_keys} entries were found"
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


def remove_context_fallback(source: str) -> str:
    start = source.find("// The translation catalog contains legacy")
    if start < 0 and "normalizeBrand(" not in source:
        return source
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
    if start < 0 and "normalize_brand(" not in source:
        return source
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


SOURCE_EXTENSIONS = {
    ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".kt", ".swift", ".txt",
    ".xml", ".json", ".html", ".css", ".py",
}
SKIP_DIRS = {
    ".git", "node_modules", ".next", "dist", "build", "target", "Pods",
    "DerivedData", ".gradle", "coverage", ".vercel",
}
SKIP_SOURCE_PATHS = {
    "scripts/clean-translation-catalog.py",
    "scripts/audit-brand-references.py",
    "src/lib/translations.ts",
    "src/contexts/LanguageContext.tsx",
    "ios-native/Tools/generate-localizations.py",
}


def clean_legacy_source_references() -> tuple[int, list[tuple[Path, str, str]]]:
    """Rename the retired public brand and CSS token in tracked source copy.

    Dotted package identifiers and email/domain components are protected;
    only explicit legacy app IDs, the old news fixture domain, the old
    app URL and standalone public-brand words are rewritten.
    """
    import subprocess

    tracked = subprocess.run(
        ["git", "ls-files", "-z"], cwd=ROOT, check=True,
        stdout=subprocess.PIPE,
    ).stdout.split(b"\0")
    changed: list[tuple[Path, str, str]] = []
    replacements = 0
    for raw in tracked:
        if not raw:
            continue
        rel = raw.decode("utf-8", errors="surrogateescape")
        if rel in SKIP_SOURCE_PATHS:
            continue
        parts = Path(rel).parts
        if any(part in SKIP_DIRS for part in parts):
            continue
        path = ROOT / rel
        if path.suffix.lower() not in SOURCE_EXTENSIONS:
            continue
        try:
            before = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        after = before
        for old, new in (
            ("one.zrp.social", "one.duskvorn.social"),
            ("zrp-news.invalid", "duskvorn-news.invalid"),
            ("https://zrp.app", "https://www.duskvorn.com"),
            ("one/zrp/social", "com/duskvorn/social"),
            ("zrp-community-", "duskvorn-community-"),
            ("zrp-data-export", "duskvorn-data-export"),
            ("zrp_cov_", "duskvorn_cov_"),
            ("zrp_api_", "duskvorn_api_"),
            ("zrp_e2e_", "duskvorn_e2e_"),
            ("zrp_test_", "duskvorn_test_"),
            ("zrp_prov_", "duskvorn_prov_"),
            ("zrp_pfr_", "duskvorn_pfr_"),
            ("zrp_p_", "duskvorn_p_"),
            ("zrp_cc_", "duskvorn_cc_"),
            ("zrp_ml_", "duskvorn_ml_"),
            ("zrp_img_test_", "duskvorn_img_test_"),
            ("ZRP_DARK_RED", "DUSKVORN_DARK_RED"),
            ("@testable import ZRPSocial", "@testable import DuskVorn"),
            ("ZRPSocial/Models/", "DuskVorn/Models/"),
            ("ZRPSocialApp", "DuskVornApp"),
            ("ZRP_RED", "DUSKVORN_RED"),
            ("what-is-zrp", "what-is-duskvorn"),
            ("trendingOnZrp", "trendingOnDuskVorn"),
            ("openZrpMusic", "openDuskVornMusic"),
            ("zrpNews", "duskVornNews"),
            ("learnAboutZrp", "learnAboutDuskVorn"),
            ("whatIsZrp", "whatIsDuskVorn"),
            ("suggestionWhatIsZrp", "suggestionWhatIsDuskVorn"),
            ("ctaAboutZrp", "ctaAboutDuskVorn"),
            ("web3Zrp", "web3DuskVorn"),
            ("backToZrp", "backToDuskVorn"),
            ("talkToZrp", "talkToDuskVorn"),
            ("milestoneYearsOnZRP", "milestoneYearsOnDuskVorn"),
            ("categoryZrpDesc", "categoryDuskVornDesc"),
            ("categoryZrp", "categoryDuskVorn"),
            ("statOnZrp", "statOnDuskVorn"),
            ("aboutZrp", "aboutDuskVorn"),
        ):
            count = after.count(old)
            if count:
                replacements += count
                after = after.replace(old, new)
        after, count = re.subn(r"(?i)\bzrp-red\b", "duskvorn-red", after)
        replacements += count
        after, count = re.subn(
            r"(?i)(?<![A-Z0-9._%@+-])zrp(?![A-Z0-9._%@+-])",
            "DuskVorn",
            after,
        )
        replacements += count
        after, count = re.subn(r"(?i)\bDuskVorn\s+Social\b", "DuskVorn", after)
        replacements += count
        if after != before:
            changed.append((path, before, after))
    return replacements, changed


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    catalog_source = CATALOG.read_text(encoding="utf-8")
    catalog_clean, counts, values_seen = transform_catalog(catalog_source)
    context_source = CONTEXT.read_text(encoding="utf-8")
    context_clean = remove_context_fallback(context_source)
    ios_source = IOS_GENERATOR.read_text(encoding="utf-8")
    ios_clean = remove_ios_fallback(ios_source)
    source_replacements, source_changes = clean_legacy_source_references()

    changes = (
        (CATALOG, catalog_source, catalog_clean),
        (CONTEXT, context_source, context_clean),
        (IOS_GENERATOR, ios_source, ios_clean),
        *source_changes,
    )
    changed = [path for path, before, after in changes if before != after]

    if args.check:
        if changed:
            print("ERROR: translation source cleanup is incomplete: " + ", ".join(p.relative_to(ROOT).as_posix() for p in changed))
            for path, before, after in changes:
                if before != after and path == CATALOG:
                    diff = list(difflib.unified_diff(
                        before.splitlines(), after.splitlines(),
                        fromfile="current", tofile="normalized", lineterm="",
                    ))
                    print("\\n".join(diff[:80]))
            return 1
        print(f"OK: checked 49 locale dictionaries and {values_seen} values; source normalizers are retired.")
        return 0

    for path, before, after in changes:
        if before != after:
            path.write_text(after, encoding="utf-8")

    total = sum(counts.values())
    print(
        f"Cleaned {total} public-brand occurrences across {values_seen} translation values; "
        f"updated {len(changed)} source files; normalized {source_replacements} "
        f"additional legacy source references (URLs={counts['urls']}, "
        f"domains={counts['domains']}, brand_words={counts['brand_words']})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
,
                locale_body,
                re.MULTILINE,
            )
            if not charity_line:
                raise ValueError(f"could not locate {code}.profile.charityNote insertion point")
            insert_at = charity_line.end()
            locale_body = (
                locale_body[:insert_at]
                + f'\\n    "{milestone_key}": {encoded},'
                + locale_body[insert_at:]
            )
            region = (
                region[:locale_match.start(2)]
                + locale_body
                + region[locale_match.end(2):]
            )

    # All adminLaunchpad and ZRP-token FAQ keys are orphaned: the only
    # status label still used by announcements is switched to the existing
    # translated adminNewsNetwork.failed key in the two consuming screens.
    region, retired_keys = re.subn(
        r'^[ \t]*"[^"\n]*(?:launchpad|faq\.zrpToken|tokenDetail\.)[^"\n]*"[ \t]*:[ \t]*[^\n]*(?:\n|$)',
        "",
        region,
        flags=re.IGNORECASE | re.MULTILINE,
    )
    if 0 < retired_keys < 49:
        raise ValueError(
            "expected retired token-launch translation keys to cover all locales; "
            f"only {retired_keys} entries were found"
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


def remove_context_fallback(source: str) -> str:
    start = source.find("// The translation catalog contains legacy")
    if start < 0 and "normalizeBrand(" not in source:
        return source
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
    if start < 0 and "normalize_brand(" not in source:
        return source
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


SOURCE_EXTENSIONS = {
    ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".kt", ".swift", ".txt",
    ".xml", ".json", ".html", ".css", ".py",
}
SKIP_DIRS = {
    ".git", "node_modules", ".next", "dist", "build", "target", "Pods",
    "DerivedData", ".gradle", "coverage", ".vercel",
}
SKIP_SOURCE_PATHS = {
    "scripts/clean-translation-catalog.py",
    "scripts/audit-brand-references.py",
    "src/lib/translations.ts",
    "src/contexts/LanguageContext.tsx",
    "ios-native/Tools/generate-localizations.py",
}


def clean_legacy_source_references() -> tuple[int, list[tuple[Path, str, str]]]:
    """Rename the retired public brand and CSS token in tracked source copy.

    Dotted package identifiers and email/domain components are protected;
    only explicit legacy app IDs, the old news fixture domain, the old
    app URL and standalone public-brand words are rewritten.
    """
    import subprocess

    tracked = subprocess.run(
        ["git", "ls-files", "-z"], cwd=ROOT, check=True,
        stdout=subprocess.PIPE,
    ).stdout.split(b"\0")
    changed: list[tuple[Path, str, str]] = []
    replacements = 0
    for raw in tracked:
        if not raw:
            continue
        rel = raw.decode("utf-8", errors="surrogateescape")
        if rel in SKIP_SOURCE_PATHS:
            continue
        parts = Path(rel).parts
        if any(part in SKIP_DIRS for part in parts):
            continue
        path = ROOT / rel
        if path.suffix.lower() not in SOURCE_EXTENSIONS:
            continue
        try:
            before = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        after = before
        for old, new in (
            ("one.zrp.social", "one.duskvorn.social"),
            ("zrp-news.invalid", "duskvorn-news.invalid"),
            ("https://zrp.app", "https://www.duskvorn.com"),
            ("one/zrp/social", "com/duskvorn/social"),
            ("zrp-community-", "duskvorn-community-"),
            ("zrp-data-export", "duskvorn-data-export"),
            ("zrp_cov_", "duskvorn_cov_"),
            ("zrp_api_", "duskvorn_api_"),
            ("zrp_e2e_", "duskvorn_e2e_"),
            ("zrp_test_", "duskvorn_test_"),
            ("zrp_prov_", "duskvorn_prov_"),
            ("zrp_pfr_", "duskvorn_pfr_"),
            ("zrp_p_", "duskvorn_p_"),
            ("zrp_cc_", "duskvorn_cc_"),
            ("zrp_ml_", "duskvorn_ml_"),
            ("zrp_img_test_", "duskvorn_img_test_"),
            ("ZRP_DARK_RED", "DUSKVORN_DARK_RED"),
            ("@testable import ZRPSocial", "@testable import DuskVorn"),
            ("ZRPSocial/Models/", "DuskVorn/Models/"),
            ("ZRPSocialApp", "DuskVornApp"),
            ("ZRP_RED", "DUSKVORN_RED"),
            ("what-is-zrp", "what-is-duskvorn"),
            ("trendingOnZrp", "trendingOnDuskVorn"),
            ("openZrpMusic", "openDuskVornMusic"),
            ("zrpNews", "duskVornNews"),
            ("learnAboutZrp", "learnAboutDuskVorn"),
            ("whatIsZrp", "whatIsDuskVorn"),
            ("suggestionWhatIsZrp", "suggestionWhatIsDuskVorn"),
            ("ctaAboutZrp", "ctaAboutDuskVorn"),
            ("web3Zrp", "web3DuskVorn"),
            ("backToZrp", "backToDuskVorn"),
            ("talkToZrp", "talkToDuskVorn"),
            ("milestoneYearsOnZRP", "milestoneYearsOnDuskVorn"),
            ("categoryZrpDesc", "categoryDuskVornDesc"),
            ("categoryZrp", "categoryDuskVorn"),
            ("statOnZrp", "statOnDuskVorn"),
            ("aboutZrp", "aboutDuskVorn"),
        ):
            count = after.count(old)
            if count:
                replacements += count
                after = after.replace(old, new)
        after, count = re.subn(r"(?i)\bzrp-red\b", "duskvorn-red", after)
        replacements += count
        after, count = re.subn(
            r"(?i)(?<![A-Z0-9._%@+-])zrp(?![A-Z0-9._%@+-])",
            "DuskVorn",
            after,
        )
        replacements += count
        after, count = re.subn(r"(?i)\bDuskVorn\s+Social\b", "DuskVorn", after)
        replacements += count
        if after != before:
            changed.append((path, before, after))
    return replacements, changed


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    catalog_source = CATALOG.read_text(encoding="utf-8")
    catalog_clean, counts, values_seen = transform_catalog(catalog_source)
    context_source = CONTEXT.read_text(encoding="utf-8")
    context_clean = remove_context_fallback(context_source)
    ios_source = IOS_GENERATOR.read_text(encoding="utf-8")
    ios_clean = remove_ios_fallback(ios_source)
    source_replacements, source_changes = clean_legacy_source_references()

    changes = (
        (CATALOG, catalog_source, catalog_clean),
        (CONTEXT, context_source, context_clean),
        (IOS_GENERATOR, ios_source, ios_clean),
        *source_changes,
    )
    changed = [path for path, before, after in changes if before != after]

    if args.check:
        if changed:
            print("ERROR: translation source cleanup is incomplete: " + ", ".join(p.relative_to(ROOT).as_posix() for p in changed))
            for path, before, after in changes:
                if before != after and path == CATALOG:
                    diff = list(difflib.unified_diff(
                        before.splitlines(), after.splitlines(),
                        fromfile="current", tofile="normalized", lineterm="",
                    ))
                    print("\\n".join(diff[:80]))
            return 1
        print(f"OK: checked 49 locale dictionaries and {values_seen} values; source normalizers are retired.")
        return 0

    for path, before, after in changes:
        if before != after:
            path.write_text(after, encoding="utf-8")

    total = sum(counts.values())
    print(
        f"Cleaned {total} public-brand occurrences across {values_seen} translation values; "
        f"updated {len(changed)} source files; normalized {source_replacements} "
        f"additional legacy source references (URLs={counts['urls']}, "
        f"domains={counts['domains']}, brand_words={counts['brand_words']})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
