import json
import os
import tempfile

# The test command sets DATABASE_URL, NEXORA_ADMIN_PASSWORD and NEXORA_SECRET_KEY
# before importing the application module.
from fastapi.testclient import TestClient
from backend.app import app

client = TestClient(app)


def admin_headers():
    response = client.post("/api/v1/admin/login", json={"password": os.environ["NEXORA_ADMIN_PASSWORD"]})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['accessToken']}"}


def test_public_data_and_stats():
    with client:
        page = client.get("/")
        assert page.status_code == 200
        assert "NEXORA Next" in page.text
        response = client.get("/api/v1/data")
        assert response.status_code == 200
        payload = response.json()
        assert payload["meta"]["schemaVersion"] == 2
        assert len(payload["android"]) > 0
        assert len(payload["ios_emulation"]) > 0
        stats = client.get("/api/v1/stats").json()
        assert stats["devices"] == len(payload["android"]) + len(payload["ios_emulation"])


def test_admin_auth_and_device_crud():
    with client:
        assert client.get("/api/v1/admin/overview").status_code == 401
        headers = admin_headers()
        record = {
            "id": "test-nexora-device", "brand": "NEXORA Test", "model": "Test One",
            "uaModel": "NX-TEST-1", "soc": "Test SoC", "gpu": "Test GPU", "cores": 8,
            "display": {"w": 1080, "h": 2400, "dpr": 3.0}, "ramGb": [8], "storageGb": [128],
            "osVersions": ["15"], "builds": {}, "markets": ["US"], "source_url": "https://www.samsung.com/global/galaxy/"
        }
        created = client.post("/api/v1/admin/devices", headers=headers, json={"platform": "android", "record": record})
        assert created.status_code == 201, created.text
        assert any(x["id"] == "test-nexora-device" for x in client.get("/api/v1/devices").json())
        changed = dict(record); changed["model"] = "Test One Updated"
        updated = client.put("/api/v1/admin/devices/test-nexora-device", headers=headers, json={"platform": "android", "record": changed})
        assert updated.status_code == 200, updated.text
        deleted = client.delete("/api/v1/admin/devices/test-nexora-device", headers=headers)
        assert deleted.status_code == 200, deleted.text


_B02_HEADERS = None


def _b02_admin_headers():
    # The login endpoint allows 8 attempts per IP per 5 minutes, and every
    # other test in this module already performs its own login — so the B02
    # tests share a single login between them instead of one login each.
    global _B02_HEADERS
    if _B02_HEADERS is None:
        _B02_HEADERS = admin_headers()
    return _B02_HEADERS


def _fetch_stored_record(device_id):
    data = client.get("/api/v1/data").json()
    return next(x for x in data["android"] if x["id"] == device_id)


def test_device_update_preserves_fields_the_editor_omits():
    # B02 regression: the web editor's save payload omits buildsRecent,
    # codename and display.ppi. A partial update must merge over the stored
    # record so those fields survive the edit.
    with client:
        headers = _b02_admin_headers()
        record = {
            "id": "b02-merge-device", "brand": "NEXORA Test", "model": "Merge One",
            "uaModel": "NX-MERGE-1", "soc": "Test SoC", "gpu": "Test GPU", "cores": 8,
            "display": {"w": 1080, "h": 2400, "dpr": 3.0, "ppi": 420}, "ramGb": [8], "storageGb": [128],
            "osVersions": ["15"], "builds": {"15": "AP3A.240905.015"},
            "buildsRecent": ["AP3A.240905.015", "AP2A.240705.004"],
            "codename": "mergeone", "markets": ["US", "DE"],
            "source_url": "https://www.samsung.com/global/galaxy/"
        }
        created = client.post("/api/v1/admin/devices", headers=headers, json={"platform": "android", "record": record})
        assert created.status_code == 201, created.text
        # The editor's real payload shape: core fields only, display without
        # ppi, and no buildsRecent / codename / markets keys at all.
        edit = {
            "id": "b02-merge-device", "brand": "NEXORA Test", "model": "Merge One Updated",
            "uaModel": "NX-MERGE-1", "soc": "Test SoC", "gpu": "Test GPU", "cores": 8,
            "display": {"w": 1440, "h": 3200, "dpr": 3.5}, "ramGb": [8], "storageGb": [128],
            "osVersions": ["15"], "builds": {"15": "AP3A.240905.015"}
        }
        updated = client.put("/api/v1/admin/devices/b02-merge-device", headers=headers, json={"platform": "android", "record": edit})
        assert updated.status_code == 200, updated.text
        stored = _fetch_stored_record("b02-merge-device")
        assert stored["model"] == "Merge One Updated"
        assert stored["buildsRecent"] == ["AP3A.240905.015", "AP2A.240705.004"]
        assert stored["codename"] == "mergeone"
        assert stored["markets"] == ["US", "DE"]
        assert stored["display"] == {"w": 1440, "h": 3200, "dpr": 3.5, "ppi": 420}
        assert client.delete("/api/v1/admin/devices/b02-merge-device", headers=headers).status_code == 200


