import json
from pathlib import Path


def test_bundled_catalog_matches_published_web_asset():
    root = Path(__file__).resolve().parents[1]
    web = json.loads((root / "web" / "devices.json").read_text(encoding="utf-8"))
    bundled = json.loads((root / "app" / "src" / "main" / "assets" / "devices.json").read_text(encoding="utf-8"))
    assert bundled == web
    assert bundled["meta"]["dataVersion"] == "2026.11.25.7"
    assert len(bundled["android"]) == 44
    assert len(bundled["ios_emulation"]) == 15
    assert bundled["meta"]["browserVersions"]["chromeAndroid"]
