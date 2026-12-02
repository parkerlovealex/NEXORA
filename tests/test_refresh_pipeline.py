import json
from pathlib import Path

import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import refresh_devices


def test_refresh_writes_canonical_catalog_to_both_runtime_assets(tmp_path, monkeypatch):
    payload = {
        "meta": {"dataVersion": "2026.11.25.8", "updatedAt": "2026-11-25"},
        "android": [{"id": "published-phone"}],
        "ios_emulation": [],
    }
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(refresh_devices, "TARGETS", ("app/src/main/assets/devices.json", "web/devices.json"))
    refresh_devices.write_catalog(payload)
    app_path = Path("app/src/main/assets/devices.json")
    web_path = Path("web/devices.json")
    assert json.loads(app_path.read_text(encoding="utf-8")) == payload
    assert json.loads(web_path.read_text(encoding="utf-8")) == payload
    assert refresh_devices.CANONICAL == "web/devices.json"
