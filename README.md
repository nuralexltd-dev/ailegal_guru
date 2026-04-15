# AI Legal Guru

AI-powered Indian legal knowledge platform providing accessible legal information across 8 law codes in 11 Indian languages. Available on Web, Android, iOS, and React Native.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Layer                             │
├──────────┬──────────┬──────────┬──────────┬─────────────────────┤
│  Web     │ Android  │  iOS     │ React    │ Voice Bot           │
│  React   │ Compose  │ SwiftUI  │ Native   │ LiveKit             │
│  Vite    │ Kotlin   │ Swift    │ Expo     │                     │
└────┬─────┴────┬─────┴────┬─────┴────┬─────┴──────────┬──────────┘
     │          │          │          │                │
     └──────────┴──────────┴──────────┴────────────────┘
                           │
                    HTTPS / WSS
                           │
              ┌────────────▼────────────┐
              │    FastAPI Backend       │
              │    (async, Python)       │
              ├─────────────────────────┤
              │  Auth │ Chat │ Legal    │
              │  RAG  │ Docs │ Lawyers  │
              │  Voice│Search│ Translate│
              └───┬────────┬────────┬───┘
                  │        │        │
         ┌────────▼──┐ ┌───▼───┐ ┌──▼──────────┐
         │ PostgreSQL │ │OpenAI │ │  Firebase   │
         │ + pgvector │ │  API  │ │  Auth/FCM   │
         └────────────┘ └───┬───┘ └─────────────┘
                            │
                       ┌────▼────┐
                       │Anthropic│
                       │(Claude) │
                       └─────────┘
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | FastAPI, SQLAlchemy 2.0 (async), PostgreSQL, pgvector, Alembic |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Zustand |
| **Android** | Kotlin, Jetpack Compose, Material 3, Retrofit, Coroutines |
| **iOS** | SwiftUI, URLSession, Combine |
| **Mobile** | React Native (Expo 55), Expo Router |
| **Auth** | Firebase Auth (Google Sign-In), JWT (access + refresh tokens) |
| **AI/LLM** | OpenAI GPT-4o-mini (chat), text-embedding-3-small (RAG) |
| **Translation** | Anthropic Claude Haiku 4.5 (section translations) |
| **Voice** | LiveKit (real-time voice interaction) |
| **Crash Reporting** | Firebase Crashlytics (iOS + Android) |
| **Search** | pgvector HNSW (semantic) + TSVECTOR/GIN (full-text) |

---

## Project Structure

```
AILegalGuru/
├── backend/              # FastAPI REST API
│   ├── app/
│   │   ├── api/v1/       # Route handlers (auth, chat, legal, lawyers, documents, search, voice)
│   │   ├── core/         # Security (JWT, bcrypt), OpenAI/Claude clients
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic request/response models
│   │   ├── services/     # Business logic (auth, chat, RAG, translation, embedding)
│   │   ├── seeds/        # Seed data (1,239 legal sections, lawyers, templates)
│   │   ├── config.py     # Environment settings
│   │   ├── database.py   # Async DB session management
│   │   └── main.py       # App entrypoint
│   ├── alembic/          # Database migrations
│   ├── tests/            # Test suite
│   └── requirements.txt
├── frontend/             # React web app
│   ├── src/
│   │   ├── pages/        # Route pages (Home, Chat, Legal, Lawyers, Documents, Auth)
│   │   ├── components/   # Reusable UI (Header, Footer, Toast, ErrorBoundary)
│   │   ├── store/        # Zustand stores (auth, chat, language, theme)
│   │   ├── services/     # API client, Firebase
│   │   ├── hooks/        # Custom React hooks
│   │   └── types/        # TypeScript interfaces
│   └── public/locales/   # i18n translation files (11 languages)
├── android/              # Android app (Kotlin + Compose)
│   └── app/src/main/java/io/xappy/ailegalguru/
│       ├── ui/           # Compose screens (home, chat, auth, search, profile, voice)
│       ├── data/         # API service, models, local storage
│       └── util/         # Language manager, crash reporter
├── ios/                  # iOS app (SwiftUI)
│   └── AILegalGuru/AILegalGuru/
│       ├── Views/        # SwiftUI views (Home, Chat, Auth, Search, Profile)
│       ├── Services/     # API, ViewModels, LanguageManager, CrashReporter
│       ├── Models/       # Data models
│       └── Theme/        # Colors, design tokens
├── mobile/               # React Native app (Expo)
├── voicebot_local_LiveKit/ # Voice bot (LiveKit integration)
└── mcp_server/           # MCP server for legal knowledge
```

