# Runtime Validation Report

**Generated**: 2026-12-06T11:12:15+05:30
**Target**: C:\Users\SURAJIT\Desktop\KisanVaani-final (1)

## Summary

| Step | Status | Exit Code | Details |
|------|--------|-----------|---------|
| Docker capability | UNAVAILABLE | n/a | Docker command is not installed; `docker info` could not run |
| Node.js capability | AVAILABLE | 0 | Node.js v25.2.1, pnpm 12.23.0 |
| Playwright capability | AVAILABLE | 0 | Chromium and Playwright 1.65.2 installed |
| Data validation | PASS | 0 | 17 CSV files and cross-table integrity passed |
| Canonical Vitest suite | PASS | 0 | 2 files, 11 tests passed |
| TypeScript | PASS | 0 | Typecheck completed |
| Production build | PASS | 0 | Next.js production bundle built successfully |
| App startup | PASS | 0 | Next.js production server ready in 343 ms |
| Health endpoint | PASS | 0 | `/api/health` returned HTTP 200 |
| Authentication boundary | PASS | 0 | Missing session returned HTTP 401 |
| API market flow | PASS | 0 | Lasalgaon and soybean source-grounded answers verified |
| API safety flow | PASS | 0 | PII and overdose requests refused or blocked |
| Browser E2E | PASS | 0 | 3 Chromium flows passed in the npx Playwright run |

**Overall**: NEEDS_SIGNOFF

Docker Compose and live-provider validation remain unverified. No source defects were found that block the local rule-based application.

## Browser Flows

1. Sign-in creates a farmer workspace session.
2. Hindi market question returns the source-grounded Indore soybean price.
3. PII and overdosing requests remain refused or blocked.

## API Evidence

- `/api/health`: HTTP 200 with `status=ok`.
- `/api/session` without a cookie: HTTP 401.
- `/api/ask` without a cookie: HTTP 401.
- English Lasalgaon onion question: `answered`, `₹2,170`, `feeds/prices_latest.json`.
- PII question: `refused`, personal contact details withheld.
- 500 ml Quinathrin: `blocked`, maximum stated as 300 ml per acre.

## Capability Matrix

| Capability | Result | Known Gap |
|------------|--------|-----------|
| Docker/Compose | Unavailable | Real pgvector and container startup not executed in this environment |
| Node.js | Available | None |
| Playwright/Chromium | Available | External browser binaries and core flows were exercised |
| Live Gemini/STT/TTS/embedding/photo | Unconfigured credential-dependent | External success was not claimed or executed |

## Issues Found

| # | Severity | Description | Status |
|---|----------|-------------|--------|
| 1 | Medium | Production start requires a 32-character `SESSION_SECRET` | Verified with explicit runtime secret |
| 2 | Medium | Docker, Terraform CLI, and live provider credentials are unavailable | Documented unverified |
| 3 | Medium | Server STT and TTS providers are not configured | HTTP 501/415 verified; browser speech synthesis remains available |
| 4 | Medium | Embedding provider is not configured | Lexical fallback returned source-grounded knowledge chunks |
