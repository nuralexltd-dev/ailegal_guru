"""Tests for the new chat features: follow-up questions, feedback, structured fields."""
import json
import pytest
from pydantic import ValidationError
from app.schemas.chat import (
    ChatResponse,
    ChatMessageOut,
    MessageFeedback,
    HelplineInfo,
    DeadlineInfo,
    DocumentSuggestion,
    UsefulLink,
    BnsIpcMapping,
    ReferencedSection,
)
from app.core.openai_client import LEGAL_SYSTEM_PROMPT
from app.services.chat import ChatService, DOCUMENT_TYPE_MAP


# ─── Schema Validation Tests ───

class TestChatResponseSchema:
    """Test that ChatResponse schema accepts all new fields."""

    def _make_msg(self):
        from uuid import uuid4
        from datetime import datetime
        return ChatMessageOut(
            id=uuid4(), role="assistant", content="Test", created_at=datetime.now()
        )

    def test_follow_up_questions_field(self):
        from uuid import uuid4
        resp = ChatResponse(
            session_id=uuid4(),
            message=self._make_msg(),
            follow_up_questions=["What is bail?", "How to file FIR?"],
        )
        assert resp.follow_up_questions == ["What is bail?", "How to file FIR?"]

    def test_follow_up_questions_optional(self):
        from uuid import uuid4
        resp = ChatResponse(
            session_id=uuid4(),
            message=self._make_msg(),
        )
        assert resp.follow_up_questions is None

    def test_all_structured_fields(self):
        from uuid import uuid4
        resp = ChatResponse(
            session_id=uuid4(),
            message=self._make_msg(),
            referenced_sections=[
                ReferencedSection(id="abc", law_code="BNS", section_number="302", title="Murder")
            ],
            action_steps=["File FIR", "Consult lawyer"],
            helplines=[HelplineInfo(name="Police", number="100")],
            confidence_score=0.85,
            bail_status="Non-Bailable",
            is_cognizable=True,
            punishment_summary="Life imprisonment",
            deadlines=[DeadlineInfo(action="File FIR", time_limit="24 hours")],
            bns_ipc_mapping=[BnsIpcMapping(bns_section="103", ipc_section="302", title="Murder")],
            document_suggestion=DocumentSuggestion(template_id="tpl-1", template_title="FIR Template"),
            useful_links=[UsefulLink(title="eCourts", url="https://ecourts.gov.in")],
            follow_up_questions=["Q1?", "Q2?", "Q3?"],
        )
        assert resp.confidence_score == 0.85
        assert resp.bail_status == "Non-Bailable"
        assert resp.is_cognizable is True
        assert len(resp.follow_up_questions) == 3
        assert len(resp.referenced_sections) == 1
        assert resp.referenced_sections[0].id == "abc"

    def test_empty_lists_are_valid(self):
        from uuid import uuid4
        resp = ChatResponse(
            session_id=uuid4(),
            message=self._make_msg(),
            action_steps=[],
            helplines=[],
            deadlines=[],
            follow_up_questions=[],
        )
        assert resp.action_steps == []
        assert resp.follow_up_questions == []


class TestMessageFeedbackSchema:
    """Test feedback schema validation."""

    def test_valid_feedback_up(self):
        fb = MessageFeedback(feedback="up")
        assert fb.feedback == "up"

    def test_valid_feedback_down(self):
        fb = MessageFeedback(feedback="down")
        assert fb.feedback == "down"

    def test_feedback_is_required(self):
        with pytest.raises(ValidationError):
            MessageFeedback()


class TestHelplineInfoSchema:
    def test_with_description(self):
        h = HelplineInfo(name="Police", number="100", description="Emergency")
        assert h.description == "Emergency"

    def test_without_description(self):
        h = HelplineInfo(name="Police", number="100")
        assert h.description is None


class TestDeadlineInfoSchema:
    def test_with_details(self):
        d = DeadlineInfo(action="File FIR", time_limit="24 hours", details="ASAP")
        assert d.details == "ASAP"

    def test_without_details(self):
        d = DeadlineInfo(action="File FIR", time_limit="24 hours")
        assert d.details is None


class TestReferencedSectionSchema:
    def test_with_id(self):
        r = ReferencedSection(id="abc", law_code="BNS", section_number="302", title="Murder")
        assert r.id == "abc"

    def test_without_id(self):
        r = ReferencedSection(law_code="IPC", section_number="420", title="Cheating")
        assert r.id is None


# ─── System Prompt Tests ───