def test_device_update_explicit_null_clears_but_omission_preserves():
    # B02 semantics: an omitted key keeps the stored value, while a key
    # explicitly set to null becomes null (intentional clearing stays possible).
    with client:
        headers = _b02_admin_headers()
        record = {
            "id": "b02-null-device", "brand": "NEXORA Test", "model": "Null One",
            "uaModel": "NX-NULL-1", "soc": "Test SoC", "gpu": "Test GPU", "cores": 8,
            "display": {"w": 1080, "h": 2400, "dpr": 3.0, "ppi": 420}, "ramGb": [8], "storageGb": [128],
            "osVersions": ["15"], "builds": {},
            "buildsRecent": ["AP3A.240905.015"], "codename": "nullone", "markets": ["US"],
            "source_url": "https://www.samsung.com/global/galaxy/"
        }
        created = client.post("/api/v1/admin/devices", headers=headers, json={"platform": "android", "record": record})
        assert created.status_code == 201, created.text
        edit = dict(record)
        del edit["buildsRecent"]
        edit["codename"] = None
        updated = client.put("/api/v1/admin/devices/b02-null-device", headers=headers, json={"platform": "android", "record": edit})
        assert updated.status_code == 200, updated.text
        stored = _fetch_stored_record("b02-null-device")
        assert "codename" in stored and stored["codename"] is None
        assert stored["buildsRecent"] == ["AP3A.240905.015"]
        assert client.delete("/api/v1/admin/devices/b02-null-device", headers=headers).status_code == 200


def test_device_update_invalid_merged_record_returns_422_and_writes_nothing():
    # B02 guard: validation runs on the merged record before any write, so a
    # rejected update leaves the stored record byte-identical.
    with client:
        headers = _b02_admin_headers()
        record = {
            "id": "b02-invalid-device", "brand": "NEXORA Test", "model": "Invalid One",
            "uaModel": "NX-INV-1", "soc": "Test SoC", "gpu": "Test GPU", "cores": 8,
            "display": {"w": 1080, "h": 2400, "dpr": 3.0, "ppi": 420}, "ramGb": [8], "storageGb": [128],
            "osVersions": ["15"], "builds": {}, "markets": ["US"],
            "source_url": "https://www.samsung.com/global/galaxy/"
        }
        created = client.post("/api/v1/admin/devices", headers=headers, json={"platform": "android", "record": record})
        assert created.status_code == 201, created.text
        before = _fetch_stored_record("b02-invalid-device")
        edit = dict(record); edit["cores"] = 0
        rejected = client.put("/api/v1/admin/devices/b02-invalid-device", headers=headers, json={"platform": "android", "record": edit})
        assert rejected.status_code == 422, rejected.text
        after = _fetch_stored_record("b02-invalid-device")
        assert json.dumps(after, sort_keys=True) == json.dumps(before, sort_keys=True)
        assert client.delete("/api/v1/admin/devices/b02-invalid-device", headers=headers).status_code == 200


def test_device_create_and_full_update_still_work():
    # B02 guard: create still returns 201 and a full-payload update still
    # overwrites every field it carries (merge must not block real edits).
    with client:
        headers = _b02_admin_headers()
        record = {
            "id": "b02-full-device", "brand": "NEXORA Test", "model": "Full One",
            "uaModel": "NX-FULL-1", "soc": "Test SoC", "gpu": "Test GPU", "cores": 8,
            "display": {"w": 1080, "h": 2400, "dpr": 3.0, "ppi": 420}, "ramGb": [8], "storageGb": [128],
            "osVersions": ["15"], "builds": {},
            "buildsRecent": ["AP3A.240905.015"], "codename": "fullone", "markets": ["US"],
            "source_url": "https://www.samsung.com/global/galaxy/"
        }
        created = client.post("/api/v1/admin/devices", headers=headers, json={"platform": "android", "record": record})
        assert created.status_code == 201, created.text
        edit = dict(record)
        edit["model"] = "Full One Updated"; edit["codename"] = "fullone2"
        edit["buildsRecent"] = ["BP1A.250505.005"]; edit["markets"] = ["GB"]
        edit["display"] = {"w": 1440, "h": 3200, "dpr": 3.5, "ppi": 460}
        updated = client.put("/api/v1/admin/devices/b02-full-device", headers=headers, json={"platform": "android", "record": edit})
        assert updated.status_code == 200, updated.text
        stored = _fetch_stored_record("b02-full-device")
        assert stored["model"] == "Full One Updated"
        assert stored["codename"] == "fullone2"
        assert stored["buildsRecent"] == ["BP1A.250505.005"]
        assert stored["markets"] == ["GB"]
        assert stored["display"]["ppi"] == 460
        assert client.delete("/api/v1/admin/devices/b02-full-device", headers=headers).status_code == 200


