#!/usr/bin/env python3
"""Regression tests for the canonical translation catalog validator."""
import importlib.util
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "clean-translation-catalog.py"
SPEC = importlib.util.spec_from_file_location("clean_translation_catalog", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MODULE)


class TranslationCatalogValidationTests(unittest.TestCase):
    def test_canonical_catalog_contains_49_unique_languages(self):
        source = MODULE.CATALOG.read_text(encoding="utf-8")
        languages = MODULE.LANGUAGE_BLOCK.findall(source)
        self.assertEqual(len(languages), 49)
        self.assertEqual(len(set(languages)), 49)

    def test_language_block_pattern_matches_language_codes_only(self):
        source = "  en: {\n  fr: {\n  invalid: {\n  EN: {\n"
        self.assertEqual(MODULE.LANGUAGE_BLOCK.findall(source), ["en", "fr"])


if __name__ == "__main__":
    unittest.main()
