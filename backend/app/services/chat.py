import json
import logging
import re
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.chat import ChatSession, ChatMessage
from app.models.document_template import DocumentTemplate
from app.core.openai_client import get_openai_client, get_llm_model, LEGAL_SYSTEM_PROMPT
from app.services.rag import RAGService
from app.config import get_settings

logger = logging.getLogger(__name__)


# Map LLM document_type suggestions to template categories
DOCUMENT_TYPE_MAP = {
    "fir": "fir",
    "complaint": "complaint",
    "legal notice": "legal_notice",
    "bail application": "bail_application",
    "rti application": "rti",
}


class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_session(self, user_id: UUID | None = None):
        session = ChatSession(user_id=user_id)
        self.db.add(session)
        await self.db.flush()
        return session

    async def list_sessions(self, user_id: UUID | None = None):
        query = select(ChatSession).order_by(ChatSession.updated_at.desc())
        if user_id:
            query = query.where(ChatSession.user_id == user_id)
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_session(self, session_id: UUID):
        query = (
            select(ChatSession)
            .options(selectinload(ChatSession.messages))
            .where(ChatSession.id == session_id)
        )
        result = await self.db.execute(query)
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        return session

    LANGUAGE_NAMES: dict[str, str] = {
        "en": "English",
        "hi": "Hindi (हिन्दी)",
        "bn": "Bengali (বাংলা)",
        "te": "Telugu (తెలుగు)",
        "mr": "Marathi (मराठी)",
        "ta": "Tamil (தமிழ்)",
        "gu": "Gujarati (ગુજરાતી)",
        "kn": "Kannada (ಕನ್ನಡ)",
        "ml": "Malayalam (മലയാളം)",
        "pa": "Punjabi (ਪੰਜਾਬੀ)",
        "or": "Odia (ଓଡ଼ିଆ)",
        "ur": "Urdu (اردو)",
    }

    LANGUAGE_SCRIPTS: dict[str, str] = {
        "hi": "Devanagari script (e.g. हत्या की सज़ा)",
        "bn": "Bengali script (e.g. হত্যার শাস্তি)",
        "te": "Telugu script (e.g. హత్య శిక్ష)",
        "mr": "Devanagari script (e.g. खुनाची शिक्षा)",
        "ta": "Tamil script (e.g. கொலை தண்டனை)",
        "gu": "Gujarati script (e.g. હત્યાની સજા)",
        "kn": "Kannada script (e.g. ಕೊಲೆ ಶಿಕ್ಷೆ)",
        "ml": "Malayalam script (e.g. കൊലപാതക ശിക്ഷ)",
        "pa": "Gurmukhi script (e.g. ਕਤਲ ਦੀ ਸਜ਼ਾ)",
        "or": "Odia script (e.g. ହତ୍ୟାର ଶାସ୍ତି)",
        "ur": "Urdu/Nastaliq script (e.g. قتل کی سزا)",
    }

    async def _match_document_template(self, document_type: str | None) -> dict | None:
        """Match LLM's document_type suggestion to an actual DocumentTemplate."""
        if not document_type:
            return None
        category = DOCUMENT_TYPE_MAP.get(document_type.lower())
        if not category:
            return None
        query = (
            select(DocumentTemplate)
            .where(DocumentTemplate.category == category)
            .limit(1)
        )
        result = await self.db.execute(query)
        template = result.scalar_one_or_none()
        if not template:
            return None
        return {
            "template_id": str(template.id),
            "template_title": template.title,
            "description": template.description,
        }

    def _extract_bns_ipc_mappings(self, sections) -> list[dict] | None:
        """Extract BNS↔IPC mappings from RAG sections."""
        mappings = []
        seen = set()
        for s in sections:
            if s.law_code == "BNS" and s.ipc_equivalent:
                key = (s.section_number, s.ipc_equivalent)
                if key not in seen:
                    seen.add(key)
                    mappings.append({
                        "bns_section": s.section_number,
                        "ipc_section": s.ipc_equivalent,
                        "title": s.title,
                    })
            elif s.law_code == "IPC" and s.bns_equivalent:
                key = (s.bns_equivalent, s.section_number)
                if key not in seen:
                    seen.add(key)
                    mappings.append({
                        "bns_section": s.bns_equivalent,
                        "ipc_section": s.section_number,
                        "title": s.title,
                    })
        return mappings if mappings else None

    def _compute_confidence(self, sections, is_greeting: bool) -> float | None:
        """Compute confidence score based on RAG hit count."""
        if is_greeting:
            return None
        if not sections:
            return 0.3  # Low confidence — no RAG hits, general knowledge only
        count = len(sections)
        if count >= 3:
            return 0.9
        if count == 2:
            return 0.8
        return 0.65  # Single hit

    @staticmethod
    def _repair_truncated_json(raw: str) -> str | None:
        """Try to repair JSON truncated by token limit. Returns valid JSON string or None."""
        raw = raw.strip()
        if not raw.startswith('{'):
            return None
        try:
            json.loads(raw)
            return raw  # Already valid
        except json.JSONDecodeError:
            pass

        # Strategy 1: Find the last complete key-value pair and close JSON
        for trim in [0, 1, 2, 5, 10, 20, 50, 100]:
            attempt = raw if trim == 0 else raw[:-trim]
            attempt = re.sub(r',\s*"[^"]*$', '', attempt)
            attempt = re.sub(r',\s*$', '', attempt)
            attempt = re.sub(r':\s*"[^"]*$', ': null', attempt)
            attempt = re.sub(r':\s*\[[^\]]*$', ': []', attempt)
            open_braces = attempt.count('{') - attempt.count('}')
            open_brackets = attempt.count('[') - attempt.count(']')
            if open_braces >= 0 and open_brackets >= 0:
                attempt += ']' * open_brackets + '}' * open_braces
                try:
                    json.loads(attempt)
                    return attempt
                except json.JSONDecodeError:
                    continue

        # Strategy 2: Truncated inside the first string value (e.g. {"answer":"long text...)
        # Find the last complete JSON key-value and close it
        # Look for the pattern: {"key":"value that got truncated
        last_quote = raw.rfind('"')
        if last_quote > 0:
            # Check if we're inside an unclosed string — try closing it
            attempt = raw[:last_quote + 1]
            # Close remaining structure
            open_braces = attempt.count('{') - attempt.count('}')
            open_brackets = attempt.count('[') - attempt.count(']')
            if open_braces > 0:
                attempt += ']' * max(0, open_brackets) + '}' * open_braces
                try:
                    json.loads(attempt)
                    return attempt
                except json.JSONDecodeError:
                    pass

        # Strategy 3: Truncated mid-answer — close the answer string and JSON
        # Pattern: {"answer":"text that never closes...
        m = re.match(r'(\{"answer"\s*:\s*")', raw)
        if m:
            # Find a reasonable cutoff point (last complete sentence)
            answer_start = m.end()
            answer_text = raw[answer_start:]
            # Find last sentence boundary
            for sep in ['।', '. ', '.\n', '।\n', '!"', '?"']:
                idx = answer_text.rfind(sep)
                if idx > 50:
                    truncated_answer = answer_text[:idx + len(sep)].rstrip()
                    # Escape any unescaped quotes in the answer
                    truncated_answer = truncated_answer.replace('\\', '\\\\').replace('"', '\\"').replace('\\\\n', '\\n').replace('\\\\\\\\', '\\\\')
                    repaired = '{"answer":"' + truncated_answer + '"}'
                    try:
                        json.loads(repaired)
                        return repaired
                    except json.JSONDecodeError:
                        continue

        return None

    @staticmethod
    def _remove_repetitions(text: str) -> str:
        """Remove repeated sentences/paragraphs caused by LLM repetition loops."""
        # Split into sentences (handle Hindi punctuation। and regular .)
        sentences = re.split(r'(?<=[।.!?\n])\s*', text)
        seen: set[str] = set()
        unique: list[str] = []
        for s in sentences:
            s_stripped = s.strip()
            if not s_stripped:
                continue
            # Normalize for comparison (collapse whitespace)
            key = re.sub(r'\s+', ' ', s_stripped)
            if key not in seen:
                seen.add(key)
                unique.append(s_stripped)
        result = ' '.join(unique)
        # If we removed a lot of content, the LLM was looping
        if len(result) < len(text) * 0.7:
            logger.warning(f"[LLM] Removed repetitions: {len(text)} -> {len(result)} chars")
        return result

    async def send_message(self, session_id: UUID, user_message: str, language: str = "en", document_context: str | None = None, analysis_mode: str | None = None):
        import time as _time
        _t_start = _time.time()

        session = await self.get_session(session_id)

        # Save user message
        user_msg = ChatMessage(session_id=session_id, role="user", content=user_message)
        self.db.add(user_msg)
        await self.db.flush()

        # Always retrieve from RAG — use document excerpt for retrieval when present
        _t_rag = _time.time()
        rag_service = RAGService(self.db)
        rag_query = document_context[:500] if document_context else user_message
        sections = await rag_service.retrieve_sections(rag_query, max_sections=5)
        context = rag_service.format_context(sections)
        logger.info(f"[RAG] {_time.time()-_t_rag:.1f}s | Query: '{user_message[:60]}' | Sections: {len(sections)} | {[f'{s.law_code} §{s.section_number}' for s in sections]}")

        # Detect greetings for confidence score calculation only
        greeting_pattern = re.compile(
            r'^(hi|hello|hey|namaste|namaskar|hola|greetings|good\s*(morning|afternoon|evening|night)'
            r'|नमस्ते|नमस्कार|হ্যালো|నమస్కారం|வணக்கம்|નમસ્તે|ನಮಸ್ಕಾರ|നമസ്കാरം|ਸਤ ਸ੍ਰੀ ਅਕਾਲ|ନମସ୍କାର|السلام علیکم'
            r'|thanks?|thank\s*you|ok|okay|dhanyavad|धन्यवाद|ধন্যবাদ)\s*[!?.]*$',
            re.IGNORECASE
        )
        is_greeting = bool(greeting_pattern.match(user_message.strip()))

        # Build system prompt with RAG context
        system_prompt = LEGAL_SYSTEM_PROMPT

        # Add language instruction
        if language and language != "en":
            lang_name = self.LANGUAGE_NAMES.get(language, language)
            script_hint = self.LANGUAGE_SCRIPTS.get(language, "")
            script_line = f"\nYou MUST use {script_hint}." if script_hint else ""
            system_prompt += (
                f"\n\nLANGUAGE: Respond in {lang_name}.{script_line}\n"
                f"- answer, action_steps, follow_up_questions: MUST be in {lang_name} native script.\n"
                f"- Keep answer SHORT (3-5 sentences) to fit within token limit.\n"
                f"- Section numbers and act names stay in English.\n"
                f"- bail_status, punishment_summary, helplines stay in English.\n"
                f"- Return ALL JSON fields. Set unused to null/[]."
            )

        # Build conversation history for OpenAI
        history = [{"role": m.role, "content": m.content} for m in session.messages]
        prior = history[:-1][-6:] if len(history) > 1 else []

        messages = [{"role": "system", "content": system_prompt}]
        messages += prior

        # Inject RAG context right before the current user message
        if context:
            messages.append({
                "role": "system",
                "content": (
                    "IMPORTANT: The following legal sections are retrieved from the database "
                    "specifically for the user's CURRENT question. Base your answer ONLY on "
                    "these sections. Ignore any previous conversation topics.\n\n"
                    "--- RELEVANT LEGAL SECTIONS ---\n\n"
                    + context
                    + "\n\n--- END OF LEGAL SECTIONS ---"
                ),
            })

        # Inject uploaded document text for analysis
        if document_context and analysis_mode == "case_analysis":
            messages.append({
                "role": "system",
                "content": (
                    "--- UPLOADED CASE DOCUMENT ---\n\n"
                    + document_context
                    + "\n\n--- END OF CASE DOCUMENT ---\n\n"
                    "The user has uploaded a case document for STRATEGIC LITIGATION ANALYSIS. "
                    "Analyze it thoroughly against Indian law and provide a comprehensive JSON object with these fields:\n\n"
                    "1. \"case_summary\": 2-3 paragraph summary of the case facts, claims, and parties\n"
                    "2. \"case_type\": type of case — \"Criminal\"/\"Civil\"/\"Consumer\"/\"Family\"/\"Property\"/\"Labour\"/\"Constitutional\"\n"
                    "3. \"parties\": brief description like \"State vs Rajesh Kumar\" or \"Petitioner vs Respondent\"\n"
                    "4. \"win_probability\": integer 0-100 estimating the likelihood of success based on facts, evidence, and precedents\n"
                    "5. \"sub_scores\": {\"legal_merit\": 0-10, \"evidence_strength\": 0-10, \"precedent_support\": 0-10, \"procedural_compliance\": 0-10}\n"
                    "6. \"strong_points\": [list of strengths and favorable aspects]\n"
                    "7. \"weak_points\": [list of weaknesses, vulnerabilities, or gaps]\n"
                    "8. \"improvement_suggestions\": [specific suggestions to improve drafting and presentation]\n"
                    "9. \"strengthening_strategies\": [actionable strategies to strengthen the case]\n"
                    "10. \"relevant_sections\": [{\"law_code\": \"...\", \"section_number\": \"...\", \"title\": \"...\"}]\n"
                    "11. \"risk_assessment\": \"Strong\" or \"Moderate\" or \"Weak\" with brief explanation\n"
                    "12. \"recommended_next_steps\": [ordered list of what to do next, each with estimated timeframe]\n"
                    "13. \"draft_petition\": A complete draft legal petition/argument text (2-3 paragraphs) with proper legal formatting, citing relevant sections and facts\n"
                    "14. \"draft_arguments\": Written arguments as a plain string with section references, structured as numbered points\n"
                    "15. \"counter_arguments\": [{\"argument\": \"what the opposing side will argue\", \"counter\": \"how to counter it\"}] — predict 3-5 opposition arguments and rebuttals\n"
                    "16. \"similar_precedents\": [{\"case_name\": \"landmark case name\", \"citation\": \"year/court\", \"relevance\": \"why this case supports the argument\"}] — 3-5 similar Indian landmark judgments\n"
                    "17. \"evidence_checklist\": [{\"item\": \"evidence description\", \"priority\": \"Critical/Important/Supporting\", \"status\": \"Available/To Collect/Missing\"}] — comprehensive evidence list\n"
                    "18. \"cross_examination\": [{\"witness\": \"witness name/role\", \"questions\": [\"key question 1\", \"key question 2\"]}] — cross-examination questions for each witness\n\n"
                    "Be thorough, specific, and practical. Reference actual Indian law sections and real landmark cases."
                ),
            })
        elif document_context:
            messages.append({
                "role": "system",
                "content": (
                    "--- UPLOADED DOCUMENT TEXT ---\n\n"
                    + document_context
                    + "\n\n--- END OF DOCUMENT TEXT ---\n\n"
                    "The user has uploaded a legal document for verification. In addition to your normal JSON response fields, "
                    "you MUST include a \"document_analysis\" object with these fields:\n"
                    "- \"document_type\": string (e.g. \"Rental Agreement\", \"Sale Deed\", \"FIR\", \"Power of Attorney\")\n"
                    "- \"validity_status\": \"valid\" | \"potentially_invalid\" | \"invalid\"\n"
                    "- \"issues_found\": [list of specific legal issues or red flags found]\n"
                    "- \"missing_clauses\": [list of important clauses that are missing]\n"
                    "- \"recommendations\": [list of actionable recommendations]\n"
                    "- \"relevant_laws\": [list of applicable laws/acts/sections]\n"
                    "- \"summary\": \"Brief one-paragraph summary of the document\"\n"
                    "Analyze the document thoroughly against Indian law."
                ),
            })

        messages.append({"role": "user", "content": user_message})

        # Update session title from first message
        if len(session.messages) <= 1:
            session.title = user_message[:100]

        # Call OpenAI API with structured JSON output
        _t_llm = _time.time()
        llm_data = None
        # Non-English needs more tokens (Unicode chars = ~2x tokens); documents need even more
        max_tokens = 8000 if analysis_mode == "case_analysis" else (3000 if document_context else (2500 if language != "en" else 1500))
        try:
            client = get_openai_client()
            response = await client.chat.completions.create(
                model=get_llm_model(),
                max_tokens=max_tokens,
                temperature=0.3,
                frequency_penalty=0.3,  # Reduce repetition loops in llama models
                messages=messages,
                response_format={"type": "json_object"},
            )
            raw_content = response.choices[0].message.content
            logger.debug(f"[LLM] Raw response length: {len(raw_content) if raw_content else 0}")
            try:
                # Try parsing original content first (preserves structural whitespace)
                llm_data = json.loads(raw_content)
                logger.debug(f"[LLM] Parsed JSON keys: {list(llm_data.keys()) if isinstance(llm_data, dict) else 'not-dict'}")
                answer_val = llm_data.get("answer")
                if answer_val is None or (isinstance(answer_val, str) and not answer_val.strip()):
                    # Empty/null answer — provide a default instead of leaking raw JSON
                    assistant_content = "Welcome to AI Legal Guru! How can I help you with Indian law today?"
                else:
                    assistant_content = answer_val
                # Ensure answer is a clean string (not a dict/list)
                if not isinstance(assistant_content, str):
                    assistant_content = str(assistant_content)
                # Handle double-wrapped JSON: LLM put entire JSON as the answer string
                if isinstance(assistant_content, str) and assistant_content.strip().startswith('{'):
                    inner_str = assistant_content.strip()
                    try:
                        inner = json.loads(inner_str)
                        if isinstance(inner, dict) and "answer" in inner:
                            llm_data.update(inner)
                            assistant_content = inner.get("answer") or assistant_content
                            logger.info("[LLM] Unwrapped double-nested JSON")
                    except (json.JSONDecodeError, TypeError):
                        # Inner JSON is truncated — try to repair it
                        repaired = self._repair_truncated_json(inner_str)
                        if repaired:
                            try:
                                inner = json.loads(repaired)
                                if isinstance(inner, dict) and "answer" in inner:
                                    llm_data.update(inner)
                                    assistant_content = inner.get("answer") or assistant_content
                                    logger.info("[LLM] Unwrapped truncated double-nested JSON")
                            except (json.JSONDecodeError, TypeError):
                                pass
                        # Still raw JSON? Extract answer with regex
                        if assistant_content.strip().startswith('{'):
                            m = re.search(r'"answer"\s*:\s*"((?:[^"\\]|\\.)*)"', inner_str, re.DOTALL)
                            if m:
                                assistant_content = m.group(1).replace('\\n', '\n').replace('\\"', '"')
                                logger.info("[LLM] Extracted answer from double-wrapped JSON via regex")
                            else:
                                # Last resort: strip JSON markers
                                m2 = re.search(r'"answer"\s*:\s*"(.*)', inner_str, re.DOTALL)
                                if m2:
                                    val = m2.group(1)
                                    val = re.sub(r'"\s*,\s*"(action_steps|helplines|bail_status|follow_up).*$', '', val, flags=re.DOTALL)
                                    assistant_content = val.rstrip('"}').replace('\\n', '\n').replace('\\"', '"')
                                    logger.info("[LLM] Extracted answer from truncated double-wrap")
            except (json.JSONDecodeError, TypeError) as parse_err:
                logger.warning(f"[LLM] JSON parse failed: {parse_err}. Raw: {raw_content[:200]}")
                # Fix raw newlines inside JSON strings and retry
                if raw_content:
                    # Replace bare newlines/tabs that break JSON parsing
                    cleaned = raw_content.replace('\r\n', '\\n').replace('\r', '\\n').replace('\n', '\\n').replace('\t', ' ')
                    try:
                        llm_data = json.loads(cleaned)
                        assistant_content = llm_data.get("answer") or "Welcome to AI Legal Guru!"
                        if not isinstance(assistant_content, str):
                            assistant_content = str(assistant_content)
                        logger.info("[LLM] Parsed after newline cleanup")
                    except (json.JSONDecodeError, TypeError):
                        pass
                # Try to repair truncated JSON (token limit cut off the output)
                if llm_data is None and raw_content and raw_content.strip().startswith('{'):
                    repaired = self._repair_truncated_json(raw_content.replace('\n', '\\n').replace('\t', ' '))
                    if repaired:
                        try:
                            llm_data = json.loads(repaired)
                            assistant_content = llm_data.get("answer") or "Welcome to AI Legal Guru!"
                            if not isinstance(assistant_content, str):
                                assistant_content = str(assistant_content)
                            logger.info("[LLM] Recovered structured data from truncated JSON")
                        except (json.JSONDecodeError, TypeError):
                            llm_data = None

                if llm_data is None:
                    # Fallback: regex to extract answer field from malformed JSON
                    answer_match = re.search(
                        r'"answer"\s*:\s*"((?:[^"\\]|\\.|[\n\r])*?)"',
                        raw_content or "", re.DOTALL
                    )
                    if answer_match:
                        assistant_content = answer_match.group(1)
                        assistant_content = assistant_content.replace('\\n', '\n').replace('\\r', '').replace('\\"', '"').replace('\\\\', '\\')
                    else:
                        assistant_content = raw_content or ""
                        # Strip JSON wrapper if visible
                        if assistant_content.startswith('{') and '"answer"' in assistant_content:
                            m = re.search(r'"answer"\s*:\s*"(.*)', assistant_content, re.DOTALL)
                            if m:
                                val = m.group(1)
                                val = re.sub(r'"\s*,\s*"(action_steps|helplines|bail_status|follow_up_questions|is_cognizable|punishment_summary).*$', '', val, flags=re.DOTALL)
                                val = val.rstrip('"}').strip()
                                assistant_content = val.replace('\\n', '\n').replace('\\"', '"')
            # Final cleanup: replace literal \n sequences that LLM sometimes outputs
            if assistant_content and '\\n' in assistant_content:
                assistant_content = assistant_content.replace('\\n', '\n')
            # Remove repeated paragraphs (llama repetition loop)
            if assistant_content and len(assistant_content) > 200:
                assistant_content = self._remove_repetitions(assistant_content)
        except Exception as e:
            logger.error(f"[LLM] Error for query '{user_message[:80]}': {type(e).__name__}: {e}")
            assistant_content = (
                "I apologize, but I'm unable to process your request at the moment. "
                "Please try again later.\n\n"
                "This is AI-generated legal information, not legal advice. "
                "Please consult a qualified lawyer for your specific situation."
            )

        logger.info(f"[LLM] {_time.time()-_t_llm:.1f}s | Total: {_time.time()-_t_start:.1f}s | lang={language}")

        # Log warning if non-English response lacks native script characters
        if language and language != "en" and assistant_content and len(assistant_content) > 50:
            non_ascii = sum(1 for c in assistant_content if ord(c) > 127)
            total_alpha = sum(1 for c in assistant_content if c.isalpha())
            ratio = non_ascii / max(total_alpha, 1)
            if ratio < 0.15:
                logger.warning(
                    f"[TRANSLATION] Response for '{language}' has {non_ascii}/{total_alpha} "
                    f"non-ASCII alpha chars ({ratio:.0%}) — may be in Roman transliteration instead of native script"
                )

        # Save assistant message
        assistant_msg = ChatMessage(session_id=session_id, role="assistant", content=assistant_content)
        self.db.add(assistant_msg)
        await self.db.flush()

        # Build referenced sections with IDs
        referenced_sections = [
            {
                "id": str(s.id),
                "law_code": s.law_code,
                "section_number": s.section_number,
                "title": s.title,
            }
            for s in sections
        ]

        # Build structured response
        result = {
            "session_id": session_id,
            "message": assistant_msg,
            "referenced_sections": referenced_sections,
            "confidence_score": self._compute_confidence(sections, is_greeting),
        }

        def _to_list(val, split_str: bool = True) -> list:
            """Safely coerce LLM output to a list (handles null, str, list)."""
            if isinstance(val, list):
                return val
            if val is None:
                return []
            if isinstance(val, str) and split_str:
                return [s.strip() for s in val.split(",") if s.strip()]
            return []

        # Extract structured fields from LLM JSON
        if llm_data and isinstance(llm_data, dict):
            action_steps = llm_data.get("action_steps")
            if action_steps and isinstance(action_steps, list):
                result["action_steps"] = [s for s in action_steps if isinstance(s, str) and s.strip()]

            helplines = llm_data.get("helplines")
            if helplines and isinstance(helplines, list):
                result["helplines"] = [
                    {"name": h.get("name", ""), "number": h.get("number", ""), "description": h.get("description")}
                    for h in helplines
                    if isinstance(h, dict) and h.get("name") and h.get("number")
                ]

            bail_status = llm_data.get("bail_status")
            if bail_status and isinstance(bail_status, str):
                result["bail_status"] = bail_status

            is_cognizable = llm_data.get("is_cognizable")
            if isinstance(is_cognizable, bool):
                result["is_cognizable"] = is_cognizable

            punishment = llm_data.get("punishment_summary")
            if punishment and isinstance(punishment, str):
                result["punishment_summary"] = punishment

            deadlines = llm_data.get("deadlines")
            if deadlines and isinstance(deadlines, list):
                result["deadlines"] = [
                    {"action": d.get("action", ""), "time_limit": d.get("time_limit", ""), "details": d.get("details")}
                    for d in deadlines
                    if isinstance(d, dict) and d.get("action") and d.get("time_limit")
                ]

            useful_links = llm_data.get("useful_links")
            if useful_links and isinstance(useful_links, list):
                result["useful_links"] = [
                    {"title": lnk.get("title", ""), "url": lnk.get("url", ""), "description": lnk.get("description")}
                    for lnk in useful_links
                    if isinstance(lnk, dict) and lnk.get("title") and lnk.get("url", "").startswith("http")
                ]

            follow_ups = llm_data.get("follow_up_questions")
            if follow_ups and isinstance(follow_ups, list):
                result["follow_up_questions"] = [q for q in follow_ups if isinstance(q, str) and q.strip()][:3]

            # Match document suggestion
            doc_type = llm_data.get("document_type")
            doc_suggestion = await self._match_document_template(doc_type)
            if doc_suggestion:
                result["document_suggestion"] = doc_suggestion

            # Extract document analysis for uploaded documents
            if document_context:
                doc_analysis = llm_data.get("document_analysis")
                if doc_analysis and isinstance(doc_analysis, dict):
                    result["document_analysis"] = {
                        "document_type": doc_analysis.get("document_type"),
                        "validity_status": doc_analysis.get("validity_status"),
                        "issues_found": _to_list(doc_analysis.get("issues_found")),
                        "missing_clauses": _to_list(doc_analysis.get("missing_clauses")),
                        "recommendations": _to_list(doc_analysis.get("recommendations")),
                        "relevant_laws": _to_list(doc_analysis.get("relevant_laws")),
                        "summary": doc_analysis.get("summary"),
                    }

            # Extract FIR/Complaint draft
            fir_draft = llm_data.get("fir_draft")
            if fir_draft and isinstance(fir_draft, dict) and fir_draft.get("draft_text"):
                result["fir_draft"] = {
                    "title": fir_draft.get("title"),
                    "draft_text": fir_draft.get("draft_text"),
                    "applicable_sections": _to_list(fir_draft.get("applicable_sections")),
                    "filing_instructions": _to_list(fir_draft.get("filing_instructions")),
                    "authority": fir_draft.get("authority"),
                }

            # Extract diagnosis flow
            diagnosis = llm_data.get("diagnosis_flow")
            if diagnosis and isinstance(diagnosis, dict) and diagnosis.get("category"):
                result["diagnosis_flow"] = {
                    "category": diagnosis.get("category"),
                    "severity": diagnosis.get("severity"),
                    "next_questions": _to_list(diagnosis.get("next_questions"), split_str=False),
                    "preliminary_assessment": diagnosis.get("preliminary_assessment"),
                    "recommended_actions": _to_list(diagnosis.get("recommended_actions")),
                }

            # Extract cost estimate
            cost = llm_data.get("cost_estimate")
            if cost and isinstance(cost, dict) and (cost.get("total_estimate") or cost.get("court_fees")):
                result["cost_estimate"] = {
                    "court_fees": cost.get("court_fees"),
                    "lawyer_fees": cost.get("lawyer_fees"),
                    "stamp_duty": cost.get("stamp_duty"),
                    "other_costs": [c for c in _to_list(cost.get("other_costs"), split_str=False) if isinstance(c, dict)],
                    "total_estimate": cost.get("total_estimate"),
                    "legal_aid_eligible": cost.get("legal_aid_eligible"),
                    "notes": cost.get("notes"),
                }

            # Extract limitation period
            limitation = llm_data.get("limitation_period")
            if limitation and isinstance(limitation, dict) and limitation.get("time_limit"):
                result["limitation_period"] = {
                    "applicable_law": limitation.get("applicable_law"),
                    "time_limit": limitation.get("time_limit"),
                    "start_date_description": limitation.get("start_date_description"),
                    "exceptions": _to_list(limitation.get("exceptions")),
                    "consequences": limitation.get("consequences"),
                    "urgent": limitation.get("urgent"),
                }

            # Extract case strength assessment
            strength = llm_data.get("case_strength")
            if strength and isinstance(strength, dict) and strength.get("strength_score") is not None:
                result["case_strength"] = {
                    "strength_score": strength.get("strength_score"),
                    "strength_label": strength.get("strength_label"),
                    "favorable_factors": _to_list(strength.get("favorable_factors")),
                    "unfavorable_factors": _to_list(strength.get("unfavorable_factors")),
                    "evidence_needed": _to_list(strength.get("evidence_needed")),
                    "success_likelihood": strength.get("success_likelihood"),
                    "recommendation": strength.get("recommendation"),
                }

            # Extract case analysis for uploaded case documents
            if analysis_mode == "case_analysis":
                # LLM may nest under "case_analysis" key or put fields at top level
                ca = llm_data.get("case_analysis")
                if not ca or not isinstance(ca, dict):
                    # Check if fields are at top level
                    if llm_data.get("strong_points") or llm_data.get("weak_points") or llm_data.get("case_summary"):
                        ca = llm_data
                if ca and isinstance(ca, dict):
                    # Extract sub_scores
                    raw_sub = ca.get("sub_scores")
                    sub_scores = None
                    if raw_sub and isinstance(raw_sub, dict):
                        sub_scores = {
                            "legal_merit": raw_sub.get("legal_merit"),
                            "evidence_strength": raw_sub.get("evidence_strength"),
                            "precedent_support": raw_sub.get("precedent_support"),
                            "procedural_compliance": raw_sub.get("procedural_compliance"),
                        }
                    result["case_analysis"] = {
                        "case_summary": ca.get("case_summary"),
                        "case_type": ca.get("case_type"),
                        "parties": " vs ".join(ca["parties"].values()) if isinstance(ca.get("parties"), dict) else ca.get("parties"),
                        "win_probability": ca.get("win_probability"),
                        "sub_scores": sub_scores,
                        "strong_points": _to_list(ca.get("strong_points")),
                        "weak_points": _to_list(ca.get("weak_points")),
                        "improvement_suggestions": _to_list(ca.get("improvement_suggestions")),
                        "strengthening_strategies": _to_list(ca.get("strengthening_strategies")),
                        "relevant_sections": [
                            {"law_code": s.get("law_code", ""), "section_number": s.get("section_number", ""), "title": s.get("title", "")}
                            for s in _to_list(ca.get("relevant_sections"), split_str=False)
                            if isinstance(s, dict)
                        ],
                        "risk_assessment": ca.get("risk_assessment"),
                        "recommended_next_steps": [
                            s.get("action", str(s)) if isinstance(s, dict) else str(s)
                            for s in _to_list(ca.get("recommended_next_steps"), split_str=False)
                        ],
                        "draft_petition": ca["draft_petition"].get("_text", str(ca["draft_petition"])) if isinstance(ca.get("draft_petition"), dict) else ca.get("draft_petition"),
                        "draft_arguments": ca["draft_arguments"].get("_text", str(ca["draft_arguments"])) if isinstance(ca.get("draft_arguments"), dict) else ca.get("draft_arguments"),
                        "counter_arguments": [
                            {"argument": c.get("argument", ""), "counter": c.get("counter", "")}
                            for c in _to_list(ca.get("counter_arguments"), split_str=False)
                            if isinstance(c, dict) and c.get("argument")
                        ],
                        "similar_precedents": [
                            {"case_name": p.get("case_name", ""), "citation": p.get("citation"), "relevance": p.get("relevance")}
                            for p in _to_list(ca.get("similar_precedents"), split_str=False)
                            if isinstance(p, dict) and p.get("case_name")
                        ],
                        "evidence_checklist": [
                            {"item": e.get("item", ""), "priority": e.get("priority"), "status": e.get("status")}
                            for e in _to_list(ca.get("evidence_checklist"), split_str=False)
                            if isinstance(e, dict) and e.get("item")
                        ],
                        "cross_examination": [
                            {"witness": w.get("witness", ""), "questions": _to_list(w.get("questions"))}
                            for w in _to_list(ca.get("cross_examination"), split_str=False)
                            if isinstance(w, dict) and w.get("witness")
                        ],
                    }

        # Extract BNS↔IPC mappings from RAG sections
        bns_ipc = self._extract_bns_ipc_mappings(sections)
        if bns_ipc:
            result["bns_ipc_mapping"] = bns_ipc

        return result