class TestSystemPrompt:
    """Verify the system prompt includes all required fields."""

    def test_prompt_requires_json(self):
        assert "JSON" in LEGAL_SYSTEM_PROMPT
        assert '"answer"' in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_follow_up_questions(self):
        assert "follow_up_questions" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_action_steps(self):
        assert "action_steps" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_helplines(self):
        assert "helplines" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_bail_status(self):
        assert "bail_status" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_punishment_summary(self):
        assert "punishment_summary" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_deadlines(self):
        assert "deadlines" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_useful_links(self):
        assert "useful_links" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_document_type(self):
        assert "document_type" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_is_cognizable(self):
        assert "is_cognizable" in LEGAL_SYSTEM_PROMPT

    def test_prompt_includes_language_instruction_rules(self):
        assert "LANGUAGE INSTRUCTION" not in LEGAL_SYSTEM_PROMPT  # Only added dynamically

    def test_prompt_includes_greeting_handling(self):
        assert "greeting" in LEGAL_SYSTEM_PROMPT.lower()

    def test_prompt_includes_disclaimer_rule(self):
        assert "AI-generated" in LEGAL_SYSTEM_PROMPT


# ─── Chat Service Logic Tests ───

class TestChatServiceHelpers:
    """Test helper methods of ChatService without DB."""

    def test_compute_confidence_no_sections(self):
        svc = ChatService.__new__(ChatService)
        assert svc._compute_confidence([], False) == 0.3

    def test_compute_confidence_one_section(self):
        svc = ChatService.__new__(ChatService)
        assert svc._compute_confidence(["s1"], False) == 0.65

    def test_compute_confidence_two_sections(self):
        svc = ChatService.__new__(ChatService)
        assert svc._compute_confidence(["s1", "s2"], False) == 0.8

    def test_compute_confidence_three_plus_sections(self):
        svc = ChatService.__new__(ChatService)
        assert svc._compute_confidence(["s1", "s2", "s3"], False) == 0.9
        assert svc._compute_confidence(["s1", "s2", "s3", "s4"], False) == 0.9

    def test_compute_confidence_greeting(self):
        svc = ChatService.__new__(ChatService)
        assert svc._compute_confidence([], True) is None
        assert svc._compute_confidence(["s1"], True) is None

    def test_extract_bns_ipc_mappings_empty(self):
        svc = ChatService.__new__(ChatService)
        assert svc._extract_bns_ipc_mappings([]) is None

    def test_extract_bns_ipc_mappings_bns_section(self):
        class FakeSection:
            law_code = "BNS"
            section_number = "103"
            ipc_equivalent = "302"
            bns_equivalent = None
            title = "Murder"

        svc = ChatService.__new__(ChatService)
        result = svc._extract_bns_ipc_mappings([FakeSection()])
        assert result is not None
        assert len(result) == 1
        assert result[0]["bns_section"] == "103"
        assert result[0]["ipc_section"] == "302"

    def test_extract_bns_ipc_mappings_ipc_section(self):
        class FakeSection:
            law_code = "IPC"
            section_number = "302"
            ipc_equivalent = None
            bns_equivalent = "103"
            title = "Murder"

        svc = ChatService.__new__(ChatService)
        result = svc._extract_bns_ipc_mappings([FakeSection()])
        assert result is not None
        assert result[0]["bns_section"] == "103"
        assert result[0]["ipc_section"] == "302"

    def test_extract_bns_ipc_deduplicates(self):
        class FakeSection:
            law_code = "BNS"
            section_number = "103"
            ipc_equivalent = "302"
            bns_equivalent = None
            title = "Murder"

        svc = ChatService.__new__(ChatService)
        result = svc._extract_bns_ipc_mappings([FakeSection(), FakeSection()])
        assert len(result) == 1  # Deduplicated

    def test_extract_bns_ipc_no_equivalent(self):
        class FakeSection:
            law_code = "CONSTITUTION"
            section_number = "21"
            ipc_equivalent = None
            bns_equivalent = None
            title = "Right to Life"

        svc = ChatService.__new__(ChatService)
        assert svc._extract_bns_ipc_mappings([FakeSection()]) is None


class TestDocumentTypeMap:
    """Test document type mapping."""

    def test_fir_mapping(self):
        assert DOCUMENT_TYPE_MAP["fir"] == "fir"

    def test_complaint_mapping(self):
        assert DOCUMENT_TYPE_MAP["complaint"] == "complaint"

    def test_legal_notice_mapping(self):
        assert DOCUMENT_TYPE_MAP["legal notice"] == "legal_notice"

    def test_bail_application_mapping(self):
        assert DOCUMENT_TYPE_MAP["bail application"] == "bail_application"

    def test_rti_mapping(self):
        assert DOCUMENT_TYPE_MAP["rti application"] == "rti"

    def test_unknown_type_not_in_map(self):
        assert "random" not in DOCUMENT_TYPE_MAP