---

## Database Schema

```
users ──────────< chat_sessions ──────────< chat_messages
                                                │ feedback (up/down)

legal_sections >──────────< categories
      │                        │ parent_id (hierarchy)
      │
      ├──< case_laws
      ├──< section_translations (per-language cache)
      │
      │ embedding (Vector 1536, HNSW index)
      │ search_vector (TSVECTOR, GIN index)

lawyers >──────────< specializations

document_templates (JSONB placeholders)
```

**8 Law Codes**: BNS (2023), IPC (1860), Constitution, Motor Vehicle Act, CrPC, BNSS, Transfer of Property Act, RERA

**1,239 legal sections** with full-text search, semantic vector search, and pre-computed translations.

---

## API Endpoints

### Auth (`/api/v1/auth`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/register` | - | Register with email/password |
| POST | `/login` | - | Email/password login |
| POST | `/google` | - | Google Sign-In (Firebase ID token) |
| POST | `/refresh` | - | Refresh access token |
| GET | `/me` | Required | Get current user |

### Chat (`/api/v1/chat`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/sessions` | Optional | Create chat session |
| GET | `/sessions` | Optional | List user's sessions |
| GET | `/sessions/{id}` | Optional | Get session with messages |
| POST | `/sessions/{id}/messages` | Optional | Send message (returns structured AI response) |
| POST | `/sessions/{id}/messages/document` | Optional | Upload PDF/image for analysis |
| POST | `/messages/{id}/feedback` | Optional | Submit thumbs up/down |
| POST | `/rag-context` | Optional | Get RAG sections (for voicebot) |

### Legal (`/api/v1/legal`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/sections` | - | List sections (filter by law_code, category, search, language) |
| GET | `/sections/{id}` | - | Get section detail with translation |
| GET | `/categories` | - | List category tree |
| GET | `/bns-ipc-map` | - | BNS-IPC section mappings |

### Lawyers (`/api/v1/lawyers`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | - | List lawyers (filter by city, specialization, language) |
| GET | `/specializations` | - | List specializations |
| GET | `/cities` | - | List available cities |
| GET | `/{id}` | - | Get lawyer profile |

### Documents (`/api/v1/documents`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/templates` | - | List templates |
| GET | `/templates/{id}` | - | Get template detail |
| POST | `/templates/{id}/fill` | - | Fill template with values |

### Other
| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/api/v1/search?q=` | Unified search |
| POST | `/api/v1/voice/token` | LiveKit access token |

---

## Chat Response Structure

The AI chat returns structured JSON with these fields:

```json
{
  "answer": "Detailed legal explanation...",
  "referenced_sections": ["BNS Section 103", "IPC Section 302"],
  "action_steps": ["Step 1...", "Step 2..."],
  "helplines": [{"name": "Police", "number": "100"}],
  "bail_status": "Non-bailable",
  "is_cognizable": true,
  "punishment_summary": "Life imprisonment or death",
  "deadlines": ["FIR within 24 hours"],
  "document_type": "fir_template",
  "useful_links": [],
  "follow_up_questions": ["What are the defenses?"],
  "confidence_score": 0.85,
  "bns_ipc_mapping": {"BNS 103": "IPC 302"},
  "fir_draft": "...",
  "diagnosis_flow": {...},
  "cost_estimate": {...},
  "limitation_period": "...",
  "case_strength": {...}
}
```

---

## RAG Pipeline

```
User Query
    │
    ▼
Query Analysis (regex + NLP)
    │ Extract: section numbers, law codes, search terms
    │ Detect: Hinglish/non-English → translate to English
    ▼
