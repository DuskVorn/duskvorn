#!/usr/bin/env python3
"""Normalize every translation source before removing runtime brand fallbacks.

Only explicitly mapped legacy translation keys and user-visible legacy source
copy are rewritten. Locale identifiers, translated values, interpolation
placeholders, email addresses, and API contract identifiers are preserved. The runtime
normalizers are removed only after the catalog has passed the 49-locale
guard and has been normalized. The pass is idempotent and regenerates the
native iOS catalog from the shared 49-language source of truth. The
native XCTest target imports the same DuskVorn app module as the project. All
three native test suites use that canonical module name.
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
RETIRED_TRANSLATION_EXACT = {
    "search.noNews", "nav.news", "nav.journalist", "nav.journalistDashboard",
    "nav.help", "footer.duskVornNews", "footer.becomeJournalist",
    "adminDash.manageNews", "verifiedBadge.journalist", "verifiedBadge.newsAutomated",
    "ios.badge.journalist",
}
RETIRED_TRANSLATION_PREFIXES = (
    "help.aid.", "help.section.aid.", "adminHelp.", "adminHelpWithdrawals.", "news.", "newsCategory.",
    "adminNews.", "adminNewsNetwork.", "journalist.", "journalistDash.",
    "adminJournalists.", "newsError.", "newsNotFound.", "investors.platform.news.",
)


def is_retired_module_translation_key(key: str) -> bool:
    return (
        key in RETIRED_TRANSLATION_EXACT
        or key.startswith(RETIRED_TRANSLATION_PREFIXES)
        or key in {
            "help.faqSection.q33", "help.faqSection.a33",
            "help.faqSection.q34", "help.faqSection.a34",
            "help.faqSection.q35", "help.faqSection.a35",
            "help.faqSection.q36", "help.faqSection.a36",
        }
    )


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
    "adminJournalists.tabPending": "adminAmbassadors.tabPending",
    "adminJournalists.tabSuspended": "adminAmbassadors.tabSuspended",
    "adminJournalists.tabRejected": "adminAmbassadors.tabRejected",
    "adminJournalists.tabAll": "adminAmbassadors.tabAll",
    "adminJournalists.promptRejectReason": "adminAmbassadors.promptRejectReason",
    "adminJournalists.backToAdmin": "adminAmbassadors.backToAdmin",
    "adminJournalists.searchPlaceholder": "adminAmbassadors.searchPlaceholder",
    "adminJournalists.loading": "adminAmbassadors.loading",
    "adminJournalists.rejectedPrefix": "adminAmbassadors.rejectedPrefix",
    "adminJournalists.suspendedPrefix": "adminAmbassadors.suspendedPrefix",
    "adminJournalists.approve": "adminAmbassadors.approve",
    "adminJournalists.reject": "adminAmbassadors.reject",
    "adminJournalists.suspend": "adminAmbassadors.suspend",
    "adminJournalists.restore": "adminAmbassadors.restore",
    "adminNewsNetwork.failed": "adminAnnouncements.statusFailed",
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
        type_region, retired_module_type_keys = re.subn(
            r'\s*\|\s*"([^"\n]+)"',
            lambda match: "" if is_retired_module_translation_key(match.group(1)) else match.group(0),
            type_region,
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
    if (
        f'"{milestone_key}":' not in region
        and '"profile.charityNote":' in region
    ):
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
                r'^"profile\.milestoneYearsOnZRP"\s*=\s*"((?:[^"\\]|\\.)*)";',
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
                rf'(^  {re.escape(code)}: \{{\n)(.*?)(^  \}},?$)',
                re.MULTILINE | re.DOTALL,
            )
            locale_match = locale_pattern.search(region)
            if not locale_match:
                raise ValueError(f"could not locate {code} locale block")
            locale_body = locale_match.group(2)
            if f'"{milestone_key}":' in locale_body:
                continue
            charity_line = re.search(
                r'^([ \t]*)"profile\.charityNote":[^\n]*$',
                locale_body,
                re.MULTILINE,
            )
            if not charity_line:
                raise ValueError(f"could not locate {code}.profile.charityNote insertion point")
            insert_at = charity_line.end()
            locale_body = (
                locale_body[:insert_at]
                + "\n    " + f'"{milestone_key}": {encoded},'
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

    # Preserve the ambassador admin UI by migrating its localized copy from
    # the parallel journalist admin catalog before the latter is retired.
    ambassador_migrations = {
        "adminJournalists.tabPending": "adminAmbassadors.tabPending",
        "adminJournalists.tabSuspended": "adminAmbassadors.tabSuspended",
        "adminJournalists.tabRejected": "adminAmbassadors.tabRejected",
        "adminJournalists.tabAll": "adminAmbassadors.tabAll",
        "adminJournalists.promptRejectReason": "adminAmbassadors.promptRejectReason",
        "adminJournalists.backToAdmin": "adminAmbassadors.backToAdmin",
        "adminJournalists.searchPlaceholder": "adminAmbassadors.searchPlaceholder",
        "adminJournalists.loading": "adminAmbassadors.loading",
        "adminJournalists.rejectedPrefix": "adminAmbassadors.rejectedPrefix",
        "adminJournalists.suspendedPrefix": "adminAmbassadors.suspendedPrefix",
        "adminJournalists.approve": "adminAmbassadors.approve",
        "adminJournalists.reject": "adminAmbassadors.reject",
        "adminJournalists.suspend": "adminAmbassadors.suspend",
        "adminJournalists.restore": "adminAmbassadors.restore",
    }
    for old_key, new_key in ambassador_migrations.items():
        old_entry = re.search(
            rf'^([ \t]*)"{re.escape(old_key)}":([^\n]*)$',
            region,
            re.MULTILINE,
        )
        if not old_entry:
            raise ValueError(f"cannot preserve localized ambassador label {old_key}")
        if re.search(rf'^[ \t]*"{re.escape(new_key)}":', region, re.MULTILINE):
            continue
        region = (
            region[:old_entry.end()]
            + "\n" + old_entry.group(1) + f'"{new_key}":' + old_entry.group(2)
            + region[old_entry.end():]
        )

    module_keys = {
        key for key in re.findall(r'^\s*"([^"\n]+)"\s*:', region, re.MULTILINE)
        if is_retired_module_translation_key(key)
    }
    counts = {key: 0 for key in module_keys}
    for match in re.finditer(r'^\s*"([^"\n]+)"\s*:', region, re.MULTILINE):
        key = match.group(1)
        if key in counts:
            counts[key] += 1
    incomplete = {key: count for key, count in counts.items() if count != 49}
    if incomplete:
        key, count = next(iter(incomplete.items()))
        raise ValueError(
            f"expected retired module key {key} in all 49 locales; found {count}"
        )
    if module_keys:
        key_pattern = "|".join(re.escape(key) for key in sorted(module_keys))
        region, removed_module_entries = re.subn(
            rf'^[ \t]*"(?:{key_pattern})"[ \t]*:[^\n]*(?:\n|$)',
            "",
            region,
            flags=re.MULTILINE,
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

    # Rebuild the exported TranslationKey union from the cleaned source of
    # truth. This prevents stale/retired keys and keeps renamed ambassador and
    # announcement keys type-safe across all 49 locale dictionaries.
    locale_key_sets: dict[str, set[str]] = {}
    for code in locale_codes:
        locale_pattern = re.compile(
            rf'^  {re.escape(code)}: \{{\n(.*?)(^  \}},?$)',
            re.MULTILINE | re.DOTALL,
        )
        locale_match = locale_pattern.search(cleaned)
        if not locale_match:
            raise ValueError(f"could not locate cleaned {code} locale block")
        locale_key_sets[code] = set(re.findall(
            r'^    "([^"\n]+)":',
            locale_match.group(1),
            re.MULTILINE,
        ))
    canonical_keys = locale_key_sets[locale_codes[0]]
    mismatched = {
        code: len(keys.symmetric_difference(canonical_keys))
        for code, keys in locale_key_sets.items()
        if keys != canonical_keys
    }
    if mismatched:
        raise ValueError(f"locale dictionaries do not share one key set: {mismatched}")
    rebuilt_type = "type TranslationKey = " + " | ".join(
        f'"{key}"' for key in sorted(canonical_keys)
    ) + ";"
    type_start = source.find("type TranslationKey =")
    type_end = source.find(";", type_start)
    if type_start < 0 or type_end < 0:
        raise ValueError("TranslationKey union cannot be rebuilt")
    source = source[:type_start] + rebuilt_type + source[type_end + 1:]
    object_start = source.find("{", source.find("export const translations"))
    export_end = source.find("\nexport type { TranslationKey }", object_start)
    if object_start < 0 or export_end < 0:
        raise ValueError("translation object boundaries changed after rebuilding key union")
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


def clean_android_retired_module_translations() -> list[tuple[Path, str, str]]:
    """Remove HELP, News and journalist strings from every Android locale."""
    import subprocess

    tracked = subprocess.run(
        ["git", "ls-files", "-z", "android-native/app/src/main/res"],
        cwd=ROOT, check=True, stdout=subprocess.PIPE,
    ).stdout.split(b"\0")
    changed: list[tuple[Path, str, str]] = []
    retired_name = re.compile(
        r"^(?:aid_|news_|journalist_|admin_help|admin_journalists|admin_news|"
        r"nav_news$|nav_journalist$|nav_aid$|search_no_news$|search_discover_section_subtitle$|"
        r"admin_dash_review_help$|admin_dash_manage_journalists$|"
        r"admin_dash_news_network$|admin_dash_manage_news$|admin_dash_process_help_withdrawals$)",
        re.IGNORECASE,
    )
    for raw in tracked:
        if not raw:
            continue
        path = ROOT / raw.decode("utf-8", errors="surrogateescape")
        if path.name != "strings.xml":
            continue
        before = path.read_text(encoding="utf-8")
        kept: list[str] = []
        for line in before.splitlines(keepends=True):
            match = re.match(r'\s*<string\s+name="([^"]+)"', line)
            if match and retired_name.match(match.group(1)):
                continue
            if re.match(r"\s*<!--.*(?:DuskVorn News|DuskVorn Journalist).*-->\s*$", line, re.IGNORECASE):
                continue
            kept.append(line)
        after = "".join(kept)
        if after != before:
            changed.append((path, before, after))
    # The iOS generator consumes these two canonical lists; remove the
    # retired editorial badge and all retired module keys before regeneration.
    keys_path = ROOT / "ios-native" / "Tools" / "ios-string-keys.txt"
    if keys_path.is_file():
        before = keys_path.read_text(encoding="utf-8")
        after = "".join(
            line for line in before.splitlines(keepends=True)
            if not is_retired_module_translation_key(line.strip())
            and not line.strip().startswith("# DuskVorn Journalist")
        )
        if after != before:
            changed.append((keys_path, before, after))

    extras_path = ROOT / "ios-native" / "Tools" / "ios-extra-strings.json"
    if extras_path.is_file():
        before = extras_path.read_text(encoding="utf-8")
        document = json.loads(before)
        document.get("strings", {}).pop("ios.badge.journalist", None)
        for values in document.get("translations", {}).values():
            values.pop("ios.badge.journalist", None)
        after = json.dumps(document, ensure_ascii=False, indent=2) + "\n"
        if after != before:
            changed.append((extras_path, before, after))
    return changed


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
    android_changes = clean_android_retired_module_translations()

    changes = (
        (CATALOG, catalog_source, catalog_clean),
        (CONTEXT, context_source, context_clean),
        (IOS_GENERATOR, ios_source, ios_clean),
        *source_changes,
        *android_changes,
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
            region,
            re.MULTILINE,
        )
        if not old_entry:
            raise ValueError(f"cannot preserve localized ambassador label {old_key}")
        if re.search(rf'^[ \t]*"{re.escape(new_key)}":', region, re.MULTILINE):
            continue
        region = region[:old_entry.end()] + "\n" + old_entry.group(1) + f'"{new_key}":' + old_entry.group(2) + region[old_entry.end():]

    # Remove every retired HELP campaign, News, and journalist translation from all 49 locales; generic support-centre copy remains separate.
    module_keys = {
        key for key in re.findall(r'^\s*"([^"\n]+)"\s*:', region, re.MULTILINE)
        if is_retired_module_translation_key(key)
    }
    counts = {key: 0 for key in module_keys}
    for match in re.finditer(r'^\s*"([^"\n]+)"\s*:', region, re.MULTILINE):
        key = match.group(1)
        if key in counts:
            counts[key] += 1
    incomplete = {key: count for key, count in counts.items() if count != 49}
    if incomplete:
        key, count = next(iter(incomplete.items()))
        raise ValueError(
            f"expected retired module key {key} in all 49 locales; found {count}"
        )
    if module_keys:
        key_pattern = "|".join(re.escape(key) for key in sorted(module_keys))
        region, removed_module_entries = re.subn(
            rf'^[ \t]*"(?:{key_pattern})"[ \t]*:[^\n]*(?:\n|$)',
            "",
            region,
            flags=re.MULTILINE,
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

    # Rebuild the exported TranslationKey union from the cleaned source of
    # truth. This prevents stale/retired keys and keeps renamed ambassador and
    # announcement keys type-safe across all 49 locale dictionaries.
    locale_key_sets: dict[str, set[str]] = {}
    for code in locale_codes:
        locale_pattern = re.compile(
            rf'^  {re.escape(code)}: \{{\n(.*?)(^  \}},?$)',
            re.MULTILINE | re.DOTALL,
        )
        locale_match = locale_pattern.search(cleaned)
        if not locale_match:
            raise ValueError(f"could not locate cleaned {code} locale block")
        locale_key_sets[code] = set(re.findall(
            r'^    "([^"\n]+)":',
            locale_match.group(1),
            re.MULTILINE,
        ))
    canonical_keys = locale_key_sets[locale_codes[0]]
    mismatched = {
        code: len(keys.symmetric_difference(canonical_keys))
        for code, keys in locale_key_sets.items()
        if keys != canonical_keys
    }
    if mismatched:
        raise ValueError(f"locale dictionaries do not share one key set: {mismatched}")
    rebuilt_type = "type TranslationKey = " + " | ".join(
        f'"{key}"' for key in sorted(canonical_keys)
    ) + ";"
    type_start = source.find("type TranslationKey =")
    type_end = source.find(";", type_start)
    if type_start < 0 or type_end < 0:
        raise ValueError("TranslationKey union cannot be rebuilt")
    source = source[:type_start] + rebuilt_type + source[type_end + 1:]
    object_start = source.find("{", source.find("export const translations"))
    export_end = source.find("\nexport type { TranslationKey }", object_start)
    if object_start < 0 or export_end < 0:
        raise ValueError("translation object boundaries changed after rebuilding key union")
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


def clean_android_retired_module_translations() -> list[tuple[Path, str, str]]:
    """Remove HELP, News and journalist strings from every Android locale."""
    import subprocess

    tracked = subprocess.run(
        ["git", "ls-files", "-z", "android-native/app/src/main/res"],
        cwd=ROOT, check=True, stdout=subprocess.PIPE,
    ).stdout.split(b"\0")
    changed: list[tuple[Path, str, str]] = []
    retired_name = re.compile(
        r"^(?:aid_|news_|journalist_|admin_help|admin_journalists|admin_news|"
        r"nav_news$|nav_journalist$|nav_aid$|search_no_news$|search_discover_section_subtitle$|"
        r"admin_dash_review_help$|admin_dash_manage_journalists$|"
        r"admin_dash_news_network$|admin_dash_manage_news$|admin_dash_process_help_withdrawals$)",
        re.IGNORECASE,
    )
    for raw in tracked:
        if not raw:
            continue
        path = ROOT / raw.decode("utf-8", errors="surrogateescape")
        if path.name != "strings.xml":
            continue
        before = path.read_text(encoding="utf-8")
        kept: list[str] = []
        for line in before.splitlines(keepends=True):
            match = re.match(r'\s*<string\s+name="([^"]+)"', line)
            if match and retired_name.match(match.group(1)):
                continue
            if re.match(r"\s*<!--.*(?:DuskVorn News|DuskVorn Journalist).*-->\s*$", line, re.IGNORECASE):
                continue
            kept.append(line)
        after = "".join(kept)
        if after != before:
            changed.append((path, before, after))
    # The iOS generator consumes these two canonical lists; remove the
    # retired editorial badge and all retired module keys before regeneration.
    keys_path = ROOT / "ios-native" / "Tools" / "ios-string-keys.txt"
    if keys_path.is_file():
        before = keys_path.read_text(encoding="utf-8")
        after = "".join(
            line for line in before.splitlines(keepends=True)
            if not is_retired_module_translation_key(line.strip())
            and not line.strip().startswith("# DuskVorn Journalist")
        )
        if after != before:
            changed.append((keys_path, before, after))

    extras_path = ROOT / "ios-native" / "Tools" / "ios-extra-strings.json"
    if extras_path.is_file():
        before = extras_path.read_text(encoding="utf-8")
        document = json.loads(before)
        document.get("strings", {}).pop("ios.badge.journalist", None)
        for values in document.get("translations", {}).values():
            values.pop("ios.badge.journalist", None)
        after = json.dumps(document, ensure_ascii=False, indent=2) + "\n"
        if after != before:
            changed.append((extras_path, before, after))
    return changed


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
    android_changes = clean_android_retired_module_translations()

    changes = (
        (CATALOG, catalog_source, catalog_clean),
        (CONTEXT, context_source, context_clean),
        (IOS_GENERATOR, ios_source, ios_clean),
        *source_changes,
        *android_changes,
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
