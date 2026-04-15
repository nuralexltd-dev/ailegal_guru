export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  parent_id?: string;
}

export interface CaseLaw {
  id: string;
  case_name: string;
  citation?: string;
  year?: number;
  court?: string;
  summary: string;
}

export interface LegalSection {
  id: string;
  law_code: string;
  section_number: string;
  title: string;
  description?: string;
  simplified_text?: string;
  punishment?: string;
  is_bailable?: boolean;
  is_cognizable?: boolean;
  bns_equivalent?: string;
  ipc_equivalent?: string;
  chapter?: string;
  categories?: Category[];
  case_laws?: CaseLaw[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface Specialization {
  id: string;
  name: string;
  slug: string;
}

export interface Lawyer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  city: string;
  state: string;
  bar_council_id?: string;
  experience_years: number;
  bio?: string;
  fee_range?: string;
  languages?: string[];
  rating?: number;
  image_url?: string;
  specializations: Specialization[];
}

export interface DocumentTemplate {
  id: string;
  title: string;
  description?: string;
  category: string;
  template_body?: string;
  placeholders: PlaceholderDef[];
}

export interface PlaceholderDef {
  key: string;
  label: string;
  type: string;
  required: boolean;
}

export interface HelplineInfo {
  name: string;
  number: string;
  description?: string;
}

export interface DeadlineInfo {
  action: string;
  time_limit: string;
  details?: string;
}

export interface DocumentSuggestion {
  template_id?: string;
  template_title: string;
  description?: string;
}

export interface BnsIpcMapping {
  bns_section: string;
  ipc_section: string;
  title?: string;
}

export interface UsefulLink {
  title: string;
  url: string;
  description?: string;
}

export interface DocumentAnalysis {
  document_type?: string;
  validity_status?: string;
  issues_found: string[];
  missing_clauses: string[];
  recommendations: string[];
  relevant_laws: string[];
  summary?: string;
}

export interface ReferencedSection {
  id?: string;
  law_code: string;
  section_number: string;
  title: string;
}

export interface FIRDraft {
  title?: string;
  draft_text?: string;
  applicable_sections: string[];
  filing_instructions: string[];
  authority?: string;
}

export interface DiagnosisFlow {
  category?: string;
  severity?: string;
  next_questions: string[];
  preliminary_assessment?: string;
  recommended_actions: string[];
}

export interface CostEstimate {
  court_fees?: string;
  lawyer_fees?: string;
  stamp_duty?: string;
  other_costs: Array<{item: string; estimate: string}>;
  total_estimate?: string;
  legal_aid_eligible?: boolean;
  notes?: string;
}

export interface LimitationPeriod {
  applicable_law?: string;
  time_limit?: string;
  start_date_description?: string;
  exceptions: string[];
  consequences?: string;
  urgent?: boolean;
}

export interface CaseStrength {
  strength_score?: number;
  strength_label?: string;
  favorable_factors: string[];
  unfavorable_factors: string[];
  evidence_needed: string[];
  success_likelihood?: string;
  recommendation?: string;
}

export interface CasePrecedent {
  case_name: string;
  citation?: string;
  relevance?: string;
}

export interface CounterArgument {
  argument: string;
  counter: string;
}

export interface EvidenceItem {
  item: string;
  priority?: string;
  status?: string;
}

export interface CrossExamQuestion {
  witness: string;
  questions: string[];
}

export interface CaseSubScores {
  legal_merit?: number;
  evidence_strength?: number;
  precedent_support?: number;
  procedural_compliance?: number;
}

export interface CaseAnalysis {
  case_summary?: string;
  case_type?: string;
  parties?: string;
  win_probability?: number;
  sub_scores?: CaseSubScores;
  strong_points: string[];
  weak_points: string[];
  improvement_suggestions: string[];
  strengthening_strategies: string[];
  relevant_sections: ReferencedSection[];
  risk_assessment?: string;
  recommended_next_steps: string[];
  draft_petition?: string;
  draft_arguments?: string;
  counter_arguments: CounterArgument[];
  similar_precedents: CasePrecedent[];
  evidence_checklist: EvidenceItem[];
  cross_examination: CrossExamQuestion[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  referenced_sections?: ReferencedSection[];
  action_steps?: string[];
  helplines?: HelplineInfo[];
  confidence_score?: number;
  bail_status?: string;
  is_cognizable?: boolean;
  punishment_summary?: string;
  deadlines?: DeadlineInfo[];
  bns_ipc_mapping?: BnsIpcMapping[];
  document_suggestion?: DocumentSuggestion;
  useful_links?: UsefulLink[];
  follow_up_questions?: string[];
  document_analysis?: DocumentAnalysis;
  fir_draft?: FIRDraft;
  diagnosis_flow?: DiagnosisFlow;
  cost_estimate?: CostEstimate;
  limitation_period?: LimitationPeriod;
  case_strength?: CaseStrength;
  case_analysis?: CaseAnalysis;
}

export interface ChatSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export type FeedbackReason = 'too_long' | 'incorrect' | 'not_relevant' | 'missing_info' | 'outdated' | 'helpful' | 'accurate' | 'clear';

export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  is_admin: boolean;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface SearchResult {
  id: string;
  type: 'section' | 'lawyer' | 'template';
  title: string;
}

export interface SearchResults {
  sections: SearchResult[];
  lawyers: SearchResult[];
  templates: SearchResult[];
}
