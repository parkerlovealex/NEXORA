#!/usr/bin/env python3
"""Cross-check our desktop browser catalog against TestMu AI's latest-version page.

Checker ONLY: this tool never writes catalog data. It fetches
https://www.testmuai.com/latest-version/, reads the headline "latest stable"
version for Chrome, Firefox, Safari, Edge and Opera, and compares the major
version against the top of each train in web/desktop-catalog.json.

Statuses:
  AHEAD  - TestMu's major is higher than ours: possible missed release, review.
  MATCH  - same major.
  BEHIND - TestMu is lower: expected (their page is a dated snapshot and we
           track early-stable desktop rollouts); informational only.

Exit code is 1 when any browser is AHEAD, else 0, so a workflow can surface
flags without this tool ever changing data.

Usage:
  python3 tools/check_testmu_versions.py [--catalog web/desktop-catalog.json]
                                         [--html fixture.html] [--url URL]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path

PAGE_URL = "https://www.testmuai.com/latest-version/"
BROWSERS = {
    "Google Chrome": "chrome",
    "Mozilla Firefox": "firefox",
    "Apple Safari": "safari",
    "Microsoft Edge": "edge",
    "Opera": "opera",
}
VERSION_RE = re.compile(r"\d+(?:\.\d+){0,3}")


def fetch_page(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def strip_tags(fragment: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", fragment)).strip()


def parse_snapshot_date(html: str) -> str | None:
    m = re.search(r"As of ([A-Z][a-z]+ \d{1,2}, \d{4})", html)
    return m.group(1) if m else None


def parse_testmu_versions(html: str) -> dict[str, str]:
    """Extract {browser_key: full_version} from the Latest Browser Versions table."""
    found: dict[str, str] = {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", html, flags=re.S | re.I):
        text = strip_tags(row)
        for label, key in BROWSERS.items():
            if label in text and key not in found:
                versions = VERSION_RE.findall(text)
                if versions:
                    # The full build is the longest version token in the row.
                    found[key] = max(versions, key=len)
    return found


def major(version: str) -> int:
    return int(version.split(".")[0])


def catalog_tops(catalog: dict) -> dict[str, str]:
    """Top (newest) UA-token version per browser across desktop platforms."""
    tops: dict[str, str] = {}
    for platform in catalog.get("platforms", {}).values():
        for browser, data in (platform.get("browsers") or {}).items():
            versions = data.get("versions") or []
            if versions:
                top = versions[0].get("version") or versions[0].get("uaVersion") or ""
                if top and (browser not in tops or major(top) > major(tops[browser])):
                    tops[browser] = top
    return tops


def compare(testmu: dict[str, str], ours: dict[str, str]) -> list[tuple[str, str, str, str]]:
    rows = []
    for browser in ["chrome", "firefox", "safari", "edge", "opera"]:
        theirs = testmu.get(browser)
        mine = ours.get(browser)
        if theirs is None or mine is None:
            rows.append((browser, theirs or "?", mine or "?", "UNKNOWN"))
        elif major(theirs) > major(mine):
            rows.append((browser, theirs, mine, "AHEAD"))
        elif major(theirs) == major(mine):
            rows.append((browser, theirs, mine, "MATCH"))
        else:
            rows.append((browser, theirs, mine, "BEHIND"))
    return rows


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", default="web/desktop-catalog.json")
    parser.add_argument("--html", help="Read a saved page instead of fetching (tests/offline).")
    parser.add_argument("--url", default=PAGE_URL)
    args = parser.parse_args()

    html = Path(args.html).read_text(encoding="utf-8") if args.html else fetch_page(args.url)
    catalog = json.loads(Path(args.catalog).read_text(encoding="utf-8"))

    testmu = parse_testmu_versions(html)
    rows = compare(testmu, catalog_tops(catalog))
    snapshot = parse_snapshot_date(html) or "unknown date"
    print(f"TestMu AI latest-version snapshot: {snapshot} ({args.url})")
    print(f"Catalog compared: {args.catalog}")
    print(f"{'Browser':<10} {'TestMu':<16} {'Ours (top)':<12} Status")
    for browser, theirs, mine, status in rows:
        print(f"{browser:<10} {theirs:<16} {mine:<12} {status}")
    ahead = [r for r in rows if r[3] == "AHEAD"]
    if ahead:
        print(f"\nFLAG: {len(ahead)} browser(s) AHEAD of our catalog - review for a missed release. No data was changed.")
        return 1
    print("\nNo browser is ahead of our catalog. No data was changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
