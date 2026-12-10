from pathlib import Path

import pytest

from app.services.storage import LocalStorage, is_safe_relative_path


@pytest.mark.parametrize("path", ["a/b.jpg", "123e4567/photo_front.jpg"])
def test_safe_paths(path: str) -> None:
    assert is_safe_relative_path(path)


@pytest.mark.parametrize(
    "path", ["", "/etc/passwd", "../x", "a/../b", "a//b", "a\\b", "./a", "a/\x00b"]
)
def test_unsafe_paths(path: str) -> None:
    assert not is_safe_relative_path(path)


def test_save_describe_exists_and_no_partial_files(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path)
    storage.save("g1/a.bin", b"hello")
    assert storage.exists("g1/a.bin")
    size, digest = storage.describe("g1/a.bin")
    assert size == 5
    assert digest == "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
    assert [p.name for p in (tmp_path / "g1").iterdir()] == ["a.bin"]


def test_rejects_escaping_the_root(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path / "root")
    with pytest.raises(ValueError, match="Unsafe"):
        storage.save("../outside.bin", b"x")


def test_delete_tree_removes_everything(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path)
    storage.save("g1/a.bin", b"1")
    storage.save("g1/b.bin", b"2")
    storage.delete_tree("g1")
    assert not (tmp_path / "g1").exists()
