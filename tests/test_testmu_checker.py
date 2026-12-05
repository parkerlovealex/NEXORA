"""Tests for tools/check_testmu_versions.py using a trimmed real-page fixture."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import check_testmu_versions as checker

FIXTURE = ROOT / "tests" / "fixtures" / "testmu-latest-version.html"


class TestMuCheckerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = FIXTURE.read_text(encoding="utf-8")
        cls.versions = checker.parse_testmu_versions(cls.html)

    def test_snapshot_date_parsed(self):
        self.assertEqual(checker.parse_snapshot_date(self.html), "November 12, 2026")

    def test_all_five_browsers_parsed(self):
        self.assertEqual(set(self.versions), {"chrome", "firefox", "safari", "edge", "opera"})

    def test_full_builds_extracted(self):
        self.assertEqual(self.versions["chrome"], "157.0.8103.79")
        self.assertEqual(self.versions["edge"], "157.0.4341.46")
        self.assertEqual(self.versions["opera"], "140.0.6074.18")
        self.assertEqual(self.versions["firefox"], "160.0")
        self.assertEqual(self.versions["safari"], "27.2")

    def test_compare_statuses(self):
        ours = {"chrome": "158.0.0.0", "firefox": "161.0", "safari": "27.2", "edge": "158.0.0.0", "opera": "140.0.0.0"}
        rows = {r[0]: r[3] for r in checker.compare(self.versions, ours)}
        self.assertEqual(rows["chrome"], "BEHIND")   # we track early-stable 158
        self.assertEqual(rows["firefox"], "BEHIND")  # our train tops at 161
        self.assertEqual(rows["safari"], "MATCH")
        self.assertEqual(rows["edge"], "BEHIND")
        self.assertEqual(rows["opera"], "MATCH")

    def test_ahead_is_flagged(self):
        rows = {r[0]: r[3] for r in checker.compare({"chrome": "999.0"}, {"chrome": "158.0.0.0"})}
        self.assertEqual(rows["chrome"], "AHEAD")

    def test_catalog_tops_from_real_catalog(self):
        catalog = json.loads((ROOT / "web" / "desktop-catalog.json").read_text(encoding="utf-8"))
        tops = checker.catalog_tops(catalog)
        self.assertEqual(tops["chrome"], "158.0.0.0")
        self.assertEqual(tops["safari"], "27.2")


if __name__ == "__main__":
    unittest.main()
