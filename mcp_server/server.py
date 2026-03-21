"""MCP server exposing AI Legal Guru RAG capabilities."""

import json

from fastmcp import FastMCP

from mcp_server.client import LegalAPIClient

mcp = FastMCP(
    "AI Legal Guru",
    instructions=(
        "Indian legal knowledge base covering 1,239 sections across 8 law codes: "
        "BNS, IPC, Constitution, MVA, CrPC, BNSS, TPA, RERA. "
        "Supports translations in 11 Indian languages. "
        "Use search_legal_sections as the primary tool for legal queries."
    ),
)

api = LegalAPIClient()

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

LANGUAGE_HELP = (
    "Language code: 'en' (default), 'hi' (Hindi), 'bn' (Bengali), "
    "'te' (Telugu), 'mr' (Marathi), 'ta' (Tamil), 'gu' (Gujarati), "
    "'kn' (Kannada), 'ml' (Malayalam), 'pa' (Punjabi), 'or' (Odia), 'ur' (Urdu)."
)


def _fmt_section_brief(s: dict) -> str:
    """Format a section summary as a markdown line."""
    bail = ""
    if s.get("is_bailable") is True:
        bail = " (Bailable)"
    elif s.get("is_bailable") is False:
        bail = " (Non-Bailable)"
    chapter = f" | Ch: {s['chapter']}" if s.get("chapter") else ""
    return f"- **{s.get('law_code', '')} § {s.get('section_number', '')}** — {s.get('title', '')}{bail}{chapter}"


def _fmt_section_detail(s: dict) -> str:
    """Format full section detail as markdown."""
    lines = [
        f"# {s.get('law_code', '')} § {s.get('section_number', '')} — {s.get('title', '')}",
    ]
    if s.get("chapter"):
        lines.append(f"**Chapter**: {s['chapter']}")
    if s.get("is_bailable") is not None:
        lines.append(f"**Bailable**: {'Yes' if s['is_bailable'] else 'No'}")
    if s.get("is_cognizable") is not None:
        lines.append(f"**Cognizable**: {'Yes' if s['is_cognizable'] else 'No'}")
    if s.get("bns_equivalent"):
        lines.append(f"**BNS Equivalent**: {s['bns_equivalent']}")
    if s.get("ipc_equivalent"):
        lines.append(f"**IPC Equivalent**: {s['ipc_equivalent']}")

    lines.append("")
    if s.get("description"):
        lines.append(f"## Description\n{s['description']}")
    if s.get("simplified_text"):
        lines.append(f"## Simplified Explanation\n{s['simplified_text']}")
    if s.get("punishment"):
        lines.append(f"## Punishment\n{s['punishment']}")

    if s.get("categories"):
        cats = ", ".join(c.get("name", "") for c in s["categories"])
        lines.append(f"## Categories\n{cats}")

    if s.get("case_laws"):
        lines.append("## Related Case Laws")
        for cl in s["case_laws"]:
            year = f" ({cl['year']})" if cl.get("year") else ""
            court = f" [{cl['court']}]" if cl.get("court") else ""
            lines.append(f"- **{cl.get('case_name', '')}**{year}{court}")
            if cl.get("citation"):
                lines.append(f"  Citation: {cl['citation']}")
            if cl.get("summary"):
                lines.append(f"  {cl['summary']}")

    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Tools
# ---------------------------------------------------------------------------


@mcp.tool(
    annotations={"readOnlyHint": True},
)
async def search_legal_sections(query: str, language: str = "en") -> str:
    """Search Indian legal sections using RAG-powered semantic search.

    This is the primary tool for answering legal questions. It uses vector
    similarity + full-text search to find the most relevant sections from
    BNS, IPC, Constitution, MVA, CrPC, BNSS, TPA, and RERA.

    Args:
        query: Natural-language legal question (e.g. "punishment for theft",
               "what is Section 302 BNS", "dowry laws").
        language: Language code for translated results. 'en' (default), 'hi', 'bn',
                  'te', 'mr', 'ta', 'gu', 'kn', 'ml', 'pa', 'or', 'ur'.
    """
    try:
        data = await api.get_rag_context(query, language)
    except Exception as e:
        return f"Error searching legal sections: {type(e).__name__}: {e}"

    sections = data.get("sections", [])
    context = data.get("context", "")

    lines = [f"## Search Results for: {query}\n"]
    if sections:
        lines.append(f"**{len(sections)} relevant section(s) found:**\n")
        for s in sections:
            lines.append(
                f"- **{s.get('law_code', '')} § {s.get('section_number', '')}** — {s.get('title', '')}"
            )
        lines.append("")

    if context:
        lines.append("## Legal Context\n")
        lines.append(context)

    return "\n".join(lines)


@mcp.tool(
    annotations={"readOnlyHint": True},
)
async def get_legal_section(section_id: str, language: str = "en") -> str:
    """Get full details of a specific legal section by its UUID.

    Returns description, punishment, bailability, cognizability, related case
    laws, categories, and cross-references (BNS↔IPC equivalents).

    Args:
        section_id: UUID of the legal section.
        language: Language code for translated results. 'en' (default), 'hi', 'bn',
                  'te', 'mr', 'ta', 'gu', 'kn', 'ml', 'pa', 'or', 'ur'.
    """
    try:
        data = await api.get_section(section_id, language)
    except Exception as e:
        return f"Error fetching section: {type(e).__name__}: {e}"
    return _fmt_section_detail(data)


