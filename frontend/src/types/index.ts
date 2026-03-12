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

export interface ReferencedSection {
  law_code: string;
  section_number: string;
  title: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  referenced_sections?: ReferencedSection[];
}

export interface ChatSession {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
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