def test_validation_rejects_incomplete_device():
    with client:
        headers = admin_headers()
        response = client.post("/api/v1/admin/devices", headers=headers, json={"platform": "android", "record": {"id": "bad"}})
        assert response.status_code == 422


def test_proposal_requires_admin_and_approval_publishes():
    with client:
        headers = admin_headers()
        record = {
            "id": "proposal-device", "brand": "Proposal", "model": "Review Device",
            "uaModel": "PR-1", "soc": "Example SoC", "gpu": "Example GPU", "cores": 8,
            "display": {"w": 1080, "h": 2400, "dpr": 3}, "ramGb": [8], "storageGb": [128],
            "osVersions": ["14"], "builds": {}, "source_url": "https://www.samsung.com/global/galaxy/"
        }
        created = client.post("/api/v1/admin/proposals", headers=headers, json={"kind": "device", "title": "Review Device", "payload": {"platform": "android", "record": record}, "evidence": [{"source": "test", "url": "https://example.com"}], "confidence": 0.9})
        assert created.status_code == 201, created.text
        pid = created.json()["id"]
        decision = client.post(f"/api/v1/admin/proposals/{pid}/decision?decision=approve", headers=headers)
        assert decision.status_code == 200, decision.text
        assert any(x["id"] == "proposal-device" for x in client.get("/api/v1/devices").json())


def test_application_version_update_requires_official_source():
    with client:
        headers = admin_headers()
        bad = client.post("/api/v1/admin/app-versions", headers=headers, json={"app_id": "instagram", "version": "test.1", "source_url": "https://example.com/version"})
        assert bad.status_code == 422
        good = client.post("/api/v1/admin/app-versions", headers=headers, json={"app_id": "instagram", "version": "test.1", "source_url": "https://play.google.com/store/apps/details?id=com.instagram.android"})
        assert good.status_code == 200, good.text
        data = client.get("/api/v1/data").json()
        assert data["meta"]["apps"]["instagram"]["version"] == "test.1"


def test_official_source_allowlist_and_evidence_quotes():
    from backend.app import quote_is_supported, validate_official_source_url
    validate_official_source_url("https://play.google.com/store/apps/details?id=com.instagram.android")
    try:
        validate_official_source_url("https://example.com/device")
    except ValueError:
        pass
    else:
        raise AssertionError("Non-official source domain should be rejected")
    source = "The Samsung Galaxy Zeta has a 1080 x 2400 display and 8 GB RAM."
    assert quote_is_supported("Samsung Galaxy Zeta has a 1080 x 2400 display and 8 GB RAM", source, {"w": 1080, "h": 2400})
    assert not quote_is_supported("Samsung Galaxy Zeta has a 1440 x 3200 display", source, {"w": 1440, "h": 3200})


def test_admin_can_pause_and_enable_source_connector():
    with client:
        headers = admin_headers()
        sources = client.get("/api/v1/admin/sources", headers=headers).json()
        assert sources
        source_id = sources[0]["id"]
        paused = client.patch(f"/api/v1/admin/sources/{source_id}", headers=headers, json={"enabled": False})
        assert paused.status_code == 200 and paused.json()["enabled"] is False
        enabled = client.patch(f"/api/v1/admin/sources/{source_id}", headers=headers, json={"enabled": True})
        assert enabled.status_code == 200 and enabled.json()["enabled"] is True


def test_ai_assistant_fails_clearly_without_provider_key(monkeypatch):
    monkeypatch.delenv("AI_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with client:
        headers = admin_headers()
        response = client.post("/api/v1/admin/ai/assist", headers=headers, json={"prompt": "Summarize catalog quality"})
        assert response.status_code == 503
        assert "AI_API_KEY" in response.json()["detail"]
