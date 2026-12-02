from pathlib import Path


def test_refresh_reads_web_catalog_and_writes_both_assets():
    source = (Path(__file__).resolve().parents[1] / "tools" / "refresh_devices.py").read_text(encoding="utf-8")
    assert 'CANONICAL = "web/devices.json"' in source
    assert 'TARGETS = ("app/src/main/assets/devices.json", "web/devices.json")' in source
    assert "write_catalog(data)" in source
