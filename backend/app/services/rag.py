import re
from sqlalchemy import select, or_, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload, load_only
from app.models.legal_section import LegalSection
from app.services.embedding import generate_embedding, translate_to_english, translate_to_language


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
    "tpa": "TPA",
    "transfer of property": "TPA",
    "transfer of property act": "TPA",
    "property act": "TPA",
    "rera": "RERA",
    "real estate": "RERA",
    "real estate regulation": "RERA",
    "it act": "IT_ACT",
    "information technology act": "IT_ACT",
    "information technology": "IT_ACT",
    "cyber": "IT_ACT",
    "cyber crime": "IT_ACT",
    "consumer protection": "CONSUMER_PROTECTION",
    "consumer protection act": "CONSUMER_PROTECTION",
    "consumer": "CONSUMER_PROTECTION",
    "dv act": "DV_ACT",
    "domestic violence": "DV_ACT",
    "domestic violence act": "DV_ACT",
    "ni act": "NI_ACT",
    "negotiable instruments": "NI_ACT",
    "negotiable instruments act": "NI_ACT",
    "cheque bounce": "NI_ACT",
    "cheque dishonour": "NI_ACT",
    "arbitration": "ARBITRATION",
    "arbitration act": "ARBITRATION",
    "arbitration and conciliation": "ARBITRATION",
    "labour code": "LABOUR_CODES",
    "labour codes": "LABOUR_CODES",
    "labour law": "LABOUR_CODES",
    "labor code": "LABOUR_CODES",
    "pocso": "POCSO",
    "pocso act": "POCSO",
    "protection of children": "POCSO",
    "sc st act": "SC_ST_ACT",
    "sc/st act": "SC_ST_ACT",
    "atrocities act": "SC_ST_ACT",
    "scheduled caste": "SC_ST_ACT",
    "scheduled tribe": "SC_ST_ACT",
    "hindu marriage": "HINDU_MARRIAGE",
    "hindu marriage act": "HINDU_MARRIAGE",
    "hindu divorce": "HINDU_MARRIAGE",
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

# Well-known section numbers that are commonly referenced without "Section" prefix
# These are so iconic they're used as bare numbers in conversation (e.g., "498A case", "302 murder")
WELL_KNOWN_SECTIONS = {
    "302", "304", "304A", "307", "376", "420", "498A", "506", "34", "120B",
    "354", "375", "395", "396", "397", "406", "415", "467", "468", "471",
    "138",  # NI Act cheque bounce
    "66A",  # IT Act (struck down)
}

# Regex to match section references like "Section 302", "Sec 498A", "302 IPC", "IPC 420"
LAW_CODE_PATTERN = r"ipc|bns|crpc|bnss|iea|bsa|mva|rera|tpa|pocso|ni\s*act|it\s*act"
SECTION_PATTERN = re.compile(
    r"(?:section|sec\.?|s\.?)\s*(\d+[a-zA-Z]*)"   # "Section 302", "Sec 498A"
    rf"|(\d+[a-zA-Z]*)\s+(?:{LAW_CODE_PATTERN})"  # "302 IPC"
    rf"|(?:{LAW_CODE_PATTERN})\s+(\d+[a-zA-Z]*)"  # "IPC 302"
    r"|(?<!\w)(\d+[a-zA-Z]+)(?!\w)",              # Bare alphanumeric like "498A", "304A" (number+letter)
    re.IGNORECASE,
)


