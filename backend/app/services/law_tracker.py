"""
Daily Law Update Tracker Agent

Monitors Indian legal sources for new laws, amendments, and gazette notifications.
Runs as a daily cron job and:
  1. Scrapes egazette.gov.in for new Acts/Bills
  2. Scrapes PRS India for bill status changes
  3. Uses Indian Kanoon API for new Supreme Court judgments
  4. Parses new laws with AI (GPT) into structured sections
  5. Auto-generates simplified_text, translations, and embeddings
  6. Notifies admin via stored updates

Usage:
  python -m app.services.law_tracker          # Run once
  python -m app.services.law_tracker --daemon  # Run daily at 6 AM IST
"""

import asyncio
import json
import logging
import re
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional
import httpx

logger = logging.getLogger("law_tracker")
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(message)s")

IST = timezone(timedelta(hours=5, minutes=30))
DATA_DIR = Path(__file__).parent.parent / "seeds" / "data"
UPDATES_DIR = DATA_DIR / "updates"
UPDATES_DIR.mkdir(exist_ok=True)


class LawUpdateTracker:
    """Monitors multiple Indian legal sources for updates."""

    # Sources to monitor
    GAZETTE_URL = "https://egazette.gov.in"
    PRS_BILLS_URL = "https://prsindia.org/billtrack"
    INDIA_CODE_URL = "https://www.indiacode.nic.in"
    IK_API_URL = "https://api.indiankanoon.org"

    def __init__(self, openai_api_key: str = "", ik_api_token: str = ""):
        self.openai_api_key = openai_api_key or os.getenv("OPENAI_API_KEY", "")
        self.ik_api_token = ik_api_token or os.getenv("INDIAN_KANOON_API_TOKEN", "")
        self.updates_found: list[dict] = []
        self.state_file = UPDATES_DIR / "tracker_state.json"
        self.state = self._load_state()

    def _load_state(self) -> dict:
        """Load last-run state to avoid duplicate processing."""
        if self.state_file.exists():
            with open(self.state_file) as f:
                return json.load(f)
        return {
            "last_gazette_check": None,
            "last_prs_check": None,
            "last_ik_check": None,
            "processed_gazette_ids": [],
            "processed_bill_ids": [],
        }

    def _save_state(self):
        with open(self.state_file, "w") as f:
            json.dump(self.state, f, indent=2, default=str)

    async def run(self):
        """Run all trackers and save results."""
        logger.info("=" * 60)
        logger.info("Law Update Tracker - Starting daily scan")
        logger.info(f"Time: {datetime.now(IST).isoformat()}")
        logger.info("=" * 60)

        # Run all sources concurrently
        results = await asyncio.gather(
            self._check_gazette(),
            self._check_prs_bills(),
            self._check_indian_kanoon(),
            return_exceptions=True,
        )

        for i, result in enumerate(results):
            source = ["Gazette", "PRS Bills", "Indian Kanoon"][i]
            if isinstance(result, Exception):
                logger.error(f"{source} check failed: {result}")

        # Save state
        self.state["last_gazette_check"] = datetime.now(IST).isoformat()
        self.state["last_prs_check"] = datetime.now(IST).isoformat()
        self.state["last_ik_check"] = datetime.now(IST).isoformat()
        self._save_state()

        # Save updates
        if self.updates_found:
            await self._save_updates()
            await self._process_new_laws()
            logger.info(f"Total updates found: {len(self.updates_found)}")
        else:
            logger.info("No new updates found.")

        return self.updates_found

    # ─────────────────────────────────────────────────────────
    # Source 1: e-Gazette of India
    # ─────────────────────────────────────────────────────────
    async def _check_gazette(self):
        """Scrape egazette.gov.in for new Bills & Acts notifications."""
        logger.info("[Gazette] Checking for new gazette notifications...")

        try:
            async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
                # Check the main page and extract recent notifications
                # egazette.gov.in lists notifications with IDs like CG-DL-E-DDMMYYYY-XXXXXX
                resp = await client.get(
                    f"{self.GAZETTE_URL}/WriteReadData/2026/GazetteofIndia/extraordinary/",
                    headers={"User-Agent": "AILegalGuru-LawTracker/1.0"},
                )

                if resp.status_code != 200:
                    # Try alternative: search for recent Ministry of Law entries
                    resp = await client.get(
                        self.GAZETTE_URL,
                        headers={"User-Agent": "AILegalGuru-LawTracker/1.0"},
                    )

                if resp.status_code == 200:
                    # Parse gazette entries - look for new Act/Bill notifications
                    new_entries = self._parse_gazette_html(resp.text)
                    processed = set(self.state.get("processed_gazette_ids", []))

                    for entry in new_entries:
                        if entry["id"] not in processed:
                            self.updates_found.append({
                                "source": "gazette",
                                "type": entry.get("type", "notification"),
                                "title": entry.get("title", ""),
                                "gazette_id": entry["id"],
                                "date": entry.get("date", ""),
                                "ministry": entry.get("ministry", ""),
                                "url": entry.get("url", ""),
                                "detected_at": datetime.now(IST).isoformat(),
                            })
                            processed.add(entry["id"])

                    # Keep only last 500 IDs to prevent state bloat
                    self.state["processed_gazette_ids"] = list(processed)[-500:]
                    logger.info(f"[Gazette] Found {len(new_entries)} entries, {len(self.updates_found)} new")

        except Exception as e:
            logger.warning(f"[Gazette] Scraping failed (may need Selenium): {e}")
            # Gazette requires JS rendering - log for manual check
            self.updates_found.append({
                "source": "gazette",
                "type": "check_required",
                "title": "Manual gazette check needed - JS rendering required",
                "detected_at": datetime.now(IST).isoformat(),
                "error": str(e),
            })

    def _parse_gazette_html(self, html: str) -> list[dict]:
        """Extract gazette notification entries from HTML."""
        entries = []

        # Look for gazette ID patterns: CG-DL-E-DDMMYYYY-XXXXXX
        gazette_ids = re.findall(r'(CG-[A-Z]{2}-[A-Z]-\d{8}-\d+)', html)

        # Look for Act/Bill mentions
        act_patterns = re.findall(
            r'(?:Act|Bill|Ordinance|Amendment|Code)\s*(?:No\.\s*\d+)?\s*(?:of|,)\s*(\d{4})',
            html, re.IGNORECASE
        )

        # Look for PDF links (gazette notifications are PDFs)
        pdf_links = re.findall(r'href=["\']([^"\']*\.pdf)["\']', html, re.IGNORECASE)

        for gid in gazette_ids:
            entries.append({
                "id": gid,
                "type": "gazette_notification",
                "title": gid,
                "date": self._extract_date_from_gazette_id(gid),
            })

        return entries

    @staticmethod
    def _extract_date_from_gazette_id(gid: str) -> str:
        """Extract date from CG-DL-E-16032026-XXXXXX format."""
        match = re.search(r'-(\d{8})-', gid)
        if match:
            d = match.group(1)
            return f"{d[0:2]}/{d[2:4]}/{d[4:8]}"
        return ""

    # ─────────────────────────────────────────────────────────
    # Source 2: PRS India Bill Tracker
    # ─────────────────────────────────────────────────────────
    async def _check_prs_bills(self):
        """Check PRS India for bill status changes."""
        logger.info("[PRS] Checking for bill status changes...")

        try:
            async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
                resp = await client.get(
                    self.PRS_BILLS_URL,
                    headers={"User-Agent": "AILegalGuru-LawTracker/1.0"},
                )

                if resp.status_code == 200:
                    bills = self._parse_prs_bills(resp.text)
                    processed = set(self.state.get("processed_bill_ids", []))

                    for bill in bills:
                        bill_key = f"{bill['title']}_{bill.get('status', '')}"
                        if bill_key not in processed:
                            self.updates_found.append({
                                "source": "prs",
                                "type": "bill_update",
                                "title": bill["title"],
                                "status": bill.get("status", ""),
                                "introduced_date": bill.get("date", ""),
                                "ministry": bill.get("ministry", ""),
                                "url": bill.get("url", ""),
                                "detected_at": datetime.now(IST).isoformat(),
                            })
                            processed.add(bill_key)

                    self.state["processed_bill_ids"] = list(processed)[-200:]
                    logger.info(f"[PRS] Found {len(bills)} bills tracked")

        except Exception as e:
            logger.warning(f"[PRS] Check failed: {e}")

    def _parse_prs_bills(self, html: str) -> list[dict]:
        """Parse PRS India bill tracker HTML for recent bills."""
        bills = []

        # Look for bill entries in the HTML
        # PRS typically lists: Bill Title | Status | Date | Ministry
        bill_patterns = re.findall(
            r'<a[^>]*href=["\']([^"\']*bill[^"\']*)["\'][^>]*>([^<]+)</a>',
            html, re.IGNORECASE
        )

        status_keywords = ["Passed", "Introduced", "Pending", "Assent", "Lapsed", "Withdrawn"]

        for url, title in bill_patterns:
            title = title.strip()
            if len(title) > 10 and any(kw.lower() in html.lower() for kw in ["act", "bill", "code"]):
                status = "Unknown"
                for kw in status_keywords:
                    if kw.lower() in title.lower():
                        status = kw
                        break

                bills.append({
                    "title": title,
                    "status": status,
                    "url": url if url.startswith("http") else f"https://prsindia.org{url}",
                })

        return bills

    # ─────────────────────────────────────────────────────────
    # Source 3: Indian Kanoon API (Supreme Court Judgments)
    # ─────────────────────────────────────────────────────────
    async def _check_indian_kanoon(self):
        """Check Indian Kanoon API for recent landmark judgments."""
        if not self.ik_api_token:
            logger.info("[IK] Skipping - no API token configured (set INDIAN_KANOON_API_TOKEN)")
            return

        logger.info("[IK] Checking for recent Supreme Court judgments...")

        yesterday = (datetime.now(IST) - timedelta(days=1)).strftime("%d-%m-%Y")
        today = datetime.now(IST).strftime("%d-%m-%Y")

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                # Search for recent SC judgments mentioning major law codes
                for law in ["BNS", "IPC", "CrPC", "BNSS", "Constitution"]:
                    resp = await client.get(
                        f"{self.IK_API_URL}/search/",
                        params={
                            "formInput": f"{law} doctypes: supremecourt fromdate: {yesterday} todate: {today}",
                            "pagenum": 0,
                        },
                        headers={
                            "Authorization": f"Token {self.ik_api_token}",
                            "Accept": "application/json",
                        },
                    )

                    if resp.status_code == 200:
                        data = resp.json()
                        docs = data.get("docs", [])
                        for doc in docs[:5]:  # Limit to top 5 per law
                            self.updates_found.append({
                                "source": "indian_kanoon",
                                "type": "judgment",
                                "title": doc.get("title", ""),
                                "doc_id": str(doc.get("tid", "")),
                                "headline": doc.get("headline", ""),
                                "law_code": law,
                                "detected_at": datetime.now(IST).isoformat(),
                            })

                    # Rate limit: wait between requests
                    await asyncio.sleep(1)

            logger.info(f"[IK] Found {len([u for u in self.updates_found if u['source'] == 'indian_kanoon'])} judgments")

        except Exception as e:
            logger.warning(f"[IK] API check failed: {e}")

    # ─────────────────────────────────────────────────────────
    # Processing & AI Enrichment
    # ─────────────────────────────────────────────────────────
    async def _save_updates(self):
        """Save detected updates to a dated JSON file."""
        date_str = datetime.now(IST).strftime("%Y-%m-%d")
        output_file = UPDATES_DIR / f"updates_{date_str}.json"

        # Merge with existing updates for today
        existing = []
        if output_file.exists():
            with open(output_file) as f:
                existing = json.load(f)

        all_updates = existing + self.updates_found

        with open(output_file, "w") as f:
            json.dump(all_updates, f, indent=2, ensure_ascii=False)

        logger.info(f"Saved {len(self.updates_found)} updates to {output_file}")

    async def _process_new_laws(self):
        """Use AI to parse new gazette notifications into structured sections."""
        if not self.openai_api_key:
            logger.info("Skipping AI processing - no OPENAI_API_KEY")
            return

        gazette_updates = [
            u for u in self.updates_found
            if u["source"] == "gazette" and u["type"] != "check_required"
        ]

        if not gazette_updates:
            return

        logger.info(f"Processing {len(gazette_updates)} gazette entries with AI...")

        # For each new act/bill notification, try to:
        # 1. Fetch the full text (PDF → extract text)
        # 2. Parse into sections with AI
        # 3. Generate simplified_text
        # 4. Save as new JSON data file
        for update in gazette_updates:
            if update.get("url") and update["url"].endswith(".pdf"):
                try:
                    await self._process_gazette_pdf(update)
                except Exception as e:
                    logger.error(f"Failed to process gazette PDF: {e}")

    async def _process_gazette_pdf(self, update: dict):
        """Download and parse a gazette PDF into structured legal sections."""
        # This would:
        # 1. Download PDF
        # 2. Extract text with pdfplumber
        # 3. Send to GPT for structured parsing
        # 4. Save as JSON in data directory
        logger.info(f"Would process gazette PDF: {update.get('title', 'unknown')}")
        # Implementation depends on PDF accessibility and format

    async def parse_law_text_with_ai(self, law_name: str, raw_text: str, law_code: str) -> list[dict]:
        """Use GPT to parse raw legal text into structured sections."""
        if not self.openai_api_key:
            return []

        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=self.openai_api_key)

        prompt = f"""Parse the following Indian law text into structured JSON sections.

Law: {law_name}
Law Code: {law_code}

For each section, extract:
- section_number (string)
- title (string)
- description (full legal text of the section)
- simplified_text (plain language explanation a common Indian citizen can understand, 3-5 sentences, practical with examples)
- punishment (if any penalties mentioned, otherwise null)
- is_bailable (true/false/null)
- is_cognizable (true/false/null)
- chapter (chapter name this section belongs to)
- categories (list of category slugs from: criminal-offences, constitutional-rights, property-law, family-law, cyber-crime, consumer-rights, labour-law, evidence-law, etc.)

Return a JSON array of section objects.

Raw text:
{raw_text[:15000]}"""

        try:
            response = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "You are a legal expert parser. Output only valid JSON arrays."},
                    {"role": "user", "content": prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.1,
                max_tokens=16000,
            )

            content = response.choices[0].message.content
            result = json.loads(content)
            sections = result.get("sections", result) if isinstance(result, dict) else result

            if isinstance(sections, list):
                logger.info(f"AI parsed {len(sections)} sections from {law_name}")
                return sections

        except Exception as e:
            logger.error(f"AI parsing failed for {law_name}: {e}")

        return []

    async def add_new_law_to_database(
        self,
        law_code: str,
        sections: list[dict],
        auto_translate: bool = True,
        auto_embed: bool = True,
    ):
        """Add parsed law sections to the database with translations and embeddings."""
        from app.database import async_session
        from app.models import LegalSection, Category, section_categories
        from sqlalchemy import select

        async with async_session() as db:
            try:
                # Get category map
                cats = (await db.execute(select(Category))).scalars().all()
                cat_map = {c.slug: c for c in cats}

                count = 0
                new_section_ids = []
                for item in sections:
                    # Skip if already exists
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
                    new_section_ids.append(section.id)

                    # Link categories
                    for cat_slug in item.get("categories", []):
                        if cat_slug in cat_map:
                            await db.execute(
                                section_categories.insert().values(
                                    section_id=section.id, category_id=cat_map[cat_slug].id
                                )
                            )
                    count += 1

                await db.commit()
                logger.info(f"Added {count} new {law_code} sections to database")

                # Auto-generate embeddings
                if auto_embed and new_section_ids:
                    logger.info(f"Generating embeddings for {len(new_section_ids)} sections...")
                    try:
                        from app.services.embedding import generate_section_embeddings
                        async with async_session() as embed_db:
                            await generate_section_embeddings(embed_db)
                            await embed_db.commit()
                    except Exception as e:
                        logger.error(f"Embedding generation failed: {e}")

                # Auto-translate
                if auto_translate and new_section_ids:
                    logger.info(f"Generating translations for {len(new_section_ids)} sections...")
                    try:
                        from app.seeds.translate_all import translate_all
                        await translate_all()
                    except Exception as e:
                        logger.error(f"Translation failed: {e}")

                return count

            except Exception as e:
                await db.rollback()
                logger.error(f"Database insert failed: {e}")
                raise


