import hashlib
import os
import shutil
from pathlib import Path
from typing import Protocol


def is_safe_relative_path(path: str) -> bool:
    """Reject absolute paths, traversal, backslashes and empty segments."""
    if not path or path.startswith("/") or "\\" in path or "\x00" in path:
        return False
    return all(part not in ("", ".", "..") for part in path.split("/"))


class Storage(Protocol):
    def save(self, relative_path: str, data: bytes) -> None: ...
    def exists(self, relative_path: str) -> bool: ...
    def describe(self, relative_path: str) -> tuple[int, str]: ...
    def delete_tree(self, relative_dir: str) -> None: ...


class LocalStorage:
    """Files on a (shared) volume. Paths are always relative to, and confined in, the root."""

    def __init__(self, root: str | Path) -> None:
        self.root = Path(root).resolve()

    def _resolve(self, relative_path: str) -> Path:
        if not is_safe_relative_path(relative_path):
            msg = f"Unsafe storage path: {relative_path!r}"
            raise ValueError(msg)
        target = (self.root / relative_path).resolve()
        if not target.is_relative_to(self.root):
            msg = f"Path escapes storage root: {relative_path!r}"
            raise ValueError(msg)
        return target

    def save(self, relative_path: str, data: bytes) -> None:
        target = self._resolve(relative_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        partial = target.with_name(target.name + ".part")
        partial.write_bytes(data)
        os.replace(partial, target)  # atomic: readers never see half-written files

    def exists(self, relative_path: str) -> bool:
        return self._resolve(relative_path).is_file()

    def describe(self, relative_path: str) -> tuple[int, str]:
        """Return (size in bytes, sha256 hex digest) without loading the file into memory."""
        digest = hashlib.sha256()
        size = 0
        with self._resolve(relative_path).open("rb") as handle:
            while chunk := handle.read(1024 * 1024):
                digest.update(chunk)
                size += len(chunk)
        return size, digest.hexdigest()

    def delete_tree(self, relative_dir: str) -> None:
        shutil.rmtree(self._resolve(relative_dir), ignore_errors=True)
