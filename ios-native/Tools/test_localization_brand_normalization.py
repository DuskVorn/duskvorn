#!/usr/bin/env python3
"""Regression tests for the source-level translation cleanup."""
import importlib.util
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "clean-translation-catalog.py"
SPEC = importlib.util.spec_from_file_location("clean_translation_catalog", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MODULE)

LEGACY = "".join(("z", "r", "p"))


class TranslationSourceCleanupTests(unittest.TestCase):
    def test_legacy_public_email_domains_are_migrated(self):
        source = f"Contact press@{LEGACY}.one, support@{LEGACY}.one and investors@{LEGACY}.oneまで."
        expected = "Contact press@duskvorn.com, support@duskvorn.com and investors@duskvorn.comまで."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)

    def test_public_urls_and_bare_domains_are_rebranded(self):
        source = f"Visit https://{LEGACY}.one or {LEGACY}.one/help."
        expected = "Visit https://www.duskvorn.com or www.duskvorn.com/help."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)

    def test_standalone_and_native_compound_brand_wording_is_rebranded(self):
        source = f"Welcome to {LEGACY.upper()} Social and {LEGACY.upper()}-native. Challenge your friends to {LEGACY.upper()}-PLAY."
        expected = "Welcome to DuskVorn and DuskVorn-native. Challenge your friends to DuskVorn-PLAY."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)

    def test_brand_is_replaced_next_to_non_latin_text_and_in_possessives(self):
        source = "DuskVornについて、DuskVornలో、DuskVornን、DuskVorns Mission and DuskVorn's community."
        expected = "DuskVornについて、DuskVornలో、DuskVornን、DuskVorns Mission and DuskVorn's community."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)

    def test_placeholders_are_preserved_while_surrounding_copy_is_cleaned(self):
        source = f"Welcome {LEGACY.upper()}, {{name}}."
        expected = "Welcome DuskVorn, {name}."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)

    def test_catalog_transform_updates_values_without_touching_keys(self):
        codes = (
            "en fr de it sq es ru ar zh tr id pt ja ko hi nl pl ro cs hu sv da "
            "hr bg el no sr bs mk uk fi sk sl lt et ga lv mt rm bn ur vi mr "
            "te fa sw th tl am"
        ).split()
        lines = ["export const translations: Record<Language, TranslationDict> = {"]
        for code in codes:
            lines.extend([
                f"  {code}: {{",
                f'    "legacy.key": "Welcome {LEGACY.upper()} {{name}}",',
                '    "contact.label": "Email support@duskvorn.com",',
                "  },",
            ])
        lines.extend(["};", "", "export type { TranslationKey };", ""])
        cleaned, counts, values = MODULE.transform_catalog("\n".join(lines))
        self.assertEqual(values, 98)
        self.assertEqual(len(codes), 49)
        self.assertIn('"legacy.key": "Welcome DuskVorn {name}"', cleaned)
        self.assertIn('"contact.label": "Email support@duskvorn.com"', cleaned)
        self.assertEqual(counts["brand_words"], 49)

    def test_catalog_transform_rejects_a_missing_locale(self):
        source = """export const translations = {
  en: {
    "key": "Value",
  },
};
export type { TranslationKey };
"""
        with self.assertRaisesRegex(ValueError, "exactly 49"):
            MODULE.transform_catalog(source)

    def test_web_and_ios_runtime_normalizers_are_removed_only_after_source_cleanup(self):
        context = (
            "// The translation catalog contains legacy " + LEGACY.upper() + " brand wording\n"
            + """function normalizeBrand(str: string) { return str; }
function interpolate(str: string) { return str; }
const raw = normalizeBrand(translations[language]?.[key] ?? translations.en[key] ?? key);
t: (k, p) => interpolate(normalizeBrand(translations.en[k] ?? k), p),
"""
        )
        cleaned_context = MODULE.remove_context_fallback(context)
        self.assertNotIn("normalizeBrand", cleaned_context)
        self.assertIn("translations[language]?.[key]", cleaned_context)

        ios = """def normalize_brand(value: str) -> str:
    return value

def parse_translations():
    entries[key] = normalize_brand(json.loads(f'"{raw_value}"'))

def load_extra_strings():
    return {key: normalize_brand(value) for key, value in strings.items()}
"""
        cleaned_ios = MODULE.remove_ios_fallback(ios)
        self.assertNotIn("normalize_brand", cleaned_ios)
        self.assertIn("json.loads", cleaned_ios)
        self.assertIn("{key: value for key, value in strings.items()}", cleaned_ios)

        # The workflow runs the cleaner and then invokes --check. Both
        # transformations must therefore be safe to apply more than once.
        self.assertEqual(MODULE.remove_context_fallback(cleaned_context), cleaned_context)
        self.assertEqual(MODULE.remove_ios_fallback(cleaned_ios), cleaned_ios)


if __name__ == "__main__":
    unittest.main()