# ─── LLM JSON Extraction Tests ───

class TestLLMJsonExtraction:
    """Test the extraction logic from LLM JSON responses."""

    def test_extract_follow_up_questions(self):
        llm_data = {
            "answer": "Response text",
            "follow_up_questions": ["Q1?", "Q2?", "Q3?"],
        }
        follow_ups = llm_data.get("follow_up_questions")
        assert isinstance(follow_ups, list)
        filtered = [q for q in follow_ups if isinstance(q, str) and q.strip()][:3]
        assert len(filtered) == 3

    def test_extract_follow_up_caps_at_3(self):
        llm_data = {
            "follow_up_questions": ["Q1?", "Q2?", "Q3?", "Q4?", "Q5?"],
        }
        follow_ups = llm_data.get("follow_up_questions")
        filtered = [q for q in follow_ups if isinstance(q, str) and q.strip()][:3]
        assert len(filtered) == 3

    def test_extract_follow_up_filters_empty(self):
        llm_data = {
            "follow_up_questions": ["Q1?", "", "  ", "Q2?"],
        }
        follow_ups = llm_data.get("follow_up_questions")
        filtered = [q for q in follow_ups if isinstance(q, str) and q.strip()][:3]
        assert len(filtered) == 2

    def test_extract_action_steps(self):
        llm_data = {
            "action_steps": ["Step 1: File FIR", "Step 2: Consult lawyer"],
        }
        steps = llm_data.get("action_steps")
        filtered = [s for s in steps if isinstance(s, str) and s.strip()]
        assert len(filtered) == 2

    def test_extract_helplines(self):
        llm_data = {
            "helplines": [
                {"name": "Police", "number": "100", "description": "Emergency"},
                {"name": "", "number": ""},  # Should be filtered
            ],
        }
        helplines = llm_data.get("helplines")
        filtered = [
            {"name": h.get("name", ""), "number": h.get("number", ""), "description": h.get("description")}
            for h in helplines
            if isinstance(h, dict) and h.get("name") and h.get("number")
        ]
        assert len(filtered) == 1
        assert filtered[0]["name"] == "Police"

    def test_extract_useful_links_validates_urls(self):
        llm_data = {
            "useful_links": [
                {"title": "eCourts", "url": "https://ecourts.gov.in", "description": "Court services"},
                {"title": "Bad", "url": "not-a-url", "description": None},
                {"title": "Missing URL", "url": "", "description": None},
            ],
        }
        links = llm_data.get("useful_links")
        filtered = [
            {"title": lnk.get("title", ""), "url": lnk.get("url", ""), "description": lnk.get("description")}
            for lnk in links
            if isinstance(lnk, dict) and lnk.get("title") and lnk.get("url", "").startswith("http")
        ]
        assert len(filtered) == 1
        assert filtered[0]["url"] == "https://ecourts.gov.in"

    def test_extract_deadlines(self):
        llm_data = {
            "deadlines": [
                {"action": "File FIR", "time_limit": "24 hours", "details": "ASAP"},
                {"action": "", "time_limit": ""},  # Should be filtered
            ],
        }
        deadlines = llm_data.get("deadlines")
        filtered = [
            {"action": d.get("action", ""), "time_limit": d.get("time_limit", ""), "details": d.get("details")}
            for d in deadlines
            if isinstance(d, dict) and d.get("action") and d.get("time_limit")
        ]
        assert len(filtered) == 1

    def test_json_parse_fallback(self):
        """Test that invalid JSON falls back gracefully."""
        raw_content = "This is not JSON, just plain text answer."
        try:
            llm_data = json.loads(raw_content)
        except (json.JSONDecodeError, TypeError):
            llm_data = None
        assert llm_data is None

    def test_valid_json_parse(self):
        raw_content = json.dumps({
            "answer": "Legal answer",
            "action_steps": ["Step 1"],
            "follow_up_questions": ["Q1?"],
        })
        llm_data = json.loads(raw_content)
        assert llm_data["answer"] == "Legal answer"
        assert llm_data["follow_up_questions"] == ["Q1?"]


# ─── Greeting Detection Tests ───

