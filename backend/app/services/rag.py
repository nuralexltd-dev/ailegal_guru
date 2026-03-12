import re
from sqlalchemy import select, or_, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.legal_section import LegalSection
from app.services.embedding import generate_embedding, translate_to_english


# Map common aliases to canonical law_code values
LAW_CODE_ALIASES: dict[str, str] = {
    "ipc": "IPC",
    "indian penal code": "IPC",
    "penal code": "IPC",
    "bns": "BNS",
    "bharatiya nyaya sanhita": "BNS",
    "nyaya sanhita": "BNS",
    "crpc": "CrPC",
    "cr.p.c": "CrPC",
    "code of criminal procedure": "CrPC",
    "criminal procedure": "CrPC",
    "bnss": "BNSS",
    "bharatiya nagarik suraksha sanhita": "BNSS",
    "nagarik suraksha": "BNSS",
    "iea": "IEA",
    "indian evidence act": "IEA",
    "evidence act": "IEA",
    "bsa": "BSA",
    "bharatiya sakshya adhiniyam": "BSA",
    "sakshya adhiniyam": "BSA",
    "mva": "MVA",
    "motor vehicles act": "MVA",
    "motor vehicle act": "MVA",
    "mv act": "MVA",
    "constitution": "CONSTITUTION",
    "constitution of india": "CONSTITUTION",
    "indian constitution": "CONSTITUTION",
}

# Words to strip when building search terms
FILLER_WORDS = {
    "what", "is", "the", "of", "in", "for", "a", "an", "and", "or", "to",
    "are", "was", "were", "be", "been", "being", "have", "has", "had",
    "do", "does", "did", "will", "would", "could", "should", "may", "might",
    "shall", "can", "about", "under", "section", "sec", "act", "tell", "me",
    "explain", "define", "describe", "please", "punishment", "penalty",
    "offence", "offense", "crime", "law", "legal", "india", "indian",
}

# Regex to match section references like "Section 302", "Sec 498A", "302 IPC", "IPC 420"
SECTION_PATTERN = re.compile(
    r"(?:section|sec\.?|s\.?)\s*(\d+[a-zA-Z]*)"   # "Section 302", "Sec 498A"
    r"|(\d+[a-zA-Z]*)\s+(?:ipc|bns|crpc|bnss|iea|bsa|mva)"  # "302 IPC"
    r"|(?:ipc|bns|crpc|bnss|iea|bsa|mva)\s+(\d+[a-zA-Z]*)",  # "IPC 302"
    re.IGNORECASE,
)


