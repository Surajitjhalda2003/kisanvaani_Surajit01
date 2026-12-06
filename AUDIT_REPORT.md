# KisanVaani Repository Audit

## Audit checklist

| Area | Status | Evidence |
| --- | --- | --- |
| Next.js frontend | IMPLEMENTED | TypeScript app, responsive workspace, sign-in, assistant, dashboards and browser voice flow |
| Standalone Node API | IMPLEMENTED | Typed Node HTTP server, health route, JSON envelopes and role-aware endpoints |
| Domain agents | IMPLEMENTED | Market, supply, finance, schemes, crop, weather and cross-domain routing |
| Safety controls | IMPLEMENTED | Chemical, dose, mixing, PII, injection, loan-advice and district-scope checks |
| Role-based access | NEEDS UPDATE | Demo JWT and role-aware queries work; this is demo authentication, not a production identity provider |
| Password sign-in | IMPLEMENTED | Demo account selection now requires a shared server-configured password; production identity federation remains required |
| Mutating API protection | IMPLEMENTED | Origin checks and role/rate limits are enforced on session and assistant mutation paths |
| Multilingual UI/output | NEEDS UPDATE | English, Hindi, Marathi, Telugu and Tamil patterns exist; native-speaker review remains pending |
| Speech recognition | IMPLEMENTED | Browser recognition plus authenticated server STT provider/Gemini fallback |
| Speech synthesis | IMPLEMENTED | Browser synthesis with authenticated server-TTS fallback when browser synthesis is unavailable |
| Source-grounded RAG | NEEDS UPDATE | Lexical grounding is deterministic and pgvector hooks/reindexing exist; live embeddings are not configured or verified |
| Photo workflow | NEEDS UPDATE | Quality checks and conservative escalation are verified; no licensed diagnosis model or live-provider success is claimed |
| Synthetic database/data pack | IMPLEMENTED | 17 CSV files, feeds, weather and knowledge documents pass executable validation |
| Database schema | IMPLEMENTED | PostgreSQL/pgvector initialization and Docker Compose database are present |
| Escalation persistence | NEEDS UPDATE | Escalation and audit SQL tables exist; runtime escalation/audit state is currently in-memory |
| Conversation persistence | IMPLEMENTED | Conversation, audit and escalation writes use PostgreSQL when configured, with explicit database-unavailable logging |
| Docker | NEEDS UPDATE | Dockerfiles and Compose are present; local Docker CLI was unavailable, so an image/Compose smoke was not executed |
| CI/CD | IMPLEMENTED | Tests, secret scan, data validation, frontend build and Docker/Terraform jobs are configured; safety pipeline now propagates Vitest failures |
| Terraform | NEEDS UPDATE | Azure resources are configured, but Terraform CLI was unavailable locally and resources were not deployed |
| Native-speaker quality | MISSING | Human translation review is pending |
| Real external AI providers | MISSING | Provider hooks exist, but API accounts, credentials and live calls were not available |
| Production identity | MISSING | Demo account picker is explicitly not production authentication |
| Live agricultural feeds | MISSING | The repository deliberately uses fictional/fixed training data |
| Live provider adapters | NEEDS UPDATE | Authenticated generic mandi, weather and scheme adapters exist; live success requires real endpoints and credentials |

## Baseline verification

- Vitest: 8 files passed, 29 tests passed.
- 54-question evaluation: 54/54 passed.
- Data validation: 17 CSV files, foreign references and fixed-date assumptions passed.
- Backend typecheck: passed.
- Frontend typecheck and production build: passed.
- Playwright: 3/3 browser tests passed.
- Terraform CLI: unavailable in this environment.
- Docker CLI: unavailable in this environment.
