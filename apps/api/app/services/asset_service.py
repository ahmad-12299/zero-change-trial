"""Validation of uploaded photos. Never trust file name or Content-Type: sniff the bytes."""

import hashlib
import io
from dataclasses import dataclass
from typing import BinaryIO

from PIL import Image, UnidentifiedImageError

from app.core.errors import InvalidUploadError

_FORMATS = {
    "JPEG": ("image/jpeg", "jpg"),
    "PNG": ("image/png", "png"),
    "WEBP": ("image/webp", "webp"),
}
_CHUNK = 64 * 1024


@dataclass(frozen=True)
class ValidatedPhoto:
    data: bytes
    content_type: str
    extension: str
    width: int
    height: int
    sha256: str


def read_limited(file: BinaryIO, max_bytes: int, label: str) -> bytes:
    """Read at most max_bytes; fail fast instead of buffering an arbitrarily large body."""
    buffer = bytearray()
    while chunk := file.read(_CHUNK):
        buffer.extend(chunk)
        if len(buffer) > max_bytes:
            raise InvalidUploadError(
                "PHOTO_TOO_LARGE", f"{label} photo is larger than {max_bytes // (1024 * 1024)} MB"
            )
    if not buffer:
        raise InvalidUploadError("PHOTO_EMPTY", f"{label} photo is empty")
    return bytes(buffer)


def validate_photo(data: bytes, label: str, *, min_side_px: int, max_pixels: int) -> ValidatedPhoto:
    try:
        image = Image.open(io.BytesIO(data))
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError) as exc:
        raise InvalidUploadError(
            "PHOTO_NOT_AN_IMAGE", f"{label} file is not a valid image"
        ) from exc

    fmt = image.format or ""
    if fmt not in _FORMATS:
        raise InvalidUploadError(
            "PHOTO_UNSUPPORTED_FORMAT",
            f"{label} photo must be JPEG, PNG or WebP (got {fmt or '?'})",
        )
    width, height = image.size
    if width * height > max_pixels:
        raise InvalidUploadError("PHOTO_TOO_MANY_PIXELS", f"{label} photo has too many pixels")
    if min(width, height) < min_side_px:
        raise InvalidUploadError(
            "PHOTO_TOO_SMALL", f"{label} photo must be at least {min_side_px}px on its short side"
        )
    try:
        image.verify()  # structural check without decoding the whole picture
    except Exception as exc:
        raise InvalidUploadError("PHOTO_CORRUPT", f"{label} photo is corrupt") from exc

    content_type, extension = _FORMATS[fmt]
    return ValidatedPhoto(
        data=data,
        content_type=content_type,
        extension=extension,
        width=width,
        height=height,
        sha256=hashlib.sha256(data).hexdigest(),
    )