@mcp.tool(
    annotations={"readOnlyHint": True},
)
async def list_legal_sections(
    law_code: str | None = None,
    category_slug: str | None = None,
    search: str | None = None,
    chapter: str | None = None,
    is_bailable: bool | None = None,
    language: str = "en",
    page: int = 1,
    size: int = 20,
) -> str:
    """Browse and filter legal sections with pagination.

    Use this to list sections by law code, category, chapter, or bailability.

    Args:
        law_code: Filter by law code — BNS, IPC, CONSTITUTION, MVA, CrPC, BNSS, TPA, or RERA.
        category_slug: Filter by category slug (use list_categories to discover slugs).
        search: Text search across section titles and content.
        chapter: Filter by chapter name/number.
        is_bailable: Filter bailable (true) or non-bailable (false) offences.
        language: Language code for translated results. 'en' (default), 'hi', 'bn',
                  'te', 'mr', 'ta', 'gu', 'kn', 'ml', 'pa', 'or', 'ur'.
        page: Page number (default 1).
        size: Results per page, 1-100 (default 20).
    """
    try:
        data = await api.list_sections(
            law_code=law_code,
            category_slug=category_slug,
            search=search,
            chapter=chapter,
            is_bailable=is_bailable,
            language=language,
            page=page,
            size=size,
        )
    except Exception as e:
        return f"Error listing sections: {type(e).__name__}: {e}"

    items = data.get("items", [])
    total = data.get("total", 0)
    pages = data.get("pages", 0)
    cur_page = data.get("page", page)

    lines = [f"## Legal Sections (page {cur_page}/{pages}, {total} total)\n"]
    if not items:
        lines.append("No sections found matching the filters.")
    else:
        for s in items:
            lines.append(_fmt_section_brief(s))

    return "\n".join(lines)


@mcp.tool(
    annotations={"readOnlyHint": True},
)
async def list_categories() -> str:
    """List all legal categories available in the knowledge base.

    Returns category names, slugs, and hierarchy. Use the slug values
    with list_legal_sections(category_slug=...) to filter sections.
    """
    try:
        data = await api.list_categories()
    except Exception as e:
        return f"Error fetching categories: {type(e).__name__}: {e}"

    if not data:
        return "No categories found."

    lines = ["## Legal Categories\n"]
    for cat in data:
        desc = f" — {cat['description']}" if cat.get("description") else ""
        parent = f" (parent: {cat['parent_id']})" if cat.get("parent_id") else ""
        lines.append(f"- **{cat.get('name', '')}** (`{cat.get('slug', '')}`){desc}{parent}")

    return "\n".join(lines)


@mcp.tool(
    annotations={"readOnlyHint": True},
)
async def get_bns_ipc_mapping() -> str:
    """Get the mapping between new BNS sections and old IPC sections.

    Shows which BNS (Bharatiya Nyaya Sanhita) sections correspond to
    which IPC (Indian Penal Code) sections and vice versa.
    """
    try:
        data = await api.get_bns_ipc_map()
    except Exception as e:
        return f"Error fetching BNS-IPC mapping: {type(e).__name__}: {e}"

    if not data:
        return "No BNS-IPC mapping data available."

    if isinstance(data, list):
        lines = ["## BNS ↔ IPC Section Mapping\n"]
        for entry in data:
            bns = entry.get("bns_section", "")
            ipc = entry.get("ipc_section", "")
            title = entry.get("title", "")
            lines.append(f"- BNS § {bns} ↔ IPC § {ipc} — {title}")
        return "\n".join(lines)

    return f"## BNS ↔ IPC Mapping\n\n```json\n{json.dumps(data, indent=2)}\n```"


@mcp.tool(
    annotations={"readOnlyHint": True},
)
async def search_all(query: str) -> str:
    """Unified search across all legal content — sections, case laws, and more.

    Use this for broad searches when you're not sure which type of legal
    content you're looking for.

    Args:
        query: Search query (minimum 2 characters).
    """
    try:
        data = await api.search_all(query)
    except Exception as e:
        return f"Error performing search: {type(e).__name__}: {e}"

    if not data:
        return f"No results found for: {query}"

    if isinstance(data, dict):
        lines = [f"## Search Results for: {query}\n"]

        if data.get("sections"):
            lines.append("### Legal Sections")
            for s in data["sections"]:
                lines.append(_fmt_section_brief(s))
            lines.append("")

        if data.get("case_laws"):
            lines.append("### Case Laws")
            for cl in data["case_laws"]:
                year = f" ({cl['year']})" if cl.get("year") else ""
                court = f" [{cl['court']}]" if cl.get("court") else ""
                lines.append(f"- **{cl.get('case_name', '')}**{year}{court}")
                if cl.get("summary"):
                    lines.append(f"  {cl['summary']}")
            lines.append("")

        if len(lines) == 1:
            lines.append("No results found.")

        return "\n".join(lines)

    return f"## Search Results\n\n```json\n{json.dumps(data, indent=2)}\n```"


if __name__ == "__main__":
    mcp.run(transport="stdio")
