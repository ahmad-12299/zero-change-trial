import uuid
from typing import Any

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import app
from app.services.storage import LocalStorage
from tests.conftest import ADMIN, FakeQueue, image_bytes

URL = "/api/v1/garments"


def upload(client: TestClient, **overrides: Any) -> Any:
    files: dict[str, Any] = {
        "front": ("front.jpg", image_bytes(), "image/jpeg"),
        "back": ("back.jpg", image_bytes(), "image/jpeg"),
    }
    data = {"name": "Eid Kameez", "category": "female_kameez"}
    for key, value in overrides.items():
        if key in ("name", "category"):
            data[key] = value
        elif value is None:
            files.pop(key, None)
        else:
            files[key] = value
    return client.post(URL, data=data, files=files, headers=ADMIN)


def test_upload_creates_garment_assets_and_job(
    client: TestClient, queue: FakeQueue, storage: LocalStorage
) -> None:
    response = upload(client)
    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "uploaded"
    assert {a["kind"] for a in body["assets"]} == {"photo_front", "photo_back"}
    assert body["latest_job"]["status"] == "queued"
    assert response.headers["location"] == f"{URL}/{body['id']}"
    assert queue.pushed == [uuid.UUID(body["latest_job"]["id"])]
    assert storage.exists(f"{body['id']}/photo_front.jpg")


def test_optional_side_photos_are_stored(client: TestClient) -> None:
    side = ("left.png", image_bytes(fmt="PNG"), "image/png")
    body = upload(client, left=side).json()
    assert {a["kind"] for a in body["assets"]} == {"photo_front", "photo_back", "photo_left"}


def test_requires_the_admin_token(client: TestClient) -> None:
    assert client.get(URL).status_code == 401
    assert client.get(URL, headers={"Authorization": "Bearer nope"}).status_code == 401
    assert client.get(URL, headers={"Authorization": f"Basic {'a' * 32}"}).status_code == 401


def test_endpoint_is_closed_when_no_admin_token_is_configured(client: TestClient) -> None:
    app.dependency_overrides[get_settings] = lambda: Settings(
        database_url="sqlite://",
        redis_url="redis://x",
        jwt_secret="s",
        admin_api_token=None,  # explicit: the test environment sets one
    )
    response = client.get(URL, headers=ADMIN)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "AUTH_NOT_CONFIGURED"


def test_missing_required_photo_is_rejected(client: TestClient) -> None:
    assert upload(client, back=None).status_code == 422


def test_non_image_is_rejected_and_nothing_is_saved(client: TestClient, queue: FakeQueue) -> None:
    response = upload(client, back=("back.jpg", b"not an image", "image/jpeg"))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "PHOTO_NOT_AN_IMAGE"
    assert queue.pushed == []
    assert client.get(URL, headers=ADMIN).json()["total"] == 0


def test_invalid_category_and_blank_name_are_rejected(client: TestClient) -> None:
    assert upload(client, category="spacesuit").status_code == 422
    assert upload(client, name="").status_code == 422


def test_queue_outage_marks_the_job_failed(client: TestClient, queue: FakeQueue) -> None:
    queue.down = True
    response = upload(client)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "QUEUE_UNAVAILABLE"
    listed = client.get(URL, headers=ADMIN).json()
    assert listed["total"] == 1
    assert listed["items"][0]["status"] == "failed"
    assert listed["items"][0]["latest_job"]["error_code"] == "queue_unavailable"


def test_list_is_paginated_newest_first(client: TestClient) -> None:
    for index in range(3):
        upload(client, name=f"Suit {index}")
    page = client.get(URL, params={"limit": 2, "offset": 0}, headers=ADMIN).json()
    assert (page["total"], len(page["items"])) == (3, 2)
    assert page["items"][0]["name"] == "Suit 2"
    assert client.get(URL, params={"limit": 0}, headers=ADMIN).status_code == 422


def test_get_garment_and_job(client: TestClient) -> None:
    created = upload(client).json()
    fetched = client.get(f"{URL}/{created['id']}", headers=ADMIN)
    assert fetched.status_code == 200
    job = client.get(f"/api/v1/jobs/{created['latest_job']['id']}", headers=ADMIN)
    assert job.json()["garment_id"] == created["id"]


def test_unknown_ids(client: TestClient) -> None:
    missing = client.get(f"{URL}/{uuid.uuid4()}", headers=ADMIN)
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "NOT_FOUND"
    assert client.get(f"{URL}/not-a-uuid", headers=ADMIN).status_code == 422
