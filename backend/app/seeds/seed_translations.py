"""Seed pre-generated translations from JSON files, then fix incomplete ones via API.

This script:
1. Loads partial translations from data/translations/{lang}_{law_code}.json
2. Seeds them into the section_translations DB table
3. Detects entries still containing English (not fully translated)
4. Re-translates those via Claude Haiku / GPT-4o-mini API

Usage:
    cd backend && source .venv/bin/activate
    PYTHONUNBUFFERED=1 python -m app.seeds.seed_translations
"""
import asyncio
import json
import logging
import os
import re
from pathlib import Path
from uuid import UUID

from sqlalchemy import select, func, delete
from sqlalchemy.dialects.postgresql import insert

from app.database import async_session, engine
from app.models.legal_section import LegalSection
from app.models.section_translation import SectionTranslation
from app.services.translation import LANGUAGE_NAMES, _llm_translate

logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

DATA_DIR = Path(__file__).parent / "data"
TRANSLATIONS_DIR = DATA_DIR / "translations"
BATCH_SIZE = 20

# Unicode ranges per script to detect untranslated titles
SCRIPT_RANGES = {
    "hi": r"[\u0900-\u097F]",
    "bn": r"[\u0980-\u09FF]",
    "te": r"[\u0C00-\u0C7F]",
    "mr": r"[\u0900-\u097F]",
    "ta": r"[\u0B80-\u0BFF]",
    "gu": r"[\u0A80-\u0AFF]",
    "kn": r"[\u0C80-\u0CFF]",
    "ml": r"[\u0D00-\u0D7F]",
    "pa": r"[\u0A00-\u0A7F]",
    "or": r"[\u0B00-\u0B7F]",
    "ur": r"[\u0600-\u06FF]",
}

# Detect if text is mostly English (has too few native script chars)
def is_poorly_translated(text: str, lang: str) -> bool:
    """Check if text lacks sufficient native script characters."""
    if not text:
        return True
    regex = SCRIPT_RANGES.get(lang)
    if not regex:
        return False
    native_chars = len(re.findall(regex, text))
    total_alpha = len(re.findall(r"[a-zA-Z]", text)) + native_chars
    if total_alpha == 0:
        return True
    return (native_chars / total_alpha) < 0.5  # Less than 50% native script


LAW_CODES = ["CONSTITUTION", "BNS", "BNSS", "CrPC", "IPC", "MVA", "TPA", "RERA"]


async def phase1_seed_from_json(db):
    """Load pre-generated translations from JSON files into DB."""
    print("=" * 60)
    print("PHASE 1: Seeding pre-generated translations from JSON files")
    print("=" * 60)

    total_seeded = 0

    for lang_code in LANGUAGE_NAMES:
        lang_count = 0
        for law_code in LAW_CODES:
            json_file = TRANSLATIONS_DIR / f"{lang_code}_{law_code}.json"
            if not json_file.exists():
                continue

            translations = json.load(open(json_file))

            for t in translations:
                sec_num = str(t.get("section_number", ""))
                if not sec_num:
                    continue

                # Find the section ID from legal_sections
                result = await db.execute(
                    select(LegalSection.id).where(
                        LegalSection.law_code == law_code,
                        LegalSection.section_number == sec_num,
                    )
                )
                section_id = result.scalar_one_or_none()
                if not section_id:
                    continue

                # Upsert translation
                stmt = insert(SectionTranslation).values(
                    section_id=section_id,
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
                lang_count += 1

            await db.commit()

        total_seeded += lang_count
        print(f"  [{lang_code}] {LANGUAGE_NAMES[lang_code]}: seeded {lang_count} translations")

    print(f"\nTotal seeded: {total_seeded}")
    return total_seeded


async def phase2_fix_incomplete(db):
    """Find and re-translate entries that are still mostly in English."""
    print("\n" + "=" * 60)
    print("PHASE 2: Fixing incomplete translations via API")
    print("=" * 60)

    total_fixed = 0

    for lang_code, lang_name in LANGUAGE_NAMES.items():
        # Find translations where title is poorly translated
        all_translations = await db.execute(
            select(SectionTranslation).where(
                SectionTranslation.language == lang_code
            )
        )
        all_rows = all_translations.scalars().all()

        bad_ids = []
        for row in all_rows:
            if is_poorly_translated(row.title, lang_code):
                bad_ids.append(row.section_id)

        if not bad_ids:
            print(f"  [{lang_code}] {lang_name}: all translations look good!")
            continue

        print(f"  [{lang_code}] {lang_name}: {len(bad_ids)} entries need re-translation...")

        # Delete bad translations
        await db.execute(
            delete(SectionTranslation).where(
                SectionTranslation.section_id.in_(bad_ids),
                SectionTranslation.language == lang_code,
            )
        )
        await db.commit()

        # Load original sections
        sections_result = await db.execute(
            select(
                LegalSection.id,
                LegalSection.title,
                LegalSection.simplified_text,
                LegalSection.chapter,
            ).where(LegalSection.id.in_(bad_ids))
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

            translated = await _llm_translate(batch_dicts, lang_code)

            seen = set()
            for t in translated:
                sid = t["id"]
                if sid in seen:
                    continue
                seen.add(sid)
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
            print(f"    [{lang_code}] {done}/{len(sections)} re-translated...")

        total_fixed += len(bad_ids)
        print(f"  [{lang_code}] {lang_name}: fixed {len(bad_ids)} entries!")

    print(f"\nTotal fixed: {total_fixed}")


async def main():
    print("=" * 60)
    print("TRANSLATION SEEDER + FIXER")
    print("=" * 60)

    async with async_session() as db:
        # Phase 1: Seed from JSON files
        await phase1_seed_from_json(db)

        # Phase 2: Fix incomplete translations via API
        await phase2_fix_incomplete(db)

        # Final stats
        print("\n" + "=" * 60)
        print("FINAL TRANSLATION COUNTS:")
        for lang_code, lang_name in LANGUAGE_NAMES.items():
            count = (
                await db.execute(
                    select(func.count())
                    .select_from(SectionTranslation)
                    .where(SectionTranslation.language == lang_code)
                )
            ).scalar()

            # Check quality
            script_regex = SCRIPT_RANGES.get(lang_code)
            bad = 0
            if script_regex:
                bad_result = await db.execute(
                    select(func.count())
                    .select_from(SectionTranslation)
                    .where(
                        SectionTranslation.language == lang_code,
                        ~SectionTranslation.title.op("~")(script_regex),
                    )
                )
                bad = bad_result.scalar()

            quality = "✓" if bad == 0 else f"⚠ {bad} still English"
            print(f"  {lang_code:3s} {lang_name:12s}: {count:>5d} translations {quality}")

        total = (
            await db.execute(
                select(func.count()).select_from(SectionTranslation)
            )
        ).scalar()
        print(f"\n  TOTAL: {total} translations")
        print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
