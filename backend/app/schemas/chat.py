from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field


class ChatMessageCreate(BaseModel):
    message: str = Field(min_length=1, max_length=5000)
    language: str = "en"


class ChatMessageOut(BaseModel):
    id: UUID
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatSessionOut(BaseModel):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ChatSessionDetail(ChatSessionOut):
    messages: list[ChatMessageOut] = []


class HelplineInfo(BaseModel):
    name: str
    number: str
    description: str | None = None


class DeadlineInfo(BaseModel):
    action: str
    time_limit: str
    details: str | None = None


class DocumentSuggestion(BaseModel):
    template_id: str | None = None
    template_title: str
    description: str | None = None


class UsefulLink(BaseModel):
    title: str
    url: str
    description: str | None = None


class BnsIpcMapping(BaseModel):
    bns_section: str
    ipc_section: str
    title: str | None = None


class ReferencedSection(BaseModel):
    id: str | None = None
    law_code: str
    section_number: str
    title: str


class DocumentAnalysis(BaseModel):
    document_type: str | None = None
    validity_status: str | None = None  # "valid", "potentially_invalid", "invalid"
    issues_found: list[str] = []
    missing_clauses: list[str] = []
    recommendations: list[str] = []
    relevant_laws: list[str] = []
    summary: str | None = None


class FIRDraft(BaseModel):
    title: str | None = None
    draft_text: str | None = None
    applicable_sections: list[str] = []
    filing_instructions: list[str] = []
    authority: str | None = None


class DiagnosisFlow(BaseModel):
    category: str | None = None
    severity: str | None = None
    next_questions: list[str] = []
    preliminary_assessment: str | None = None
    recommended_actions: list[str] = []


class CostEstimate(BaseModel):
    court_fees: str | None = None
    lawyer_fees: str | None = None
    stamp_duty: str | None = None
    other_costs: list[dict] = []
    total_estimate: str | None = None
    legal_aid_eligible: bool | None = None
    notes: str | None = None


class LimitationPeriod(BaseModel):
    applicable_law: str | None = None
    time_limit: str | None = None
    start_date_description: str | None = None
    exceptions: list[str] = []
    consequences: str | None = None
    urgent: bool | None = None


class CaseStrength(BaseModel):
    strength_score: int | None = None
    strength_label: str | None = None
    favorable_factors: list[str] = []
    unfavorable_factors: list[str] = []
    evidence_needed: list[str] = []
    success_likelihood: str | None = None
    recommendation: str | None = None


class CasePrecedent(BaseModel):
    case_name: str
    citation: str | None = None
    relevance: str | None = None


class CounterArgument(BaseModel):
    argument: str
    counter: str


class EvidenceItem(BaseModel):
    item: str
    priority: str | None = None  # "Critical" / "Important" / "Supporting"
    status: str | None = None  # "Available" / "To Collect" / "Missing"


class CrossExamQuestion(BaseModel):
    witness: str
    questions: list[str] = []


class CaseSubScores(BaseModel):
    legal_merit: int | None = None  # 0-10
    evidence_strength: int | None = None  # 0-10
    precedent_support: int | None = None  # 0-10
    procedural_compliance: int | None = None  # 0-10


class CaseAnalysis(BaseModel):
    case_summary: str | None = None
    case_type: str | None = None  # "Criminal" / "Civil" / "Consumer" / etc.
    parties: str | None = None  # "Petitioner vs Respondent"
    strong_points: list[str] = []
    weak_points: list[str] = []
    improvement_suggestions: list[str] = []
    strengthening_strategies: list[str] = []
    relevant_sections: list[ReferencedSection] = []
    risk_assessment: str | None = None  # "Strong" / "Moderate" / "Weak"
    win_probability: int | None = None  # 0-100
    sub_scores: CaseSubScores | None = None
    recommended_next_steps: list[str] = []
    # Draft generator
    draft_petition: str | None = None
    draft_arguments: str | None = None
    # Counter arguments
    counter_arguments: list[CounterArgument] = []
    # Similar precedents
    similar_precedents: list[CasePrecedent] = []
    # Evidence checklist
    evidence_checklist: list[EvidenceItem] = []
    # Cross-examination questions
    cross_examination: list[CrossExamQuestion] = []


class ChatResponse(BaseModel):
    session_id: UUID
    message: ChatMessageOut
    referenced_sections: list[ReferencedSection] = []
    action_steps: list[str] | None = None
    helplines: list[HelplineInfo] | None = None
    confidence_score: float | None = None
    bail_status: str | None = None
    is_cognizable: bool | None = None
    punishment_summary: str | None = None
    deadlines: list[DeadlineInfo] | None = None
    bns_ipc_mapping: list[BnsIpcMapping] | None = None
    document_suggestion: DocumentSuggestion | None = None
    useful_links: list[UsefulLink] | None = None
    follow_up_questions: list[str] | None = None
    document_analysis: DocumentAnalysis | None = None
    fir_draft: FIRDraft | None = None
    diagnosis_flow: DiagnosisFlow | None = None
    cost_estimate: CostEstimate | None = None
    limitation_period: LimitationPeriod | None = None
    case_strength: CaseStrength | None = None
    case_analysis: CaseAnalysis | None = None


class MessageFeedback(BaseModel):
    feedback: str  # "up" or "down"


class RAGContextRequest(BaseModel):
    query: str
    language: str = "en"


class RAGContextResponse(BaseModel):
    context: str
    sections: list[ReferencedSection] = []
