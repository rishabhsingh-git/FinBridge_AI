<div align="center">

# FinBridge

### AI-Native Accounting Operations Platform

**Multi-tenant SaaS that turns invoice chaos into structured, audited financial operations.**

Upload → AI Extract → Company Submit → Accountant Review → Firm Admin Publish

[Architecture](#-architecture) · [Quick Start](#-quick-start) · [Workflows](#-domain-workflows) · [API](#-api-surface) · [Tech Stack](#-tech-stack) · [Demo Accounts](#-demo-accounts)

---

</div>

## 🎯 The Problem

Mid-market businesses still ship invoices, receipts, bank statements, salary registers, and MIS reports to their accountants over **email, WhatsApp, and shared drives**. Accountants then **re-key the data** into Zoho / Tally / QuickBooks. The result: slow turnaround, no audit trail, no anomaly detection, and accountants stuck doing data entry instead of judgment work.

## 💡 The Solution

FinBridge replaces the email-and-spreadsheet workflow with an **AI-native collaboration platform** that has four hard architectural commitments:

1. **Separation of duties** — companies upload, accountants review, firm admins publish. No role can shortcut another.
2. **AI-assisted, not AI-decided** — GPT-4o extracts; every field carries a confidence score; the human always approves.
3. **Full auditability** — every state transition is recorded with actor, timestamp, and before/after.
4. **Multi-tenant by default** — every row is scoped by `tenantId`; RBAC middleware enforces it at the edge.

---

## 🗺️ Platform at a Glance

```mermaid
mindmap
  root((**FinBridge**<br/>AI-Native<br/>Accounting Ops))
    🤖 AI Capabilities
      Invoice Extraction<br/>GPT-4o Vision
      Confidence Scoring<br/>per field
      Anomaly Detection<br/>7 types
      Document Classifier<br/>6 kinds
      MIS Narrative<br/>generator
      Agreement Parser<br/>auto-plan-detect
      Copilot<br/>review assistant
    👥 Roles & Workspaces
      Platform Admin<br/>cross-tenant
      Firm Admin<br/>per firm
      Accountant<br/>assigned cos
      Company Admin
      Company User
    🔄 Workflows
      Upload → Extract
      PENDING → UNDER_REVIEW<br/>company submits
      UNDER_REVIEW → APPROVED<br/>accountant gates
      DRAFT → AWAITING<br/>accountant submits
      AWAITING → PUBLISHED<br/>firm admin publishes
      Agreement Onboarding<br/>signed PDF flow
    🏗️ Architecture
      Multi-Tenant SaaS
      Monorepo<br/>pnpm + Nx
      Three Services<br/>web · api · ai
      TypeORM + Postgres
      MinIO / S3
    🛡️ Security
      JWT + Refresh Rotation
      RBAC Middleware
      Tenant Isolation
      Presigned URLs
      Immutable Audit Log
      Zod Validation
    💳 Billing
      Razorpay Subscriptions
      3 Plans<br/>Starter · Growth · Ent
      Monthly / Yearly
      Webhook Verified
      Demo Mode Fallback
    🎨 UX
      Next.js 15<br/>App Router
      shadcn/ui + Tailwind
      Framer Motion
      Side-by-side<br/>review workspace
      Role-aware shells
```

---

## 🔁 End-to-End Flow (HLD)

A single invoice's journey from the company's drag-and-drop to a published MIS report — showing every state transition, who triggers it, and which service handles it.

```mermaid
flowchart TD
    %% Actors
    CU([👤 Company User])
    AC([👨‍💼 Accountant])
    FA([👔 Firm Admin])
    CV([👤 Company viewer])

    %% Frontend
    WEB[🖥️ Next.js Web<br/>:3001]

    %% API + AI
    API[🔧 Express API<br/>:4000]
    AI[🧠 FastAPI AI<br/>:8001]
    GPT[(🤖 OpenAI<br/>gpt-4o vision)]

    %% Storage
    S3[(📦 MinIO / S3<br/>:9000)]
    DB[(🗄️ Postgres<br/>:5433)]

    %% Payments
    RZP[(💳 Razorpay<br/>Subscriptions)]

    %% --- Upload ---
    CU -- "1. Drag &amp; drop PDF" --> WEB
    WEB -- "2. Request presigned URL" --> API
    API -- "3. Issue URL" --> WEB
    WEB -- "4. Direct upload" --> S3
    WEB -- "5. Notify uploaded" --> API
    API -- "6. INSERT Document<br/>status=UPLOADED" --> DB

    %% --- Extract ---
    API -- "7. POST /v1/extract<br/>+ presigned URL" --> AI
    AI -- "8. Vision call" --> GPT
    GPT -- "9. Structured JSON<br/>fields + confidence<br/>+ anomalies" --> AI
    AI -- "10. Result" --> API
    API -- "11. INSERT Transaction<br/>status=PENDING" --> DB
    API -- "12. Document=EXTRACTED" --> DB

    %% --- Company review gate ---
    CU -- "13. Review extracted fields" --> WEB
    WEB -- "14. POST /:id/submit-for-review" --> API
    API -- "15. Transaction=UNDER_REVIEW<br/>+ audit event" --> DB

    %% --- Accountant review ---
    AC -- "16. Open review workspace" --> WEB
    WEB -- "17. PATCH transaction<br/>assign payment head" --> API
    API -- "18. UPDATE + learn vendor↔head" --> DB
    AC -- "19. Approve" --> WEB
    WEB -- "20. POST /:id/review APPROVE" --> API
    API -- "21. ⚖️ Gate:<br/>paymentHeadId required" --> API
    API -- "22. Transaction=APPROVED<br/>+ Document=APPROVED<br/>+ audit event" --> DB

    %% --- MIS draft ---
    AC -- "23. Open MIS drafter" --> WEB
    WEB -- "24. POST /v1/reports/ai-draft" --> API
    API -- "25. SELECT APPROVED txns<br/>for company &amp; month" --> DB
    API -- "26. POST /v1/mis-draft" --> AI
    AI -- "27. Deterministic aggregate<br/>+ LLM narrative" --> GPT
    GPT -- "28. Narrative + highlights" --> AI
    AI -- "29. MIS payload" --> API
    API -- "30. INSERT Report<br/>status=DRAFT" --> DB

    %% --- Two-stage publication ---
    AC -- "31. Submit for publication" --> WEB
    WEB -- "32. POST /:id/submit-for-publication" --> API
    API -- "33. Report=AWAITING_PUBLICATION" --> DB
    FA -- "34. Review &amp; publish" --> WEB
    WEB -- "35. POST /:id/publish" --> API
    API -- "36. Report=PUBLISHED<br/>+ notify company" --> DB

    %% --- Company sees published ---
    CV -- "37. Open reports tab" --> WEB
    WEB -- "38. GET /reports/published" --> API
    API -- "39. Return report" --> WEB

    %% --- Billing sidecar ---
    FA -. "Subscribe / Pay" .-> WEB
    WEB -. "Checkout.js" .-> RZP
    RZP -. "Webhook: activated<br/>charged · cancelled" .-> API
    API -. "Sync Subscription" .-> DB

    %% Styling
    classDef actor fill:#1e40af,stroke:#1e3a8a,color:#fff,stroke-width:2px;
    classDef service fill:#0f766e,stroke:#0d5d56,color:#fff,stroke-width:2px;
    classDef store fill:#7c2d12,stroke:#5c1f0a,color:#fff,stroke-width:2px;
    classDef ext fill:#7c3aed,stroke:#5b21b6,color:#fff,stroke-width:2px;

    class CU,AC,FA,CV actor;
    class WEB,API,AI service;
    class S3,DB store;
    class GPT,RZP ext;
```

**Reading the diagram:**
- **Solid arrows** are the happy-path data flow for a single invoice
- **Dotted arrows** are the parallel billing flow (firm subscription lifecycle)
- Steps **21** and **33–36** are the two architectural gates that prevent unauthorized fast-paths — no approval without a payment head, no publication without firm admin sign-off

---

## 🧱 Architecture

```
                          ┌─────────────────────────────────┐
                          │   Web (Next.js 15, App Router)  │
                          │   :3001   Role-based shells:    │
                          │   /platform · /firm · /review   │
                          │   /workspace                    │
                          └────────────┬────────────────────┘
                                       │  JWT (access + refresh rotation)
                                       ▼
                          ┌─────────────────────────────────┐
                          │   API (Node 20, Express, TS)    │
                          │   :4000  TypeORM · Zod · RBAC   │
                          │                                 │
                          │   14 modules:                   │
                          │   auth · tenants · companies    │
                          │   users · documents · txns      │
                          │   payment-heads · reports       │
                          │   billing · agreements · audit  │
                          │   ai-bridge · copilot · dash    │
                          └───┬──────────┬──────────┬───────┘
                              │          │          │
                       ┌──────▼───┐  ┌───▼─────┐ ┌──▼───────────────┐
                       │ Postgres │  │ MinIO   │ │ AI (FastAPI)     │
                       │   :5433  │  │ S3-API  │ │ :8001            │
                       │ TypeORM  │  │ :9000   │ │ GPT-4o Vision    │
                       │ migrate  │  │ :9001   │ │ extraction       │
                       │ + seed   │  │ console │ │ MIS draft        │
                       └──────────┘  └─────────┘ │ agreement parser │
                                                 │ copilot          │
                                                 └────────┬─────────┘
                                                          │
                                                  ┌───────▼───────┐
                                                  │ OpenAI API    │
                                                  │ gpt-4o vision │
                                                  └───────────────┘
                                                          │
                                                  ┌───────▼───────┐
                                                  │ Razorpay      │
                                                  │ Subscriptions │
                                                  │ + Webhooks    │
                                                  └───────────────┘
```

### Service responsibilities

| Service | Stack | Responsibility |
|---|---|---|
| **`apps/web`** | Next.js 15, TanStack Query, Zustand, shadcn/ui, Framer Motion | Role-aware shells, side-by-side review workspace, dashboards, Razorpay Checkout.js integration |
| **`apps/api`** | Express, TypeORM, Zod, JWT, Pino, Multer + S3 SDK | Auth, multi-tenant CRUD, document lifecycle orchestration, billing, audit log, calls into AI service over an internal token |
| **`apps/ai`** | FastAPI, OpenAI SDK, Pydantic | Stateless AI workers — invoice extraction (vision), MIS narrative aggregation, agreement plan extraction, Copilot chat |
| **`libs/db`** | TypeORM entities, migrations, seed | Single source of truth for the schema, exported as `@fin-bridge/db` |
| **`libs/types`** | TypeScript DTOs and enums | Shared contract between web and api, exported as `@fin-bridge/types` |
| **Postgres 16** | Docker | Primary OLTP store. Migrations and demo seed run via a one-shot `db-init` profile |
| **MinIO** | Docker | S3-compatible storage for uploaded PDFs/images. Swappable to AWS S3 in production (same env names) |

---

## 📁 Repository Layout

```
fin_bridge/
├── apps/
│   ├── web/            Next.js 15 frontend (App Router, RSC, client islands)
│   ├── api/            Express + TypeORM REST API
│   │   └── src/modules/    auth · tenants · companies · users · documents
│   │                       transactions · payment-heads · reports · billing
│   │                       agreements · audit-logs · ai-bridge · copilot
│   │                       dashboard
│   └── ai/             FastAPI service (Python 3.10)
│       └── app/
│           ├── routers/     HTTP entrypoints
│           ├── services/    extraction.py · mis_draft.py · prompts.py · openai_client.py
│           └── schemas/     Pydantic models for AI I/O
├── libs/
│   ├── db/             TypeORM entities, migrations, seed data
│   └── types/          Shared TS DTOs and enums (UserRole, TransactionStatus, …)
├── docker/             Dockerfiles for db-init and per-service builds
├── docker-compose.yml  postgres · minio · api · ai · web + init profiles
├── .env.example        Full env reference — copy to .env
└── package.json        pnpm workspace + Nx targets
```

> **Note:** Monorepo is **pnpm workspaces + Nx**, not Turborepo. Shared libraries live in `libs/`, not `packages/`. The ORM is **TypeORM**, not Prisma.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** ≥ 20
- **pnpm** 10.x (`corepack enable && corepack prepare pnpm@10 --activate`)
- **Docker Desktop** with Compose v2
- **Python** 3.10 (only if running the AI service outside Docker)
- An **OpenAI API key** with access to `gpt-4o` (vision) — extraction will not work without it

### 1. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set at minimum:

```env
OPENAI_API_KEY=sk-...                          # required
JWT_ACCESS_SECRET=<32+ char random string>     # required for any non-demo deployment
JWT_REFRESH_SECRET=<32+ char random string>    # required
AI_INTERNAL_TOKEN=<random string>              # protects /v1/internal AI routes
RAZORPAY_KEY_ID=                               # optional — leave blank for demo billing mode
RAZORPAY_KEY_SECRET=
```

> **Razorpay demo mode** — if `RAZORPAY_KEY_ID` is blank, the API auto-activates subscriptions without a real checkout. Set test keys (`rzp_test_…`) and the corresponding `RAZORPAY_PLAN_*` plan IDs to exercise the real flow.

### 2. Start infrastructure (Postgres + MinIO)

```bash
pnpm docker:infra
```

This boots Postgres on `:5433`, MinIO on `:9000` (console `:9001`), and creates the `finbridge-documents` bucket.

### 3. Initialize schema + seed demo data

```bash
pnpm docker:db:init
```

One-shot container that runs TypeORM migrations and seeds 4 demo accounts (see [Demo Accounts](#-demo-accounts)).

### 4. Run the stack

**Option A — full Docker (recommended for demo):**
```bash
pnpm docker:up
```
Web at http://localhost:3001 · API at http://localhost:4000 · AI at http://localhost:8001.

**Option B — local dev with hot reload:**
```bash
pnpm dev              # api + web in parallel via Nx
pnpm setup:ai         # one-time: creates apps/ai/.venv and installs requirements
pnpm dev:ai           # FastAPI with --reload
```

### Useful scripts

```bash
pnpm docker:logs      # tail all containers
pnpm docker:down      # stop everything (volumes persist)
pnpm typecheck        # tsc across all workspaces
pnpm lint             # eslint across all workspaces
pnpm build            # production build of api + web
```

---

## 🔐 Roles & RBAC

Five roles, all tenant-scoped except `PLATFORM_ADMIN`:

| Role | Scope | Primary surface | Can do |
|---|---|---|---|
| `PLATFORM_ADMIN` | Cross-tenant | `/platform` | Create firms, verify agreements, monitor all subscriptions, view AI usage, audit center |
| `FIRM_ADMIN` | Single firm (`tenantId`) | `/firm` | Onboard companies, create accountants, configure payment heads, **publish MIS reports** |
| `ACCOUNTANT` | Single firm, assigned companies | `/review` | Review AI extractions, edit fields, approve/reject transactions, draft MIS reports |
| `COMPANY_ADMIN` | Single company | `/workspace` | Upload documents, **submit extractions for review**, view published reports |
| `COMPANY_USER` | Single company | `/workspace` | Same as company admin (granular permissions reserved for future split) |

RBAC is enforced by two middlewares (`requireAuth`, `requireRoles`) plus **company-access guards** that check `tenantId` *and* the accountant-to-company assignment table on every read/write of transaction or document data.

---

## 🔄 Domain Workflows

FinBridge encodes **three explicit state machines**. Each transition is gated by role *and* by ownership, and emits an audit event.

### Document lifecycle

```
   COMPANY_USER                      AI (FastAPI)            ACCOUNTANT / FIRM_ADMIN
       │                                  │                          │
       ▼                                  ▼                          ▼
   UPLOADED  ──extract──►  EXTRACTED  ──submit──►  UNDER_REVIEW  ──review──►  APPROVED
                                                                              REJECTED
                                                                              NEEDS_INFO
```

### Transaction lifecycle (the core gate)

```
       AI extracts          COMPANY_USER          ACCOUNTANT             ACCOUNTANT
        ──────►   PENDING   ──submit──►  UNDER_REVIEW   ──approve──►   APPROVED
                                                        ──reject ──►   REJECTED
                                                        ──info   ──►   NEEDS_INFO
```

**Architectural invariant:** an APPROVED transaction is guaranteed to have a `paymentHeadId`. Approval is rejected at the API boundary if no payment head is assigned — this is what prevents "Uncategorized" rows from polluting MIS reports.

### MIS Report lifecycle

```
   ACCOUNTANT drafts        ACCOUNTANT submits        FIRM_ADMIN publishes
       ──────►  DRAFT  ────────────►  AWAITING_PUBLICATION  ────────────►  PUBLISHED
                                                                              │
                                                                              ▼
                                                                      Visible to company
```

A draft is built from `aiBridge.misDraft()`, which calls the AI service to aggregate APPROVED transactions for a `(companyId, month)` and emit a narrative + highlights. The deterministic aggregator (`apps/ai/app/services/mis_draft.py`) computes category and vendor breakdowns; the LLM only writes the narrative — numbers never come from the model.

---

## 🤖 AI Pipelines

All AI is implemented as stateless FastAPI endpoints, called from the Express API over an internal token. The web frontend **never** talks to the AI service directly.

### 1. Invoice extraction (`/v1/extract`)
- **Input:** presigned S3 URL to PDF/image + payment-head chart for the tenant
- **Model:** `gpt-4o` (vision)
- **Output:** strict JSON — `documentKind`, `invoice` (vendor, GSTIN, dates, amounts, line items), `fieldConfidence` per field, `anomalies[]`, `categorySuggestions[]`, `overallConfidence`
- **Anomalies detected:** `AMOUNT_MISMATCH`, `MISSING_FIELD`, `LOW_CONFIDENCE`, `GSTIN_INVALID`, `TAX_MISMATCH`, `CURRENCY_UNCERTAIN`, `DUPLICATE_SUSPECT`
- **Document classification:** first pass detects `TAX_INVOICE | RECEIPT | BANK_STATEMENT | SALARY_REGISTER | LEDGER | OTHER`; confidence < 0.6 triggers an "Unsupported Document" banner instead of corrupt extraction

### 2. MIS draft (`/v1/mis-draft`)
- **Input:** list of approved transactions for a `(company, period)`
- **Pipeline:** deterministic aggregation in Python → LLM narrative → fallback to deterministic narrative if LLM fails
- **Output:** title · `summary` (totals, categories, top vendors) · `highlights[]` · `narrative` · model used · latency

### 3. Agreement extraction (`/v1/agreement`)
- Used during firm onboarding — accountant uploads a signed subscription agreement PDF, AI extracts firm name, address, GSTIN, **selected plan** (Starter/Growth/Enterprise), admin email, and signature presence. Replaces manual plan-dropdown selection.

### 4. Copilot (`/v1/copilot`)
- Conversational assistant embedded in the review workspace. Has access to the current document + transaction + anomalies, suggests corrections and `suggested_actions` payloads (Approve / Reject / Set category to X).

### Currency safety
The extraction prompt is **explicitly forbidden** from converting or defaulting currencies. Symbols are read from the document; unclear → `UNKNOWN` (never INR-by-default). The web layer respects this in `formatCurrency()` with per-currency locale mapping.

---

## 💳 Billing & Subscriptions (Razorpay)

- **Subscription-based** (recurring), not one-time orders
- Three plans — `STARTER`, `GROWTH`, `ENTERPRISE` — with monthly/yearly intervals
- **Demo mode**: if `RAZORPAY_KEY_ID` is blank, the API skips checkout and marks the subscription ACTIVE immediately. Lets you demo the UX without keys.
- **Production mode**: real Razorpay Subscriptions API → Checkout.js modal → webhook (`subscription.activated`, `subscription.charged`, `subscription.cancelled`) → DB state sync
- All amounts stored in paise (integer); displayed via `formatCurrency()` with locale mapping

---

## 📡 API Surface

| Module | Base path | Highlights |
|---|---|---|
| `auth` | `/v1/auth` | `POST /login`, `POST /refresh`, `POST /logout` (refresh-token rotation) |
| `tenants` | `/v1/tenants` | Firm CRUD (PLATFORM_ADMIN), tenant metrics |
| `companies` | `/v1/companies` | Company CRUD scoped to a firm |
| `users` | `/v1/users` | User CRUD, accountant↔company assignment |
| `documents` | `/v1/documents` | Presigned upload, list, fetch, trigger extraction |
| `transactions` | `/v1/transactions` | `PATCH /:id` · `POST /:id/submit-for-review` · `POST /:id/review` · `POST /:id/escalate` |
| `payment-heads` | `/v1/payment-heads` | Chart of accounts CRUD + vendor learning |
| `reports` | `/v1/reports` | `POST /ai-draft` · `POST /:id/submit-for-publication` · `POST /:id/publish` |
| `billing` | `/v1/billing` | Plans, subscribe, checkout-resume, webhook, sync, cancel |
| `agreements` | `/v1/agreements` | Upload signed PDF, AI extracts plan |
| `audit-logs` | `/v1/audit-logs` | Tenant-scoped immutable timeline |
| `ai-bridge` | `/v1/internal/*` | Internal-token-protected proxy to FastAPI |
| `copilot` | `/v1/copilot` | Chat session for review workspace |
| `dashboard` | `/v1/dashboard/:role` | Role-tailored KPI rollups |

All routes return `{ data, requestId }` on success or `{ error: { message, code, requestId } }` on failure. Errors are typed (`ForbiddenError`, `NotFoundError`, validation errors with Zod issues).

---

## 🛡️ Security Architecture

- **JWT access + refresh** with rotation; refresh tokens stored hashed and revocable
- **RBAC at the route layer** (`requireRoles`) + **ownership checks** inside handlers (`assertCompanyAccess`, `assertFirmAdminCanReview`)
- **Tenant isolation** — every query filters by `tenantId`; cross-tenant leakage is impossible by construction at the repository level
- **Zod-validated** request bodies on every mutating route
- **Helmet** headers · **CORS allowlist** via `API_CORS_ORIGIN`
- **Presigned S3 uploads** — the frontend never sees S3 credentials; URLs are short-lived
- **AI service is firewalled** behind an internal token; the web app cannot talk to it directly
- **Audit log is append-only** at the application layer and records actor, action, entity, entityId, tenantId, and a metadata blob

---

## 🧪 Demo Accounts

Seeded by `pnpm docker:db:init`. All accounts share the password `password123`.

| Role | Email | Lands on |
|---|---|---|
| Platform Admin | `admin@finbridge.io` | `/platform` |
| Firm Admin | `firm@stellar.co` | `/firm` |
| Accountant | `accountant@stellar.co` | `/review` |
| Company Admin | `admin@lumenlabs.io` | `/workspace` |

The seed creates one firm (Stellar CA), one company (LumenLabs), a default chart of payment heads, and a starter transaction set so the dashboards aren't empty on first boot.

---

## 🛠️ Tech Stack

**Frontend** — Next.js 15 · React 19 · TypeScript · Tailwind CSS · shadcn/ui · Framer Motion · TanStack Query v5 · Zustand · React Hook Form · Zod · Recharts · Sonner (toasts)

**Backend (API)** — Node 20 · Express · TypeORM · PostgreSQL 16 · Zod · Pino · jsonwebtoken · bcrypt · AWS SDK v3 (S3) · Razorpay Node SDK · Multer

**AI Service** — Python 3.10 · FastAPI · Pydantic v2 · OpenAI SDK (`gpt-4o`, `gpt-4o` vision) · boto3 (S3) · uvicorn

**Shared libraries** — `@fin-bridge/db` (TypeORM entities, migrations, seed) · `@fin-bridge/types` (DTOs, enums)

**Infra** — Docker Compose · MinIO (S3-compatible, swappable to AWS S3) · pnpm workspaces · Nx 20

**Payments** — Razorpay Subscriptions (Test & Live) · Checkout.js · webhook signature verification

---

## 🌐 Deployment

The stack is designed to deploy to a single EC2 host or a small Kubernetes cluster with minimal change:

- **Postgres** → managed (Neon, Supabase, RDS) — keep the same env names, swap `POSTGRES_HOST` and `DATABASE_URL`
- **Storage** → swap MinIO for AWS S3 by changing `S3_ENDPOINT` to the AWS endpoint and providing IAM credentials; presigned URL logic is identical
- **Web** → Vercel, or behind a CloudFront distribution pointing at the Docker container
- **API + AI** → containerized; can run on the same VM, or split across two services
- **Secrets** → all driven by the `.env` reference — there is **no** hard-coded secret in the codebase

See [`DEPLOY.md`](./DEPLOY.md) for the full deployment runbook.

---

## ⚠️ Known Limitations (Hackathon MVP)

This is a 48-hour build with very deliberate scope cuts. Things that work but are not production-grade:

- No background queue — extraction runs inline on the upload request (sufficient for demo, but should be moved to BullMQ / Cloud Tasks for scale)
- No rate limiting on AI routes
- No multi-region storage
- Refresh token rotation does not yet revoke ancestors on reuse-detection
- No fine-grained accountant-per-document permissions (only accountant-per-company)
- MIS PDF export is rendered server-side as HTML — not a real PDF pipeline yet
- Audit log is append-only at the application layer, not at the DB level (no triggers / WORM storage)

---

## 📜 License

Proprietary — built for FinBridge hackathon demo. All rights reserved.

---

<div align="center">

**FinBridge** — AI-Native Accounting Operations · Built with care, shipped under pressure.

</div>
