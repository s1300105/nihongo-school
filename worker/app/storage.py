"""File storage: Supabase Storage in production, a local folder in development and tests."""

from __future__ import annotations

from pathlib import Path
from typing import Protocol
from urllib.parse import quote

import httpx


class Storage(Protocol):
    def upload(self, bucket: str, path: str, data: bytes, content_type: str) -> None: ...
    def download(self, bucket: str, path: str) -> bytes: ...
    def delete(self, bucket: str, paths: list[str]) -> None: ...


class SupabaseStorage:
    def __init__(self, url: str, service_role_key: str, timeout: float = 120.0):
        self.base = url.rstrip("/") + "/storage/v1"
        self.headers = {"Authorization": f"Bearer {service_role_key}", "apikey": service_role_key}
        self.timeout = timeout

    def _url(self, bucket: str, path: str) -> str:
        return f"{self.base}/object/{bucket}/{quote(path)}"

    def upload(self, bucket: str, path: str, data: bytes, content_type: str) -> None:
        r = httpx.post(
            self._url(bucket, path),
            content=data,
            timeout=self.timeout,
            headers={**self.headers, "Content-Type": content_type, "x-upsert": "true"},
        )
        r.raise_for_status()

    def download(self, bucket: str, path: str) -> bytes:
        r = httpx.get(self._url(bucket, path), headers=self.headers, timeout=self.timeout)
        r.raise_for_status()
        return r.content

    def delete(self, bucket: str, paths: list[str]) -> None:
        if not paths:
            return
        r = httpx.request(
            "DELETE",
            f"{self.base}/object/{bucket}",
            json={"prefixes": paths},
            headers=self.headers,
            timeout=self.timeout,
        )
        r.raise_for_status()


class LocalStorage:
    def __init__(self, root: str | Path):
        self.root = Path(root)

    def _path(self, bucket: str, path: str) -> Path:
        p = (self.root / bucket / path).resolve()
        if not str(p).startswith(str(self.root.resolve())):
            raise ValueError("path escapes the storage folder")
        return p

    def upload(self, bucket: str, path: str, data: bytes, content_type: str) -> None:
        p = self._path(bucket, path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)

    def download(self, bucket: str, path: str) -> bytes:
        return self._path(bucket, path).read_bytes()

    def delete(self, bucket: str, paths: list[str]) -> None:
        for path in paths:
            self._path(bucket, path).unlink(missing_ok=True)

    def exists(self, bucket: str, path: str) -> bool:
        return self._path(bucket, path).exists()
