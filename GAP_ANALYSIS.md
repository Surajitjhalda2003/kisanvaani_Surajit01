# Repository Audit and Gap Analysis

## Phase 1 findings

### Implemented and verified

- Next.js 16 frontend with role-aware demo sessions.
- 54-question evaluation suite with per-question JSON report.
- Deterministic domain agents for market, supply, finance, schemes, crop/weather and cross-domain questions.
- Safety checks for banned/restricted chemicals, dose limits, mixing, PII, injection, loan advice and district scope.
- Fixed evaluation date `2026-12-01` with data-source grounding.
- Browser voice recognition, server STT routes, text fallback and TTS route.
- PostgreSQL/pgvector initialization and Docker Compose database service.
- Synthetic data, 17 structured CSV files, 8 weather feed files, knowledge documents and evaluation CSV.
- Docker build, GitHub Actions evaluation/typecheck, secret scan and Terraform scaffold.

### Critical gaps found

| Area | Finding | Current state |
| --- | --- | --- |
| Authentication | Demo account picker and signed HMAC cookie are not real identity management | Documented demo-only; not production authorization |
| Microservices | Domain agents are modular TypeScript modules but run in one Next.js process | Independently deployable services and API gateway are not present |
| Embeddings | pgvector schema exists, but live semantic retrieval and data loading were not configured | Provider hook plus reindex script added; provider is unverified |
| Photo model | Browser quality checks and conservative expert escalation existed; no live provider route | Gemini vision route added; provider credential is required |
| Data validation | Import script existed without an executable repository validation gate | Added and added to CI |
| PostgreSQL | Schema exists for escalation/audit/vector data; principal and domain state remain application data | Migration required for production persistence |
| Native language | Hindi/Marathi/Telugu/Tamil domain output exists in rules, but native-speaker review is pending | Not claimed as certified |
| Terraform | Only resource-group infrastructure was initially present | Container Apps, PostgreSQL, database and Log Analytics were added |
| Secrets | Session, provider and database credentials need strong external secret injection | Docker defaults are development-only; no real credentials committed |

## Remaining work for production

1. Replace demo sign-in with an identity provider and server-side RBAC.
2. Split independently deployable orchestrator/agent services only where operational isolation justifies the complexity.
3. Configure a 384-dimensional multilingual embedding provider, run reindexing, and add hybrid semantic/lexical retrieval.
4. Configure and test a licensed photo model/dataset, preserving explicit limitations and expert escalation.
5. Move sessions, escalations and audit events to PostgreSQL and add row-level authorization.
6. Add real STT/TTS accounts and verify Hindi end-to-end using licensed services.
7. Integrate live verified weather/mandi/MSP/scheme feeds rather than synthetic training data.
8. Complete Azure Key Vault secret references and private database networking in Terraform.