class RAGService:
    def __init__(self, db: AsyncSession):
        self.db = db

    def _base_query(self):
        """Base LegalSection query without hydrating the pgvector embedding payload."""
        return (
            select(LegalSection)
            .options(
                load_only(
                    LegalSection.id,
                    LegalSection.law_code,
                    LegalSection.section_number,
                    LegalSection.title,
                    LegalSection.description,
                    LegalSection.simplified_text,
                    LegalSection.punishment,
                    LegalSection.is_bailable,
                    LegalSection.is_cognizable,
                    LegalSection.bns_equivalent,
                    LegalSection.ipc_equivalent,
                    LegalSection.chapter,
                    LegalSection.search_vector,
                    LegalSection.amended_on,
                    LegalSection.is_repealed,
                    LegalSection.repealed_on,
                    LegalSection.superseded_by,
                    LegalSection.amendment_notes,
                    LegalSection.created_at,
                ),
                selectinload(LegalSection.case_laws),
            )
        )

    def analyze_query(self, message: str) -> dict:
        """Parse user message to extract section numbers, law codes, and search terms."""
        message_lower = message.lower().strip()

        # Extract section numbers
        section_numbers: list[str] = []
        for match in SECTION_PATTERN.finditer(message):
            num = match.group(1) or match.group(2) or match.group(3) or match.group(4)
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
        import asyncio

        # Analyze original message first (fast, no LLM) for section numbers/law codes
        original_analysis = self.analyze_query(message)

        seen_ids = set()
        results: list[LegalSection] = []

        async def _add(sections: list[LegalSection]):
            for s in sections:
                if s.id not in seen_ids and len(results) < max_sections:
                    seen_ids.add(s.id)
                    results.append(s)

        # Strategy 1: Exact section + law_code match (instant DB lookup, no LLM needed)
        if original_analysis["section_numbers"]:
            conditions = []
            for sec_num in original_analysis["section_numbers"]:
                if original_analysis["law_codes"]:
                    for code in original_analysis["law_codes"]:
                        conditions.append(
                            (LegalSection.section_number == sec_num)
                            & (LegalSection.law_code == code)
                        )
                else:
                    conditions.append(LegalSection.section_number == sec_num)

            if conditions:
                query = (
                    self._base_query()
                    .where(or_(*conditions))
                    .limit(max_sections)
                )
                result = await self.db.execute(query)
                await _add(list(result.scalars().all()))

        if len(results) >= max_sections:
            return results

        # Translate to English (needed for embedding + text search) in parallel with nothing blocking
        english_message = await translate_to_english(message)
        analysis = self.analyze_query(english_message)

        # Merge: prefer original section numbers/law codes (already extracted above)
        if original_analysis["section_numbers"] and not analysis["section_numbers"]:
            analysis["section_numbers"] = original_analysis["section_numbers"]
        if original_analysis["law_codes"] and not analysis["law_codes"]:
            analysis["law_codes"] = original_analysis["law_codes"]

        # If exact match found new sections after translation, try again
        if analysis["section_numbers"] and not original_analysis["section_numbers"]:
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
                    self._base_query()
                    .where(or_(*conditions))
                    .limit(max_sections)
                )
                result = await self.db.execute(query)
                await _add(list(result.scalars().all()))

        if len(results) >= max_sections:
            return results

        # Run vector search and full-text search in PARALLEL
        async def _vector_search():
            try:
                query_embedding = await generate_embedding(english_message)
                query = (
                    self._base_query()
                    .where(LegalSection.embedding.is_not(None))
                    .order_by(LegalSection.embedding.cosine_distance(query_embedding))
                    .limit(max_sections)
                )
                if analysis["law_codes"]:
                    query = query.where(LegalSection.law_code.in_(analysis["law_codes"]))
                result = await self.db.execute(query)
                return list(result.scalars().all())
            except Exception:
                return []

        async def _fulltext_search():
            search_text = " ".join(analysis["search_terms"]) if analysis["search_terms"] else english_message
            if not search_text.strip():
                return []
            ts_terms = re.findall(r"[a-zA-Z]+", search_text)
            if not ts_terms:
                return []
            ts_query_str = " & ".join(ts_terms)
            try:
                query = (
                    self._base_query()
                    .where(
                        LegalSection.search_vector.op("@@")(
                            func.to_tsquery("english", ts_query_str)
                        )
                    )
                )
                if analysis["law_codes"]:
                    query = query.where(LegalSection.law_code.in_(analysis["law_codes"]))
                query = query.limit(max_sections)
                result = await self.db.execute(query)
                return list(result.scalars().all())
            except Exception:
                return []

        # Run both searches in parallel
        vector_results, fulltext_results = await asyncio.gather(
            _vector_search(), _fulltext_search()
        )

        # Add vector results first (usually higher quality), then fulltext
        await _add(vector_results)
        await _add(fulltext_results)

        if len(results) >= max_sections:
            return results

        # Strategy 4: ILIKE title fallback
        if analysis["search_terms"]:
            title_query = "%" + "%".join(analysis["search_terms"][:3]) + "%"
            query = (
                self._base_query()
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
                        self._base_query()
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
                if len(content) > 400:
                    content = content[:400] + "..."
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

    async def format_context_translated(self, sections: list[LegalSection], language: str = "en") -> str:
        """Format sections into context, then translate to target language at runtime."""
        context = self.format_context(sections)
        if not context or language == "en":
            return context
        return await translate_to_language(context, language)
