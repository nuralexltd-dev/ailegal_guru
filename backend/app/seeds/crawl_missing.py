"""Crawl and generate missing sections for all 8 law codes using OpenAI.

Usage:
    cd backend && source .venv/bin/activate
    PYTHONUNBUFFERED=1 python -m app.seeds.crawl_missing
"""
import asyncio
import json
import logging
import re
from openai import AsyncOpenAI
from sqlalchemy import select, text, func
from app.database import async_session, engine
from app.models.legal_section import LegalSection
from app.config import get_settings

logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

settings = get_settings()
client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

# Define full scope for each law code
LAW_SPECS = [
    {
        "law_code": "CONSTITUTION",
        "full_name": "Constitution of India",
        "total_articles": 395,
        "number_field": "Article",
        "chapter_field": "Part",
        "has_bail": False,
        "category": "constitutional-provisions",
    },
    {
        "law_code": "BNS",
        "full_name": "Bharatiya Nyaya Sanhita 2023",
        "total_articles": 358,
        "number_field": "Section",
        "chapter_field": "Chapter",
        "has_bail": True,
        "category": "criminal-law",
    },
    {
        "law_code": "BNSS",
        "full_name": "Bharatiya Nagarik Suraksha Sanhita 2023",
        "total_articles": 531,
        "number_field": "Section",
        "chapter_field": "Chapter",
        "has_bail": False,
        "category": "criminal-procedure",
    },
    {
        "law_code": "CrPC",
        "full_name": "Code of Criminal Procedure 1973",
        "total_articles": 484,
        "number_field": "Section",
        "chapter_field": "Chapter",
        "has_bail": False,
        "category": "criminal-procedure",
    },
    {
        "law_code": "MVA",
        "full_name": "Motor Vehicles Act 1988",
        "total_articles": 217,
        "number_field": "Section",
        "chapter_field": "Chapter",
        "has_bail": True,
        "category": "motor-vehicle-law",
    },
    {
        "law_code": "TPA",
        "full_name": "Transfer of Property Act 1882",
        "total_articles": 137,
        "number_field": "Section",
        "chapter_field": "Chapter",
        "has_bail": False,
        "category": "property-law",
    },
    {
        "law_code": "RERA",
        "full_name": "Real Estate (Regulation and Development) Act 2016",
        "total_articles": 92,
        "number_field": "Section",
        "chapter_field": "Chapter",
        "has_bail": False,
        "category": "property-law",
    },
]

BATCH_SIZE = 15  # sections per API call


async def get_existing_sections(db, law_code: str) -> set[str]:
    """Get set of section numbers already in DB."""
    result = await db.execute(
        select(LegalSection.section_number).where(LegalSection.law_code == law_code)
    )
    return {row[0] for row in result.all()}


async def generate_sections(spec: dict, section_numbers: list[str]) -> list[dict]:
    """Use OpenAI to generate legal section data."""
    nums_str = ", ".join(section_numbers)
    bail_instruction = ""
    if spec["has_bail"]:
        bail_instruction = """
For each section, also include:
- "is_bailable": true/false or null if not applicable
- "is_cognizable": true/false or null if not applicable
- "punishment": string describing the punishment, or null if not applicable"""

    prompt = f"""You are a legal database expert for Indian law. Generate accurate data for the following {spec['number_field']}s of the {spec['full_name']}.

{spec['number_field']} numbers to generate: {nums_str}

For EACH section, provide a JSON object with these fields:
- "section_number": string (the number)
- "title": string (official title of the section/article)
- "description": string (the actual legal text, as close to the original statute as possible, 2-5 sentences)
- "simplified_text": string (plain English explanation that a layperson can understand, 2-4 sentences)
- "chapter": string (the Part/Chapter this belongs to, e.g. "Part III - Fundamental Rights" or "Chapter XVI - Of Offences Affecting the Human Body"){bail_instruction}

IMPORTANT:
- Be accurate to the actual Indian law. Do not invent sections that don't exist.
- If a section has been repealed, set title to "[Repealed]" and simplified_text to "This section has been repealed."
- If a section number doesn't exist in this law (e.g. gaps in numbering), skip it entirely.
- Return ONLY a JSON array of objects. No markdown, no explanation.
- Keep descriptions factual and based on the actual statute text."""

    try:
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.1,
            max_tokens=4000,
            messages=[
                {"role": "system", "content": "You are a legal database generator. Return only valid JSON arrays."},
                {"role": "user", "content": prompt},
            ],
        )
        content = response.choices[0].message.content.strip()
        # Extract JSON from possible markdown wrapper
        if content.startswith("```"):
            content = re.sub(r'^```\w*\n?', '', content)
            content = re.sub(r'\n?```$', '', content)
        return json.loads(content)
    except Exception as e:
        print(f"    API error for {spec['law_code']} [{nums_str[:50]}...]: {e}")
        return []


