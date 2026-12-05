# AI log

This project was built with v0 in a single chat. The chat history holds the full record of prompts, tool calls, and fixes.

## What the AI generated

- The domain logic in `backend/` (intent detection, safety rules, domain agents, orchestrator) and the Next.js UI in `frontend/`.
- The eval runner in `tests/eval.test.ts` and the docs (`README.md`, `EVALUATION.md`, `DATA_QUALITY.md`).
- The Docker, compose, and CI files in `docker/`, `docker-compose.yml`, and `.github/workflows/`.
- The Gemini fallback integration in `backend/services/gemini.ts` and the `/api/ask` route, including server-only API-key handling and data-grounding guardrails.
- The 2025 drip-circular OCR text, Q014 cold-storage preference, crop control-sentence retrieval, rust-photo escalation, and Q047 historical-price handling.
- Added locale-specific Telugu and Tamil refusal text, voice recognition error handling, spoken source names, and browser photo quality checks for type, size, darkness and blur.
- Added optional server STT/TTS provider routes, a development metrics route, pgvector/PostgreSQL Compose initialization, and reindex/setup scripts.
- Strengthened Gemini fallback with prohibited numerical/record topics, retry/timeout behavior, four-sentence limits, unverified labels and question-free logging.

## Prompt and correction log

| Prompt/problem | Wrong or missing behavior | Manual correction | Final behavior |
| --- | --- | --- | --- |
| Ask about the 2025 drip circular | The scanned PDF could not be used safely in text form. | OCR text was visually extracted and preserved as historical evidence. | Historical values require superseded/OCR provenance; current answers prefer 2026. |
| Niphad onion cold-storage question | Ranking could choose Pimpalgaon or an arbitrary full store. | Added Lasalgaon as the explicit Niphad onion alternative, then district/free-space ranking. | C02 plus C01 Lasalgaon is returned with ranking rules. |
| Cotton pink bollworm/Tamil paddy question | The general knowledge excerpt stopped before the required control instruction. | Added target-specific knowledge retrieval and matching evidence snippets. | Pheromone monitoring and drainage guidance include source evidence. |
| Photo with rust symptoms | Photo mode always used a generic retake. | Added a quality gate and conservative expert escalation. | Unverified photos are not diagnosed; quality failure asks for a retake. |
| Onion sell/store decision | Data from a mismatched mandi could create an unsupported comparison. | Added source-backed 7-day Lasalgaon and 30-day Nashik reference facts. | Records are labeled separately and no future trend promise is made. |

## Needs human review

- Sign-in is a demo picker with no password or identity provider. Replace it before any real use.
- The Hindi, Marathi, Telugu, and Tamil text has not been reviewed by a native speaker.
- All 54 evaluation cases now pass. `EVALUATION.md` records the engineering fixes and no expected-answer field was modified.
- The data is synthetic. Prices, MSP values, and subsidy rates are not official figures.
