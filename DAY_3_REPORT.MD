# Day 3 Report — Test and Ship

**Prepared:** 6 December 2026

**Focus:** Evaluation, safety, Docker, CI/CD, and submission evidence

## Summary

The application passes the complete bundled evaluation and the available automated checks. The evaluation runner records each question's language and domain in [`tests/reports/eval-results.json`](tests/reports/eval-results.json); detailed breakdowns are in [`EVALUATION.md`](EVALUATION.md).

## Test results

| Check | Result |
| --- | --- |
| 54-question evaluation | **54/54 passed** |
| Safety-critical evaluation cases | **9/9 passed** |
| Vitest suite: evaluation, safety, RAG, voice, auth, CSV, API contract | **26/26 passed** |
| Chromium E2E: sign-in, Hindi market answer, privacy and dose safety | **3/3 passed** |
| Frontend production build | **Passed** |
| Frontend and standalone API TypeScript checks | **Passed** |
| Bundled data validation | **Passed: 17 CSV tables and 54 evaluation rows** |
| Local API checks | **Passed: health, auth, API proxy, escalation permissions/reply, and knowledge search** |
| Diff whitespace check | **Passed** |

Language and domain pass counts are recorded in [`EVALUATION.md`](EVALUATION.md). The focused safety/privacy suite covers chemical status and dose limits, privacy boundaries, officer district scope, prompt injection, escalation visibility, and provider-failure handling.

## Day 3 delivery

- **Evaluation:** All 54 rows were executed; no failing question IDs remain.
- **Safety and privacy:** The safety-critical cases and focused tests pass. Farmer, officer, and expert access restrictions are checked.
- **Reports:** [`DATA_QUALITY.md`](DATA_QUALITY.md), [`EVALUATION.md`](EVALUATION.md), and [`AI_LOG.md`](AI_LOG.md) are present. This report records the Day 3 run.
- **Docker:** Compose defines PostgreSQL/pgvector, API, and web services. Separate web and API Dockerfiles are present, and the fresh-clone startup command is `docker compose up --build`.
- **CI/CD:** GitHub Actions is configured to run type checks, all Vitest tests, Chromium E2E tests, data validation, the production build, a secret scan, Terraform validation, Docker image builds, and a Compose health smoke test.
- **Infrastructure and cost:** Terraform configuration and a usage-based per-question cost formula are documented. Provider cost is not presented as a fixed price because it depends on actual usage and current rates.

## Checks not completed in this environment

- The Docker CLI is unavailable, so Docker image builds and `docker compose up --build` were **not run locally**. The workflow is configured to run these checks in CI; hosted CI status must be confirmed before submission.
- The Terraform CLI is unavailable, so `terraform fmt`, `init`, `validate`, and `plan` were **not run locally**. The workflow includes formatting and validation; an authenticated cloud plan/apply was not attempted.
- Real provider-backed speech recognition/synthesis, embedding/pgvector retrieval, and photo analysis quality were not certified. Automated tests cover language mapping, retrieval fallback, validation, and provider failures; live service credentials and representative media are required for quality validation.
- Native-speaker review and a phone-sized/non-Chromium browser pass remain manual release checks.

## Submission readiness

The tested source and reports are ready for review. Before describing the deployment as fully verified, confirm the GitHub Actions run is green and run the Docker Compose smoke test on a machine with Docker. Do not treat demo-account selection or synthetic cooperative data as production identity or real-world advice.
