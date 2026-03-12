"""HTTP client wrapping the AI Legal Guru backend API."""

import os
from typing import Any

import httpx

BACKEND_URL = os.environ.get("LEGAL_BACKEND_URL", "http://localhost:8005")


class LegalAPIClient:
    """Async HTTP client for the Legal Guru FastAPI backend."""

    def __init__(self) -> None:
        self._client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                base_url=BACKEND_URL,
                timeout=30.0,
            )
        return self._client

    async def close(self) -> None:
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    # --- API methods ---

    async def get_rag_context(
        self, query: str, language: str = "en"
    ) -> dict[str, Any]:
        """POST /api/v1/chat/rag-context — semantic search over legal sections."""
        client = await self._get_client()
        resp = await client.post(
            "/api/v1/chat/rag-context",
            json={"query": query, "language": language},
        )
        resp.raise_for_status()
        return resp.json()

    async def get_section(
        self, section_id: str, language: str = "en"
    ) -> dict[str, Any]:
        """GET /api/v1/legal/sections/{id} — full section detail."""
        client = await self._get_client()
        resp = await client.get(
            f"/api/v1/legal/sections/{section_id}",
            params={"language": language},
        )
        resp.raise_for_status()
        return resp.json()

    async def list_sections(
        self,
        law_code: str | None = None,
        category_slug: str | None = None,
        search: str | None = None,
        chapter: str | None = None,
        is_bailable: bool | None = None,
        language: str = "en",
        page: int = 1,
        size: int = 20,
    ) -> dict[str, Any]:
        """GET /api/v1/legal/sections — browse/filter with pagination."""
        client = await self._get_client()
        params: dict[str, Any] = {"language": language, "page": page, "size": size}
        if law_code is not None:
            params["law_code"] = law_code
        if category_slug is not None:
            params["category_slug"] = category_slug
        if search is not None:
            params["search"] = search
        if chapter is not None:
            params["chapter"] = chapter
        if is_bailable is not None:
            params["is_bailable"] = is_bailable
        resp = await client.get("/api/v1/legal/sections", params=params)
        resp.raise_for_status()
        return resp.json()

    async def list_categories(self) -> list[dict[str, Any]]:
        """GET /api/v1/legal/categories — all legal categories."""
        client = await self._get_client()
        resp = await client.get("/api/v1/legal/categories")
        resp.raise_for_status()
        return resp.json()

    async def get_bns_ipc_map(self) -> Any:
        """GET /api/v1/legal/bns-ipc-map — BNS↔IPC cross-reference."""
        client = await self._get_client()
        resp = await client.get("/api/v1/legal/bns-ipc-map")
        resp.raise_for_status()
        return resp.json()

    async def search_all(self, query: str) -> Any:
        """GET /api/v1/search — unified search across all content."""
        client = await self._get_client()
        resp = await client.get("/api/v1/search", params={"q": query})
        resp.raise_for_status()
        return resp.json()
