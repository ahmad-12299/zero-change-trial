import io

import pytest
from PIL import Image

from app.core.errors import InvalidUploadError
from app.services.asset_service import read_limited, validate_photo
from tests.conftest import image_bytes

LIMITS = {"min_side_px": 512, "max_pixels": 40_000_000}


@pytest.mark.parametrize(
    ("fmt", "content_type", "ext"),
    [("JPEG", "image/jpeg", "jpg"), ("PNG", "image/png", "png"), ("WEBP", "image/webp", "webp")],
)
def test_accepts_supported_formats(fmt: str, content_type: str, ext: str) -> None:
    photo = validate_photo(image_bytes(fmt=fmt), "front", **LIMITS)
    assert (photo.content_type, photo.extension) == (content_type, ext)
    assert (photo.width, photo.height) == (800, 1000)
    assert len(photo.sha256) == 64


def _code(data: bytes, **overrides: int) -> str:
    with pytest.raises(InvalidUploadError) as info:
        validate_photo(data, "front", **{**LIMITS, **overrides})
    return info.value.code


def test_rejects_non_images() -> None:
    assert _code(b"%PDF-1.7 definitely not a picture") == "PHOTO_NOT_AN_IMAGE"


def test_rejects_unsupported_format() -> None:
    assert _code(image_bytes(fmt="GIF")) == "PHOTO_UNSUPPORTED_FORMAT"


def test_rejects_small_photos() -> None:
    assert _code(image_bytes(300, 900)) == "PHOTO_TOO_SMALL"


def test_rejects_too_many_pixels() -> None:
    assert _code(image_bytes(1000, 1000), max_pixels=500_000) == "PHOTO_TOO_MANY_PIXELS"


def test_rejects_truncated_files() -> None:
    buffer = io.BytesIO()
    Image.effect_noise((900, 900), 80).convert("RGB").save(buffer, format="PNG")
    data = buffer.getvalue()
    assert _code(data[: len(data) // 2]) == "PHOTO_CORRUPT"


def test_read_limited_stops_at_the_limit() -> None:
    with pytest.raises(InvalidUploadError) as info:
        read_limited(io.BytesIO(b"x" * 5000), 1000, "front")
    assert info.value.code == "PHOTO_TOO_LARGE"


def test_read_limited_rejects_empty_and_returns_small_files() -> None:
    with pytest.raises(InvalidUploadError) as info:
        read_limited(io.BytesIO(b""), 1000, "front")
    assert info.value.code == "PHOTO_EMPTY"
    assert read_limited(io.BytesIO(b"abc"), 1000, "front") == b"abc"
