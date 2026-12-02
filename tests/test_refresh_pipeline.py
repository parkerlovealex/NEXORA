from pathlib import Path


def test_refresh_uses_web_as_default_source_and_mirrors_runtime_assets():
    source = (Path(__file__).resolve().parents[1] / "tools" / "refresh_devices.py").read_text(encoding="utf-8")
    assert 'CANONICAL = "web/devices.json"' in source
    assert "DEVICES = CANONICAL" in source
    assert "with open(DEVICES, encoding=" in source
    assert "write_catalog(data)" in source
