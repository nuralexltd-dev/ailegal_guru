"""Database seeder - populates all tables with initial data."""
import json
import asyncio
from pathlib import Path
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import async_session, engine, Base
from app.models import (
    Category, LegalSection, CaseLaw, Lawyer, Specialization,
    DocumentTemplate, section_categories, lawyer_specializations,
)
from app.services.embedding import generate_section_embeddings

DATA_DIR = Path(__file__).parent / "data"


def load_json(filename: str):
    with open(DATA_DIR / filename, "r") as f:
        return json.load(f)


async def seed_categories(db: AsyncSession) -> dict[str, Category]:
    data = load_json("categories.json")
    cat_map = {}
    for item in data:
        existing = (await db.execute(select(Category).where(Category.slug == item["slug"]))).scalar_one_or_none()
        if existing:
            cat_map[item["slug"]] = existing
            continue
        cat = Category(name=item["name"], slug=item["slug"], description=item.get("description"))
        db.add(cat)
        await db.flush()
        cat_map[item["slug"]] = cat
    print(f"  Seeded {len(data)} categories")
    return cat_map


async def seed_legal_sections(db: AsyncSession, cat_map: dict[str, Category], filename: str, law_code: str):
    data = load_json(filename)
    count = 0
    for item in data:
        existing = (await db.execute(
            select(LegalSection).where(
                LegalSection.law_code == law_code,
                LegalSection.section_number == item["section_number"],
            )
        )).scalar_one_or_none()
        if existing:
            continue
        section = LegalSection(
            law_code=law_code,
            section_number=item["section_number"],
            title=item["title"],
            description=item["description"],
            simplified_text=item.get("simplified_text"),
            punishment=item.get("punishment"),
            is_bailable=item.get("is_bailable"),
            is_cognizable=item.get("is_cognizable"),
            bns_equivalent=item.get("bns_equivalent"),
            ipc_equivalent=item.get("ipc_equivalent"),
            chapter=item.get("chapter"),
        )
        db.add(section)
        await db.flush()

        # Link categories
        for cat_slug in item.get("categories", []):
            if cat_slug in cat_map:
                await db.execute(
                    section_categories.insert().values(
                        section_id=section.id, category_id=cat_map[cat_slug].id
                    )
                )
        count += 1
    print(f"  Seeded {count} {law_code} sections")


async def seed_case_laws(db: AsyncSession):
    data = load_json("case_laws.json")
    count = 0
    for item in data:
        ref = item["related_section"]
        section_result = await db.execute(
            select(LegalSection).where(
                LegalSection.law_code == ref["law_code"],
                LegalSection.section_number == ref["section_number"],
            )
        )
        section = section_result.scalar_one_or_none()
        if not section:
            continue
        existing = (await db.execute(
            select(CaseLaw).where(CaseLaw.case_name == item["case_name"])
        )).scalar_one_or_none()
        if existing:
            continue
        case_law = CaseLaw(
            case_name=item["case_name"],
            citation=item.get("citation"),
            year=item.get("year"),
            court=item.get("court"),
            summary=item["summary"],
            section_id=section.id,
        )
        db.add(case_law)
        count += 1
    await db.flush()
    print(f"  Seeded {count} case laws")


async def seed_lawyers(db: AsyncSession):
    data = load_json("lawyers.json")
    spec_map = {}

    # Seed specializations
    for spec in data.get("specializations", []):
        existing = (await db.execute(
            select(Specialization).where(Specialization.slug == spec["slug"])
        )).scalar_one_or_none()
        if existing:
            spec_map[spec["slug"]] = existing
            continue
        s = Specialization(name=spec["name"], slug=spec["slug"])
        db.add(s)
        await db.flush()
        spec_map[spec["slug"]] = s
    print(f"  Seeded {len(spec_map)} specializations")

    # Seed lawyers
    count = 0
    for item in data.get("lawyers", []):
        existing = (await db.execute(
            select(Lawyer).where(Lawyer.name == item["name"], Lawyer.city == item["city"])
        )).scalar_one_or_none()
        if existing:
            continue
        lawyer = Lawyer(
            name=item["name"],
            email=item.get("email"),
            phone=item.get("phone"),
            city=item["city"],
            state=item["state"],
            bar_council_id=item.get("bar_council_id"),
            experience_years=item.get("experience_years", 0),
            bio=item.get("bio"),
            fee_range=item.get("fee_range"),
            languages=item.get("languages"),
            rating=item.get("rating"),
            image_url=item.get("image_url"),
        )
        db.add(lawyer)
        await db.flush()

        for spec_slug in item.get("specializations", []):
            if spec_slug in spec_map:
                await db.execute(
                    lawyer_specializations.insert().values(
                        lawyer_id=lawyer.id, specialization_id=spec_map[spec_slug].id
                    )
                )
        count += 1
    print(f"  Seeded {count} lawyers")


