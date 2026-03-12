"""Fix translations that were left in English by re-translating them.

Usage:
    cd backend && source .venv/bin/activate
    PYTHONUNBUFFERED=1 python -m app.seeds.fix_translations
"""
import asyncio
import logging
from uuid import UUID
from sqlalchemy import select, func, delete
from app.database import async_session
from app.models.legal_section import LegalSection
from app.models.section_translation import SectionTranslation
from app.services.translation import LANGUAGE_NAMES, _openai_translate

logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

# Unicode ranges per script to detect untranslated titles
SCRIPT_RANGES = {
    "hi": "[\\u0900-\\u097F]",
    "bn": "[\\u0980-\\u09FF]",
    "te": "[\\u0C00-\\u0C7F]",
    "mr": "[\\u0900-\\u097F]",
    "ta": "[\\u0B80-\\u0BFF]",
    "gu": "[\\u0A80-\\u0AFF]",
    "kn": "[\\u0C80-\\u0CFF]",
    "ml": "[\\u0D00-\\u0D7F]",
    "pa": "[\\u0A00-\\u0A7F]",
    "or": "[\\u0B00-\\u0B7F]",
    "ur": "[\\u0600-\\u06FF]",
}

BATCH_SIZE = 20


async def fix_all():
    async with async_session() as db:
        for lang_code, lang_name in LANGUAGE_NAMES.items():
            script_regex = SCRIPT_RANGES.get(lang_code)
            if not script_regex:
                continue

            # Find translations where title has NO native script characters
            bad_result = await db.execute(
                select(SectionTranslation.section_id).where(
                    SectionTranslation.language == lang_code,
                    ~SectionTranslation.title.op("~")(script_regex),
                )
            )
            bad_ids = [row[0] for row in bad_result.all()]

            if not bad_ids:
                print(f"[{lang_code}] {lang_name}: all titles properly translated, skipping")
                continue

            print(f"[{lang_code}] {lang_name}: {len(bad_ids)} titles still in English, fixing...")

            # Delete bad translations
            await db.execute(
                delete(SectionTranslation).where(
                    SectionTranslation.section_id.in_(bad_ids),
                    SectionTranslation.language == lang_code,
                )
            )
            await db.commit()

            # Load original sections for re-translation
            sections_result = await db.execute(
                select(LegalSection.id, LegalSection.title, LegalSection.simplified_text, LegalSection.chapter)
                .where(LegalSection.id.in_(bad_ids))
            )
            sections = sections_result.all()
            done = 0

            for i in range(0, len(sections), BATCH_SIZE):
                batch = sections[i : i + BATCH_SIZE]
                batch_dicts = [
                    {
                        "id": str(s.id),
                        "title": s.title,
                        "simplified_text": s.simplified_text,
                        "chapter": s.chapter,
                    }
                    for s in batch
                ]

                translated = await _openai_translate(batch_dicts, lang_code)

                seen = set()
                for t in translated:
                    sid = t["id"]
                    if sid in seen:
                        continue
                    seen.add(sid)
                    # Use upsert to avoid duplicates
                    from sqlalchemy.dialects.postgresql import insert
                    stmt = insert(SectionTranslation).values(
                        section_id=UUID(sid),
                        language=lang_code,
                        title=t.get("title", ""),
                        simplified_text=t.get("simplified_text"),
                        chapter=t.get("chapter"),
                    ).on_conflict_do_update(
                        constraint="uq_section_language",
                        set_={
                            "title": t.get("title", ""),
                            "simplified_text": t.get("simplified_text"),
                            "chapter": t.get("chapter"),
                        },
                    )
                    await db.execute(stmt)

                await db.commit()
                done += len(batch)
                print(f"  [{lang_code}] {done}/{len(sections)} re-translated...")

            print(f"[{lang_code}] {lang_name}: done!")

        # Final check
        for lang_code in LANGUAGE_NAMES:
            script_regex = SCRIPT_RANGES.get(lang_code)
            if not script_regex:
                continue
            still_eng = (await db.execute(
                select(func.count()).select_from(SectionTranslation).where(
                    SectionTranslation.language == lang_code,
                    ~SectionTranslation.title.op("~")(script_regex),
                )
            )).scalar()
            total = (await db.execute(
                select(func.count()).select_from(SectionTranslation).where(
                    SectionTranslation.language == lang_code
                )
            )).scalar()
            print(f"  {lang_code}: {still_eng}/{total} still English")


if __name__ == "__main__":
    asyncio.run(fix_all())
