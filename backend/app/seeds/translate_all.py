"""Batch-translate all legal sections into all supported languages.

Usage:
    cd backend && source .venv/bin/activate
    python -m app.seeds.translate_all
"""
import asyncio
import logging
import sys
from sqlalchemy import select, func
from app.database import async_session, engine
from app.models.legal_section import LegalSection
from app.models.section_translation import SectionTranslation
from app.services.translation import LANGUAGE_NAMES, _llm_translate

# Silence SQLAlchemy SQL logging during batch run
logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

BATCH_SIZE = 20


async def translate_all():
    async with async_session() as db:
        # Load all sections once
        result = await db.execute(
            select(LegalSection.id, LegalSection.title, LegalSection.simplified_text, LegalSection.chapter)
        )
        all_sections = result.all()
        total = len(all_sections)
        print(f"Found {total} sections to translate into {len(LANGUAGE_NAMES)} languages")

        for lang_code, lang_name in LANGUAGE_NAMES.items():
            # Find which sections already have translations for this language
            existing = await db.execute(
                select(SectionTranslation.section_id).where(
                    SectionTranslation.language == lang_code
                )
            )
            already_done = {str(row[0]) for row in existing.all()}

            # Filter to sections that need translation
            pending = [s for s in all_sections if str(s.id) not in already_done]
            if not pending:
                print(f"[{lang_code}] {lang_name}: all {total} already translated, skipping")
                continue

            print(f"[{lang_code}] {lang_name}: {len(pending)} sections to translate...")
            done = 0

            for i in range(0, len(pending), BATCH_SIZE):
                batch = pending[i : i + BATCH_SIZE]

                # Build dicts for OpenAI translation
                batch_dicts = [
                    {
                        "id": str(s.id),
                        "title": s.title,
                        "simplified_text": s.simplified_text,
                        "chapter": s.chapter,
                    }
                    for s in batch
                ]

                translated = await _llm_translate(batch_dicts, lang_code)

                # Insert translations into DB (skip duplicates)
                for t in translated:
                    from uuid import UUID
                    sid = UUID(t["id"])
                    # Double-check not already in DB
                    dup = await db.execute(
                        select(SectionTranslation.id).where(
                            SectionTranslation.section_id == sid,
                            SectionTranslation.language == lang_code,
                        )
                    )
                    if dup.scalar_one_or_none():
                        continue
                    translation = SectionTranslation(
                        section_id=sid,
                        language=lang_code,
                        title=t.get("title", ""),
                        simplified_text=t.get("simplified_text"),
                        chapter=t.get("chapter"),
                    )
                    db.add(translation)

                await db.commit()
                done += len(batch)
                print(f"  [{lang_code}] {done}/{len(pending)} translated...")

            print(f"[{lang_code}] {lang_name}: done!")

        # Final count
        count_result = await db.execute(select(func.count()).select_from(SectionTranslation))
        total_translations = count_result.scalar()
        print(f"\nTotal translations in DB: {total_translations}")
        print(f"Expected: {total} x {len(LANGUAGE_NAMES)} = {total * len(LANGUAGE_NAMES)}")


if __name__ == "__main__":
    asyncio.run(translate_all())
