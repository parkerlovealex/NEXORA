import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from backend import app as backend


@pytest.fixture
def isolated_api(tmp_path, monkeypatch):
    engine = create_engine(f"sqlite:///{tmp_path / 'catalog.sqlite'}", connect_args={"check_same_thread": False})
    sessions = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(backend, "engine", engine)
    monkeypatch.setattr(backend, "SessionLocal", sessions)
    monkeypatch.delenv("NEXORA_DATA_FILE", raising=False)
    try:
        yield backend.app
    finally:
        engine.dispose()


def test_fresh_api_serves_published_devices_and_browser_defaults(isolated_api):
    published = json.loads((backend.ROOT / "web" / "devices.json").read_text(encoding="utf-8"))
    with TestClient(isolated_api) as client:
        response = client.get("/api/v1/data")
        assert response.status_code == 200
        catalog = response.json()
    assert catalog["meta"]["dataVersion"] == published["meta"]["dataVersion"]
    assert catalog["meta"]["browserVersions"] == published["meta"]["browserVersions"]
    assert catalog["meta"]["versions"]["chrome"]
    for platform in ("android", "ios_emulation"):
        expected = {record["id"]: record for record in published[platform]}
        actual = {record["id"]: record for record in catalog[platform]}
        assert len(catalog[platform]) == len(actual)
        assert actual.keys() == expected.keys()
        for device_id, record in expected.items():
            assert {key: actual[device_id][key] for key in record} == record


def test_redeploy_refreshes_seed_rows_but_preserves_admin_data(tmp_path, monkeypatch):
    old = {
        "meta": {"dataVersion": "2026.11.24.1", "apps": {"facebook": {"version": "seed.1"}}},
        "android": [
            {"id": "old-phone", "brand": "Old", "model": "Old Phone", "uaModel": "OLD", "osVersions": ["14"], "builds": {"14": "OLD"}, "browserVersions": {"chrome": "158.0.0.0"}},
            {"id": "keep-phone", "brand": "Keep", "model": "Seed Model", "uaModel": "KEEP", "osVersions": ["14"], "builds": {"14": "KEEP"}, "browserVersions": {"chrome": "158.0.0.0"}},
        ],
        "ios_emulation": [],
    }
    new = {
        "meta": {"dataVersion": "2026.11.25.7", "apps": {"facebook": {"version": "seed.2"}}},
        "android": [
            {"id": "keep-phone", "brand": "Keep", "model": "Published Model", "uaModel": "KEEP2", "osVersions": ["15"], "builds": {"15": "NEW"}, "browserVersions": {"chrome": "159.0.0.0"}},
            {"id": "new-phone", "brand": "New", "model": "New Phone", "uaModel": "NEW", "osVersions": ["15"], "builds": {"15": "NEW"}, "browserVersions": {"chrome": "159.0.0.0"}},
        ],
        "ios_emulation": [],
    }
    engine = create_engine(f"sqlite:///{tmp_path / 'redeploy.sqlite'}", connect_args={"check_same_thread": False})
    sessions = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(backend, "SessionLocal", sessions)
    backend.Base.metadata.create_all(bind=engine)
    monkeypatch.setattr(backend, "read_seed", lambda: old)
    with sessions() as db:
        backend.seed_database(db)
        preserved = db.get(backend.Device, "keep-phone")
        preserved.source_status = "admin_verified"
        preserved.record = dict(preserved.record, model="Owner Model", osVersions=["13"])
        meta = db.get(backend.MetaRecord, 1)
        meta.payload = dict(meta.payload, apps={"facebook": {"version": "owner.9"}})
        db.add(backend.AuditLog(actor="owner", action="app_version_updated", target="facebook"))
        db.commit()
    monkeypatch.setattr(backend, "read_seed", lambda: new)
    with sessions() as db:
        backend.seed_database(db)
        rows = {row.id: row for row in db.scalars(select(backend.Device)).all()}
        meta = db.get(backend.MetaRecord, 1).payload
    assert "old-phone" not in rows
    assert rows["new-phone"].record["model"] == "New Phone"
    assert rows["keep-phone"].record["model"] == "Owner Model"
    assert rows["keep-phone"].record["osVersions"] == ["13"]
    assert meta["dataVersion"] == "2026.11.25.7"
    assert meta["apps"]["facebook"]["version"] == "owner.9"
