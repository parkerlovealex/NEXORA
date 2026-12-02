import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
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