Hybrid Retrieval
    ├── 1. Vector Search (pgvector cosine similarity, HNSW index)
    ├── 2. Full-Text Search (TSVECTOR/GIN)
    └── 3. Exact Match (section_number + law_code)
    │
    ▼
Context Formatting
    │ Merge results, add BNS↔IPC mappings
    │ Translate context if non-English language requested
    ▼
LLM Call (GPT-4o-mini)
    │ System prompt with legal instructions + RAG context
    │ Structured JSON response format
    ▼
Response Enrichment
    │ Parse JSON, compute confidence, match document templates
    │ Persist to DB
    ▼
Client Rendering
```

---

## Multi-Language Support

**11 Indian Languages**: Hindi, Bengali, Telugu, Marathi, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Urdu

| Component | Strategy |
|-----------|----------|
| **UI strings** | Static translations in LanguageManager (iOS/Android) and i18next JSON files (web) |
| **Legal sections** | Pre-computed translations stored in `section_translations` table (Claude Haiku) |
| **Chat responses** | LLM generates answer in user's language; structured fields remain in English |
| **RTL support** | Urdu renders right-to-left on all platforms |

---

## Authentication Flow

```
┌──────────┐   Google Sign-In   ┌──────────┐   Firebase ID Token   ┌─────────┐
│  Client  │ ─────────────────► │ Firebase │ ─────────────────────► │ Backend │
│          │                    │  Auth    │                        │         │
│          │                    └──────────┘                        │         │
│          │                                                       │         │
│          │ ◄─────────────────────────────────────────────────────│         │
│          │   JWT (access_token + refresh_token)                  │         │
└──────────┘                                                       └─────────┘

Backend verifies Firebase ID token via:
  POST https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={FIREBASE_API_KEY}

Creates user if first login, returns JWT tokens for subsequent API calls.
Access token: 30 min expiry | Refresh token: 7 days
```

---

## Development Setup

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env  # Edit with your keys

# Database setup
createdb ai_legal_guru
alembic upgrade head

# Seed data
python -m app.seeds.seed_runner

# Run server
uvicorn app.main:app --host 0.0.0.0 --port 8015 --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev  # Starts on http://localhost:5173
```

### Android

Open `/android` in Android Studio. Ensure `google-services.json` is in `app/`. Build and run.

### iOS

```bash
cd ios/AILegalGuru
open AILegalGuru.xcodeproj
```

Ensure `GoogleService-Info.plist` is in the project. Build and run.

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | PostgreSQL connection string (asyncpg) |
| `OPENAI_API_KEY` | Yes | OpenAI API key for chat + embeddings |
| `JWT_SECRET_KEY` | Yes | Secret for JWT token signing |
| `FIREBASE_API_KEY` | Yes | Firebase API key for Google auth verification |
| `ANTHROPIC_API_KEY` | No | Anthropic API key for translations |
| `LIVEKIT_API_KEY` | No | LiveKit key for voice features |
| `LIVEKIT_API_SECRET` | No | LiveKit secret for voice features |
| `OPENAI_BASE_URL` | No | Override for local LLM (e.g., Ollama) |
| `OPENAI_MODEL` | No | Default: `gpt-4o-mini` |
| `FRONTEND_URL` | No | CORS origin. Default: `http://localhost:5173` |

---

## Database Migrations

```bash
cd backend

# Create new migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Rollback one step
alembic downgrade -1
```

**Migration History:**
1. `ea5819881131` — Initial tables (users, sections, chat, lawyers, templates)
2. `b3f8a2c91d04` — pgvector embedding column (Vector 1536, HNSW index)
3. `c7a1e3f50b92` — Section translations table
4. `d4e9f12a8b01` — Chat message feedback column

---

## Deployment

| Service | URL |
|---------|-----|
| Backend API | `https://apiailegalguru.xappy.io` |
| Web Frontend | `https://ailegalguru.xappy.io` |

Backend runs behind Nginx reverse proxy:
- `apiailegalguru.xappy.io` → `localhost:8015`
- `ailegalguru.xappy.io` → `localhost:5060` (Vite dev) or static build

---

## License

Proprietary. All rights reserved.
# ai_legal_guru
# ailegal_guru