async def crawl_law(db, spec: dict):
    """Crawl missing sections for a single law code."""
    existing = await get_existing_sections(db, spec["law_code"])
    print(f"\n[{spec['law_code']}] {spec['full_name']}")
    print(f"  Existing: {len(existing)} | Total: {spec['total_articles']}")

    # Generate all possible section numbers
    all_numbers = []
    for i in range(1, spec["total_articles"] + 1):
        num = str(i)
        if num not in existing:
            all_numbers.append(num)
    # Also check sub-sections like 21A, 19A etc. for Constitution
    if spec["law_code"] == "CONSTITUTION":
        for base in range(1, 400):
            for suffix in ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"]:
                num = f"{base}{suffix}"
                if num not in existing and num not in all_numbers:
                    all_numbers.append(num)

    if not all_numbers:
        print(f"  All sections complete!")
        return

    print(f"  Missing: {len(all_numbers)} sections to generate...")
    done = 0

    for i in range(0, len(all_numbers), BATCH_SIZE):
        batch_nums = all_numbers[i : i + BATCH_SIZE]
        sections = await generate_sections(spec, batch_nums)

        for s in sections:
            sec_num = str(s.get("section_number", ""))
            if not sec_num:
                continue
            # Double-check not already in DB
            dup = await db.execute(
                select(LegalSection.id).where(
                    LegalSection.law_code == spec["law_code"],
                    LegalSection.section_number == sec_num,
                )
            )
            if dup.scalar_one_or_none():
                continue

            section = LegalSection(
                law_code=spec["law_code"],
                section_number=sec_num,
                title=s.get("title", ""),
                description=s.get("description", ""),
                simplified_text=s.get("simplified_text", ""),
                punishment=s.get("punishment"),
                is_bailable=s.get("is_bailable"),
                is_cognizable=s.get("is_cognizable"),
                bns_equivalent=s.get("bns_equivalent"),
                ipc_equivalent=s.get("ipc_equivalent"),
                chapter=s.get("chapter"),
            )
            db.add(section)

        await db.commit()
        done += len(batch_nums)
        print(f"  [{spec['law_code']}] {done}/{len(all_numbers)} processed ({len(sections)} added from batch)...")

        # Small delay to avoid rate limits
        await asyncio.sleep(0.5)

    print(f"  [{spec['law_code']}] Done!")


async def update_search_vectors(db):
    """Update search vectors for all new sections."""
    await db.execute(text("""
        UPDATE legal_sections SET search_vector =
            to_tsvector('english',
                coalesce(title, '') || ' ' ||
                coalesce(description, '') || ' ' ||
                coalesce(simplified_text, '') || ' ' ||
                coalesce(section_number, '') || ' ' ||
                coalesce(law_code, '') || ' ' ||
                coalesce(chapter, '')
            )
        WHERE search_vector IS NULL
    """))
    await db.commit()
    print("\nUpdated search vectors for new sections")


async def main():
    print("=" * 60)
    print("CRAWLING MISSING SECTIONS FOR ALL LAW CODES")
    print("=" * 60)

    async with async_session() as db:
        for spec in LAW_SPECS:
            await crawl_law(db, spec)

        # Update search vectors
        await update_search_vectors(db)

        # Final counts
        result = await db.execute(
            select(LegalSection.law_code, func.count()).group_by(LegalSection.law_code).order_by(func.count().desc())
        )
        print("\n" + "=" * 60)
        print("FINAL SECTION COUNTS:")
        total = 0
        for row in result.all():
            print(f"  {row[0]:15s} {row[1]:>5d}")
            total += row[1]
        print(f"  {'TOTAL':15s} {total:>5d}")
        print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
