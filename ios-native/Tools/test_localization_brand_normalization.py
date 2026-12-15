#!/usr/bin/env python3
"""Regression tests for brand normalization in generated localizations."""

import importlib.util
import pathlib
import unittest

SCRIPT = pathlib.Path(__file__).with_name("generate-localizations.py")
SPEC = importlib.util.spec_from_file_location("generate_localizations", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MODULE)


class NormalizeBrandTests(unittest.TestCase):
    def test_operational_email_addresses_are_preserved(self):
        source = "Contact press@zrp.one, support@zrp.one or investors@zrp.one."
        self.assertEqual(MODULE.normalize_brand(source), source)

    def test_public_urls_and_bare_domains_are_rebranded(self):
        source = "Visit https://zrp.one or zrp.one/help."
        expected = "Visit https://www.duskvorn.com or www.duskvorn.com/help."
        self.assertEqual(MODULE.normalize_brand(source), expected)

    def test_standalone_brand_wording_is_rebranded(self):
        self.assertEqual(
            MODULE.normalize_brand("Welcome to ZRP Social"),
            "Welcome to DuskVorn Social",
        )

    def test_email_local_part_containing_brand_word_is_preserved(self):
        source = "Write to zrp-team@duskvorn.com."
        self.assertEqual(MODULE.normalize_brand(source), source)


if __name__ == "__main__":
    unittest.main()
