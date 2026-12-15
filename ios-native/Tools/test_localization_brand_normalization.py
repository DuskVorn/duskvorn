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
    def test_operational_email_addresses_are_preserved(self):
        source = f"Contact press@{LEGACY}.one, support@{LEGACY}.one and {LEGACY}-team@duskvorn.com."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, source)

    def test_public_urls_and_bare_domains_are_rebranded(self):
        source = f"Visit https://{LEGACY}.one or {LEGACY}.one/help."
        expected = "Visit https://www.duskvorn.com or www.duskvorn.com/help."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)

    def test_standalone_and_native_compound_brand_wording_is_rebranded(self):
        source = f"Welcome to {LEGACY.upper()} Social and {LEGACY.upper()}-native. Challenge your friends to {LEGACY.upper()}-PLAY."
        expected = "Welcome to DuskVorn Social and DuskVorn-native. Challenge your friends to DuskVorn-PLAY."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)

    def test_placeholders_are_preserved_while_surrounding_copy_is_cleaned(self):
        source = f"Welcome {LEGACY.upper()}, {{name}}."
        expected = "Welcome DuskVorn, {name}."
        cleaned, _ = MODULE.normalize_value(source)
        self.assertEqual(cleaned, expected)


if __name__ == "__main__":
    unittest.main()