class LawUpdateReport:
    """Generate human-readable reports from update scans."""

    @staticmethod
    def generate_report(updates: list[dict]) -> str:
        """Generate a summary report of detected updates."""
        if not updates:
            return "No legal updates detected today."

        report = []
        report.append(f"# Law Update Report — {datetime.now(IST).strftime('%d %B %Y')}")
        report.append(f"Total updates detected: {len(updates)}\n")

        # Group by source
        by_source = {}
        for u in updates:
            src = u.get("source", "unknown")
            by_source.setdefault(src, []).append(u)

        for source, items in by_source.items():
            source_name = {
                "gazette": "Gazette of India",
                "prs": "PRS India Bill Tracker",
                "indian_kanoon": "Indian Kanoon (Court Judgments)",
            }.get(source, source)

            report.append(f"## {source_name} ({len(items)} updates)")
            for item in items:
                title = item.get("title", "Unknown")
                update_type = item.get("type", "")
                status = item.get("status", "")
                extra = f" [{status}]" if status else ""
                report.append(f"- **{title}**{extra} ({update_type})")
            report.append("")

        return "\n".join(report)


# ─────────────────────────────────────────────────────────
# CLI Entry Point
# ─────────────────────────────────────────────────────────
async def main():
    import sys

    tracker = LawUpdateTracker()
    updates = await tracker.run()

    report = LawUpdateReport.generate_report(updates)
    print("\n" + report)

    if "--daemon" in sys.argv:
        logger.info("Running in daemon mode — will check daily at 6:00 AM IST")
        while True:
            now = datetime.now(IST)
            next_run = now.replace(hour=6, minute=0, second=0, microsecond=0)
            if next_run <= now:
                next_run += timedelta(days=1)

            wait_seconds = (next_run - now).total_seconds()
            logger.info(f"Next scan at {next_run.isoformat()} ({wait_seconds/3600:.1f} hours)")
            await asyncio.sleep(wait_seconds)

            tracker = LawUpdateTracker()
            updates = await tracker.run()
            report = LawUpdateReport.generate_report(updates)
            print("\n" + report)


if __name__ == "__main__":
    asyncio.run(main())