class RAGService:
    def __init__(self, db: AsyncSession):
        self.db = db

    def analyze_query(self, message: str) -> dict:
        """Parse user message to extract section numbers, law codes, and search terms."""
        message_lower = message.lower().strip()

        # Extract section numbers
        section_numbers: list[str] = []
        for match in SECTION_PATTERN.finditer(message):
            num = match.group(1) or match.group(2) or match.group(3)
            if num:
                section_numbers.append(num.upper())

        # Extract law codes
        law_codes: list[str] = []
        for alias, code in LAW_CODE_ALIASES.items():
            if alias in message_lower and code not in law_codes:
                law_codes.append(code)

        # Build search terms: strip filler words, section refs, and law code names
        words = re.findall(r"[a-zA-Z]+", message_lower)
        search_terms = [
            w for w in words
            if w not in FILLER_WORDS
            and w not in LAW_CODE_ALIASES
            and not w.isdigit()
        ]

        return {
            "section_numbers": section_numbers,
            "law_codes": law_codes,
            "search_terms": search_terms,
        }

    async def retrieve_sections(self, message: str, max_sections: int = 8) -> list[LegalSection]:
        """Multi-strategy retrieval of relevant legal sections."""
        analysis = self.analyze_query(message)
        seen_ids = set()
        results: list[LegalSection] = []

        async def _add(sections: list[LegalSection]):
            for s in sections:
                if s.id not in seen_ids and len(results) < max_sections:
                    seen_ids.add(s.id)
                    results.append(s)

        # Strategy 1: Exact section + law_code match
        if analysis["section_numbers"]:
            conditions = []
            for sec_num in analysis["section_numbers"]:
                if analysis["law_codes"]:
                    for code in analysis["law_codes"]:
                        conditions.append(
                            (LegalSection.section_number == sec_num)
                            & (LegalSection.law_code == code)
                        )
                else:
                    conditions.append(LegalSection.section_number == sec_num)

            if conditions:
                query = (
                    select(LegalSection)
                    .options(selectinload(LegalSection.case_laws))
                    .where(or_(*conditions))
                    .limit(max_sections)
                )
                result = await self.db.execute(query)
                await _add(list(result.scalars().all()))

        if len(results) >= max_sections:
            return results

        # Strategy 2: Vector similarity search (semantic)
        try:
            english_query = await translate_to_english(message)
            query_embedding = await generate_embedding(english_query)
            query = (
                select(LegalSection)
                .options(selectinload(LegalSection.case_laws))
                .where(LegalSection.embedding.is_not(None))
                .order_by(LegalSection.embedding.cosine_distance(query_embedding))
                .limit(max_sections - len(results))
            )
            if analysis["law_codes"]:
                query = query.where(LegalSection.law_code.in_(analysis["law_codes"]))
            result = await self.db.execute(query)
            await _add(list(result.scalars().all()))
        except Exception:
            pass  # Fall through to keyword search if embedding fails

        if len(results) >= max_sections:
            return results

        # Strategy 3: Full-text search using tsvector + GIN index
        search_text = " ".join(analysis["search_terms"]) if analysis["search_terms"] else message
        if search_text.strip():
            # Build tsquery: join words with & for AND matching
            ts_terms = re.findall(r"[a-zA-Z]+", search_text)
            if ts_terms:
                ts_query_str = " & ".join(ts_terms)
                query = (
                    select(LegalSection)
                    .options(selectinload(LegalSection.case_laws))
                    .where(
                        LegalSection.search_vector.op("@@")(
                            func.to_tsquery("english", ts_query_str)
                        )
                    )
                )
                # Filter by law code if specified
                if analysis["law_codes"]:
                    query = query.where(LegalSection.law_code.in_(analysis["law_codes"]))
                query = query.limit(max_sections)
                result = await self.db.execute(query)
                await _add(list(result.scalars().all()))

        if len(results) >= max_sections:
            return results

        # Strategy 4: ILIKE title fallback
        if analysis["search_terms"]:
            title_query = "%" + "%".join(analysis["search_terms"][:3]) + "%"
            query = (
                select(LegalSection)
                .options(selectinload(LegalSection.case_laws))
                .where(LegalSection.title.ilike(title_query))
            )
            if analysis["law_codes"]:
                query = query.where(LegalSection.law_code.in_(analysis["law_codes"]))
            query = query.limit(max_sections - len(results))
            result = await self.db.execute(query)
            await _add(list(result.scalars().all()))

        if len(results) >= max_sections:
            return results

        # Strategy 5: Raw message search as safety net
        if not results:
            raw_terms = re.findall(r"[a-zA-Z]+", message.lower())
            raw_terms = [w for w in raw_terms if w not in FILLER_WORDS and len(w) > 2]
            if raw_terms:
                ts_query_str = " | ".join(raw_terms[:5])  # OR matching for broader results
                try:
                    query = (
                        select(LegalSection)
                        .options(selectinload(LegalSection.case_laws))
                        .where(
                            LegalSection.search_vector.op("@@")(
                                func.to_tsquery("english", ts_query_str)
                            )
                        )
                        .limit(max_sections)
                    )
                    result = await self.db.execute(query)
                    await _add(list(result.scalars().all()))
                except Exception:
                    pass  # tsquery can fail on unusual input; skip gracefully

        return results

    def format_context(self, sections: list[LegalSection]) -> str:
        """Format retrieved sections into a structured context block for the LLM."""
        if not sections:
            return ""

        blocks: list[str] = []
        for i, s in enumerate(sections, 1):
            lines = [f"[{i}] {s.law_code} - Section {s.section_number}: {s.title}"]

            if s.chapter:
                lines.append(f"Chapter: {s.chapter}")

            content = s.simplified_text or s.description
            if content:
                # Truncate very long content to keep context manageable
                if len(content) > 600:
                    content = content[:600] + "..."
                lines.append(f"Content: {content}")

            if s.punishment:
                lines.append(f"Punishment: {s.punishment}")

            bail_parts = []
            if s.is_bailable is not None:
                bail_parts.append(f"Bailable: {'Yes' if s.is_bailable else 'No'}")
            if s.is_cognizable is not None:
                bail_parts.append(f"Cognizable: {'Yes' if s.is_cognizable else 'No'}")
            if bail_parts:
                lines.append(" | ".join(bail_parts))

            if s.bns_equivalent:
                lines.append(f"BNS Equivalent: Section {s.bns_equivalent}")
            if s.ipc_equivalent:
                lines.append(f"IPC Equivalent: Section {s.ipc_equivalent}")

            if s.case_laws:
                case_strs = []
                for cl in s.case_laws[:3]:  # Limit to 3 case laws per section
                    case_str = cl.case_name
                    if cl.year:
                        case_str += f" ({cl.year})"
                    case_strs.append(case_str)
                lines.append(f"Case Laws: {'; '.join(case_strs)}")

            blocks.append("\n".join(lines))

        return "\n\n---\n\n".join(blocks)
