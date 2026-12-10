from typing import Any

from fastapi.testclient import TestClient

from app.services.storage import LocalStorage
from tests.conftest import ADMIN, WORKER, image_bytes

RESULT = {
    "measurements_cm": {"chest": 52.0, "length": 98.5},
    "confidence": {"chest": 0.92, "hem": 0.55},
    "overall_confidence": 0.74,
    "lowest_confidence_region": "hem",
    "warnings": ["hem partly hidden in the back photo"],
}


def _create(client: TestClient) -> dict[str, Any]:
    files = {
        "front": ("f.jpg", image_bytes(), "image/jpeg"),
        "back": ("b.jpg", image_bytes(), "image/jpeg"),
    }
    data = {"name": "Eid Kameez", "category": "female_kameez"}
    return client.post("/api/v1/garments", data=data, files=files, headers=ADMIN).json()  # type: ignore[no-any-return]


def _job_url(created: dict[str, Any], action: str) -> str:
    return f"/api/v1/internal/jobs/{created['latest_job']['id']}/{action}"


def test_happy_path_start_then_complete(client: TestClient, storage: LocalStorage) -> None:
    created = _create(client)
    started = client.post(_job_url(created, "start"), headers=WORKER)
    assert started.status_code == 200
    assert set(started.json()["photos"]) == {"photo_front", "photo_back"}
    garment_id = created["id"]
    assert (
        client.get(f"/api/v1/garments/{garment_id}", headers=ADMIN).json()["status"] == "processing"
    )

    storage.save(f"{garment_id}/garment.glb", b"glTF-binary-bytes")
    done = client.post(
        _job_url(created, "complete"),
        json={"glb_path": f"{garment_id}/garment.glb", "result": RESULT},
        headers=WORKER,
    )
    assert done.status_code == 200
    assert done.json()["status"] == "succeeded"
    assert done.json()["result"]["lowest_confidence_region"] == "hem"

    garment = client.get(f"/api/v1/garments/{garment_id}", headers=ADMIN).json()
    assert garment["status"] == "ready_for_review"
    glb = next(a for a in garment["assets"] if a["kind"] == "glb")
    assert glb["size_bytes"] == len(b"glTF-binary-bytes")


def test_worker_routes_reject_the_admin_token_and_anonymous_calls(client: TestClient) -> None:
    created = _create(client)
    assert client.post(_job_url(created, "start")).status_code == 401
    assert client.post(_job_url(created, "start"), headers=ADMIN).status_code == 401


def test_complete_requires_a_running_job(client: TestClient) -> None:
    created = _create(client)
    response = client.post(
        _job_url(created, "complete"),
        json={"glb_path": f"{created['id']}/garment.glb", "result": RESULT},
        headers=WORKER,
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "INVALID_JOB_STATE"


def test_start_twice_is_a_conflict(client: TestClient) -> None:
    created = _create(client)
    assert client.post(_job_url(created, "start"), headers=WORKER).status_code == 200
    assert client.post(_job_url(created, "start"), headers=WORKER).status_code == 409


def test_complete_rejects_bad_glb_paths(client: TestClient, storage: LocalStorage) -> None:
    created = _create(client)
    client.post(_job_url(created, "start"), headers=WORKER)
    storage.save("other-garment/x.glb", b"x")
    for path in ["../etc/passwd.glb", "other-garment/x.glb", f"{created['id']}/model.obj"]:
        response = client.post(
            _job_url(created, "complete"), json={"glb_path": path, "result": RESULT}, headers=WORKER
        )
        assert response.status_code == 400, path
        assert response.json()["error"]["code"] == "INVALID_GLB_PATH"


def test_complete_rejects_a_missing_file(client: TestClient) -> None:
    created = _create(client)
    client.post(_job_url(created, "start"), headers=WORKER)
    response = client.post(
        _job_url(created, "complete"),
        json={"glb_path": f"{created['id']}/garment.glb", "result": RESULT},
        headers=WORKER,
    )
    assert response.json()["error"]["code"] == "GLB_NOT_FOUND"


def test_fail_marks_job_and_garment_failed(client: TestClient) -> None:
    created = _create(client)
    client.post(_job_url(created, "start"), headers=WORKER)
    body = {"error_code": "background_unclear", "message": "Could not separate cloth from wall"}
    failed = client.post(_job_url(created, "fail"), json=body, headers=WORKER)
    assert failed.status_code == 200
    assert failed.json()["error_code"] == "background_unclear"
    garment = client.get(f"/api/v1/garments/{created['id']}", headers=ADMIN).json()
    assert garment["status"] == "failed"
    assert client.post(_job_url(created, "fail"), json=body, headers=WORKER).status_code == 409


def test_fail_rejects_unknown_error_codes(client: TestClient) -> None:
    created = _create(client)
    response = client.post(
        _job_url(created, "fail"), json={"error_code": "oops", "message": "x"}, headers=WORKER
    )
    assert response.status_code == 422