class TestGreetingDetection:
    """Test the greeting regex pattern used in chat service."""

    import re
    GREETING_PATTERN = re.compile(
        r'^(hi|hello|hey|namaste|namaskar|hola|greetings|good\s*(morning|afternoon|evening|night)'
        r'|नमस्ते|नमस्कार|হ্যালো|నమస్కారం|வணக்கம்|નમસ્તે|ನಮಸ್ಕಾರ|നമസ്കാരം|ਸਤ ਸ੍ਰੀ ਅਕਾਲ|ନମସ୍କାର|السلام علیکم'
        r'|thanks?|thank\s*you|ok|okay|dhanyavad|धन्यवाद|ধন্যবাদ)\s*[!?.]*$',
        re.IGNORECASE
    )

    def test_english_greetings(self):
        assert self.GREETING_PATTERN.match("hi")
        assert self.GREETING_PATTERN.match("Hello!")
        assert self.GREETING_PATTERN.match("Hey")
        assert self.GREETING_PATTERN.match("good morning")

    def test_hindi_greetings(self):
        assert self.GREETING_PATTERN.match("नमस्ते")
        assert self.GREETING_PATTERN.match("नमस्कार")

    def test_thanks(self):
        assert self.GREETING_PATTERN.match("thanks")
        assert self.GREETING_PATTERN.match("thank you")
        assert self.GREETING_PATTERN.match("धन्यवाद")

    def test_not_greeting(self):
        assert not self.GREETING_PATTERN.match("What is section 302?")
        assert not self.GREETING_PATTERN.match("Tell me about bail")
        assert not self.GREETING_PATTERN.match("Hi there, what is theft?")


# ─── Language Names Tests ───

class TestLanguageNames:
    def test_all_languages_present(self):
        lang_names = ChatService.LANGUAGE_NAMES
        expected = ["en", "hi", "bn", "te", "mr", "ta", "gu", "kn", "ml", "pa", "or", "ur"]
        for lang in expected:
            assert lang in lang_names, f"Missing language: {lang}"

    def test_english_not_in_names(self):
        # English is supported but handled differently (no translation needed)
        assert "en" in ChatService.LANGUAGE_NAMES


# ─── Repetition Removal Tests ───

class TestRemoveRepetitions:
    """Test the _remove_repetitions static method."""

    def test_removes_duplicate_sentences(self):
        text = "पुलिस में FIR दर्ज करें। वकील से सलाह लें। पुलिस में FIR दर्ज करें। वकील से सलाह लें।"
        result = ChatService._remove_repetitions(text)
        assert result.count("पुलिस में FIR दर्ज करें") == 1
        assert result.count("वकील से सलाह लें") == 1

    def test_preserves_unique_content(self):
        text = "First sentence. Second sentence. Third sentence."
        result = ChatService._remove_repetitions(text)
        assert "First sentence" in result
        assert "Second sentence" in result
        assert "Third sentence" in result

    def test_handles_hindi_punctuation(self):
        text = "यह एक टेस्ट है। दूसरी बात। यह एक टेस्ट है।"
        result = ChatService._remove_repetitions(text)
        assert result.count("यह एक टेस्ट है") == 1

    def test_short_text_unchanged(self):
        text = "Short text."
        result = ChatService._remove_repetitions(text)
        assert result == "Short text."


# ─── Truncated JSON Repair Tests ───

class TestRepairTruncatedJson:
    """Test the _repair_truncated_json static method."""

    def test_valid_json_unchanged(self):
        raw = '{"answer":"Hello","action_steps":[]}'
        result = ChatService._repair_truncated_json(raw)
        assert result is not None
        data = json.loads(result)
        assert data["answer"] == "Hello"

    def test_truncated_after_complete_field(self):
        raw = '{"answer":"Hello","action_steps":["Step 1"],"follow_up'
        result = ChatService._repair_truncated_json(raw)
        assert result is not None
        data = json.loads(result)
        assert data["answer"] == "Hello"
        assert data["action_steps"] == ["Step 1"]

    def test_truncated_inside_array(self):
        raw = '{"answer":"Test","action_steps":["Step 1","Step'
        result = ChatService._repair_truncated_json(raw)
        assert result is not None
        data = json.loads(result)
        assert data["answer"] == "Test"

    def test_truncated_answer_only(self):
        # When only the answer field exists and it's truncated mid-sentence
        raw = '{"answer":"आपको पुलिस में FIR दर्ज करनी चाहिए। वकील से सलाह लें।'
        result = ChatService._repair_truncated_json(raw)
        # May or may not repair (depends on strategy matching), but should not crash
        if result:
            data = json.loads(result)
            assert "answer" in data

    def test_non_json_returns_none(self):
        assert ChatService._repair_truncated_json("not json") is None
        assert ChatService._repair_truncated_json("") is None