async def seed_document_templates(db: AsyncSession):
    data = load_json("document_templates.json")
    count = 0
    for item in data:
        existing = (await db.execute(
            select(DocumentTemplate).where(DocumentTemplate.title == item["title"])
        )).scalar_one_or_none()
        if existing:
            continue
        template = DocumentTemplate(
            title=item["title"],
            description=item.get("description"),
            category=item["category"],
            template_body=item["template_body"],
            placeholders=item.get("placeholders", []),
        )
        db.add(template)
        count += 1
    await db.flush()
    print(f"  Seeded {count} document templates")


async def update_search_vectors(db: AsyncSession):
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
    """))
    print("  Updated search vectors")


async def create_search_trigger(db: AsyncSession):
    await db.execute(text("""
        CREATE OR REPLACE FUNCTION update_legal_search_vector()
        RETURNS trigger AS $$
        BEGIN
            NEW.search_vector := to_tsvector('english',
                coalesce(NEW.title, '') || ' ' ||
                coalesce(NEW.description, '') || ' ' ||
                coalesce(NEW.simplified_text, '') || ' ' ||
                coalesce(NEW.section_number, '') || ' ' ||
                coalesce(NEW.law_code, '') || ' ' ||
                coalesce(NEW.chapter, '')
            );
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
    """))
    await db.execute(text("""
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM pg_trigger WHERE tgname = 'trig_update_legal_search_vector'
            ) THEN
                CREATE TRIGGER trig_update_legal_search_vector
                BEFORE INSERT OR UPDATE ON legal_sections
                FOR EACH ROW EXECUTE FUNCTION update_legal_search_vector();
            END IF;
        END;
        $$;
    """))
    print("  Created search vector trigger")


async def run_seeds():
    print("Creating tables...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    print("Running seeds...")
    async with async_session() as db:
        try:
            await create_search_trigger(db)
            cat_map = await seed_categories(db)
            await seed_legal_sections(db, cat_map, "bns_sections.json", "BNS")
            if (DATA_DIR / "ipc_sections.json").exists():
                await seed_legal_sections(db, cat_map, "ipc_sections.json", "IPC")
            if (DATA_DIR / "constitution_articles.json").exists():
                await seed_legal_sections(db, cat_map, "constitution_articles.json", "CONSTITUTION")
            if (DATA_DIR / "mva_sections.json").exists():
                await seed_legal_sections(db, cat_map, "mva_sections.json", "MVA")
            if (DATA_DIR / "crpc_sections.json").exists():
                await seed_legal_sections(db, cat_map, "crpc_sections.json", "CrPC")
            if (DATA_DIR / "bnss_sections.json").exists():
                await seed_legal_sections(db, cat_map, "bnss_sections.json", "BNSS")
            if (DATA_DIR / "tpa_sections.json").exists():
                await seed_legal_sections(db, cat_map, "tpa_sections.json", "TPA")
            if (DATA_DIR / "rera_sections.json").exists():
                await seed_legal_sections(db, cat_map, "rera_sections.json", "RERA")
            if (DATA_DIR / "bsa_sections.json").exists():
                await seed_legal_sections(db, cat_map, "bsa_sections.json", "BSA")
            if (DATA_DIR / "it_act_sections.json").exists():
                await seed_legal_sections(db, cat_map, "it_act_sections.json", "IT_ACT")
            if (DATA_DIR / "consumer_protection_sections.json").exists():
                await seed_legal_sections(db, cat_map, "consumer_protection_sections.json", "CONSUMER_PROTECTION")
            if (DATA_DIR / "dv_act_sections.json").exists():
                await seed_legal_sections(db, cat_map, "dv_act_sections.json", "DV_ACT")
            if (DATA_DIR / "ni_act_sections.json").exists():
                await seed_legal_sections(db, cat_map, "ni_act_sections.json", "NI_ACT")
            if (DATA_DIR / "arbitration_act_sections.json").exists():
                await seed_legal_sections(db, cat_map, "arbitration_act_sections.json", "ARBITRATION")
            if (DATA_DIR / "labour_codes_sections.json").exists():
                await seed_legal_sections(db, cat_map, "labour_codes_sections.json", "LABOUR_CODES")
            if (DATA_DIR / "pocso_sections.json").exists():
                await seed_legal_sections(db, cat_map, "pocso_sections.json", "POCSO")
            if (DATA_DIR / "sc_st_act_sections.json").exists():
                await seed_legal_sections(db, cat_map, "sc_st_act_sections.json", "SC_ST_ACT")
            if (DATA_DIR / "hindu_marriage_sections.json").exists():
                await seed_legal_sections(db, cat_map, "hindu_marriage_sections.json", "HINDU_MARRIAGE")
            await seed_case_laws(db)
            await seed_lawyers(db)
            await seed_document_templates(db)
            await update_search_vectors(db)
            await generate_section_embeddings(db)
            await db.commit()
            print("Seeding complete!")
        except Exception as e:
            await db.rollback()
            print(f"Error seeding: {e}")
            raise


if __name__ == "__main__":
    asyncio.run(run_seeds())
