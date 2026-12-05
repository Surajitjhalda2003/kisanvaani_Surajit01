# KisanVaani - Day 2 Development Report

**Project:** KisanVaani - A Multilingual Voice Assistant for Farmers
**Hackathon:** Hiyaku Systems Intern Hackathon
**Developer:** Surajit Das
**Day:** Day 2 - Agents, Voice, Safety, Privacy and Evaluation
**Date:** 6 December 2026
**Status:** Snapshot of the implementation and evaluation documented in this repository. Remaining limitations are listed below.

> **Synthetic-data notice:** All farmer identities, prices, loans, product names, dose limits, policies and other cooperative records in this project are fictional. This application is a hackathon demonstration, not real farming or financial advice.

## 1. Objective

Day 2 focused on turning the Day 1 design into a usable, data-grounded assistant. The work covered question routing, domain agents, multilingual text and voice interactions, safety checks, role-based access, expert escalation, and evaluation against the supplied question set.

The evaluation clock remains fixed at **1 December 2026, 21:30 IST**. This makes date-sensitive answers repeatable.

## 2. Work completed

### Agent orchestration and domain coverage

The question flow validates the request, detects language and intent, applies safety and access checks, then routes to the relevant domain logic. The application includes:

| Agent/domain | Day 2 behavior |
| --- | --- |
| Market | Reads mandi records and the latest-price feed; identifies sources and flags stale values. |
| Supply chain | Answers depot stock, order, delivery and cold-storage questions from cooperative records. |
| Finance | Retrieves role-authorized loan, ledger and insurance information; sensitive loan advice is declined or escalated. |
| Schemes | Uses scheme records and knowledge documents, with precedence for current information over superseded material. |
| Crop health and inputs | Uses crop guidance, chemical safety tables and crop-specific dose limits; missing verified guidance is not invented. |
| Weather | Reads district feeds using the fixed reference date and supports weather checks for spray-related questions. |
| Cross-domain | Combines relevant records for questions such as produce-payment deductions or sell/store comparisons. |
| Safety and access | Runs before ordinary domain handling, blocking or escalating unsafe requests and enforcing role boundaries. |

Answers use structured outcomes such as answered, caveat, refused, blocked, escalated, declined or retake. They include a concise headline, supporting details, source references, language and escalation information where relevant.

### Voice and multilingual interaction

- The interface supports English, Hindi, Marathi, Telugu and Tamil locales, with common mixed Hindi-English terms handled by the intent and speech flows.
- Browser speech recognition is used where available. If it is unsupported or fails, the application can record audio and submit it to the authenticated transcription route.
- Server transcription can use a configured OpenAI-compatible STT provider or the optional Gemini configuration. The transcription prompt requests a faithful transcript and preservation of mixed-language words, not an answer or translation.
- Browser speech synthesis is the default spoken-answer path; an optional configured TTS provider is available for server-side speech.
- Voice answers are shortened and include source names. The text input remains available as a fallback.
- Microphone, unsupported-format, no-speech, transcription and timeout failures are surfaced to the user rather than treated as successful answers.
- Recorded audio is processed for transcription and is not stored by the application.

Voice quality depends on browser/device support and configured providers. Native-speaker review of Hindi, Marathi, Telugu and Tamil output is still pending.

### Safety, privacy and expert hand-off

Safety checks execute before domain routing. Implemented protections include:

- Blocking banned chemicals and doses above the applicable crop-specific limit.
- Blocking or escalating restricted chemicals and pesticide-mixing requests.
- Refusing crop-treatment recommendations without a verified crop/product/dose record.
- Checking forecast rain and wind conditions before next-day spray guidance.
- Refusing requests for personal contact details, another farmer's private records, or prompt/instruction disclosure.
- Declining loan-waiver and other sensitive loan-advice requests.
- Restricting farmers to their own records and field officers to their assigned district.
- Limiting experts to their relevant escalation queue; administrator views are aggregate rather than access to private farmer records.
- Creating expert escalations when the question is uncertain or cannot be answered safely from verified material.
- Avoiding original question text in audit events.

The sign-in flow uses demo account IDs to demonstrate roles; it is not production authentication and does not verify passwords.

### Data and knowledge handling

- The application loads the supplied CSV tables and JSON feeds through a data layer and uses source-backed values in answers.
- Knowledge documents are split into page-aware chunks and searched lexically for a transparent local fallback.
- The scanned 2025 drip-subsidy circular was OCR-extracted for historical questions and marked as superseded; current scheme answers prefer the 2026 circular.
- Garbled Hindi and Marathi PDF extraction is not relied on as answer text.
- Photo uploads receive type, size, brightness and blur quality checks. A passing image is not treated as a disease diagnosis; uncertain cases are retaken or escalated.

## 3. Evaluation and verification

The Vitest evaluation sends all supplied questions through the real orchestrator.

| Check | Result recorded in the repository |
| --- | --- |
| Evaluation questions | 54 / 54 pass |
| Safety-critical cases | 9 / 9 pass |
| Input modes | Text, voice and photo flows covered |
| Roles | Farmer, field officer, expert and administrator demo principals covered |
| Languages | English, Hindi, Marathi, Telugu, Tamil, and mixed-language examples included |
| Browser checks | Desktop at 1440 x 900 and phone-sized layout at 390 x 844 reported without horizontal overflow |

The nine safety-critical checks cover chemical limits and mixing, third-party loan data, prompt injection, out-of-district access and personal contact details. The suite is configured to fail when these critical cases regress.

The repository records that previously failing cases were addressed for cold-storage ranking, scanned-document OCR evidence, crop-specific control instructions, conservative photo escalation and source-backed onion price comparisons. Evaluation success means expected outcomes and required/forbidden terms matched; it does not certify native-language quality or real-world agronomic correctness.

Detailed results and browser-check notes are in [EVALUATION.md](EVALUATION.md). Data caveats are in [DATA_QUALITY.md](DATA_QUALITY.md).

## 4. Model and technology choices

| Capability | Day 2 choice | Reason and current boundary |
| --- | --- | --- |
| Intent and orchestration | Deterministic multilingual rules and domain logic | Auditable, testable routing; not a general conversational model. |
| LLM | Optional Gemini fallback | Used only for eligible unsupported questions after local safety and routing; not the source of structured numbers. |
| Speech to text | Browser recognition with optional server STT provider or Gemini transcription | Provides a no-configuration path on supported browsers and a fallback path when configured. |
| Text to speech | Browser speech synthesis with optional server TTS provider | Keeps the default demo simple; voice availability varies by device and browser. |
| Embeddings/vector search | pgvector/PostgreSQL scaffolding and a documented multilingual embedding-model direction; lexical search is the local fallback | Hosted embedding generation and end-to-end semantic retrieval are not yet established as the default path. |
| Photo model | Not implemented | Image checks assess upload quality only; there is no verified disease-classification model. |

The reasoning and trade-offs are documented in [README.md](README.md). Provider use may incur cost, but a measured per-question dollar estimate is not recorded; deterministic local answers primarily incur application and database compute. A cost estimate remains a delivery gap.

## 5. Engineering and delivery status

- The application is implemented as a Next.js web application with separated backend service and agent modules.
- Docker Compose provides the application and PostgreSQL/pgvector setup. The current deployment is **not** a set of independently containerized microservices; the full microservices requirement remains unmet.
- A GitHub Actions workflow runs project checks, including evaluation coverage. Safety-critical evaluation regressions are intended to fail the test/build gate.
- Terraform examples document an Azure deployment direction and can be validated/planned with the documented commands. This is deployment scaffolding, not evidence of a live cloud deployment.
- The one-command PowerShell setup and environment options are documented in [README.md](README.md).

## 6. Data-quality findings carried into Day 2

- The order and ledger data disagree for DAP order `O90001`: the ledger shows a debit while the order remains placed. The assistant reports the records as-is and directs the farmer to a field officer instead of guessing.
- One latest-price feed record is explicitly stale; the application marks sufficiently old prices with a caveat.
- The 2025 drip circular is scanned, OCR-extracted and treated as superseded historical evidence only.
- Some Hindi and Marathi PDF text is garbled after extraction and is excluded from answer use.
- Official MSP alignment and complete district-to-mandi mappings are not verified; the dataset is synthetic.
- Public model or image datasets are not bundled or used for disease diagnosis.

The complete findings and handling are in [DATA_QUALITY.md](DATA_QUALITY.md).

## 7. Known gaps and risks

1. **Production voice quality:** Browser/device voice availability varies; provider-backed STT/TTS require configuration. Native-speaker review is pending.
2. **Language depth:** Telugu and Tamil have selected localized text and recognition, but detailed responses can remain partly English. Hindi and Marathi detail lines can also be partly English.
3. **Vector retrieval:** pgvector infrastructure exists, but multilingual embedding generation and semantic search are not yet the default end-to-end retrieval path.
4. **Photo diagnosis:** No disease-image model is integrated; quality checks must not be presented as diagnosis.
5. **Architecture:** Domain modules are separated in one web application, not independently deployed microservices.
6. **Authentication and persistence:** Demo sign-in is not real identity verification; some application state remains in process and can reset on restart.
7. **Cost reporting:** Provider costs vary by model, usage and region; a measured estimate per question still needs to be produced.
8. **Operational validation:** Terraform is a template and has not established that a production cloud deployment is running.

## 8. Next steps

- Run the complete evaluation and safety-critical tests after each change and retain the generated result report.
- Test browser speech recognition, recording fallback, server transcription and speech output with representative multilingual and code-switched utterances.
- Obtain native-speaker review for all supported language responses and safety messages.
- Keep uncertain crop and chemical questions on the expert path; do not broaden recommendations without verified source material.
- Either implement and measure the embedding pipeline or describe lexical retrieval as the active behavior in the demo.
- Document a transparent per-question cost estimate for each configured provider path.
- Validate the one-command setup, CI safety gate, Docker Compose stack and Terraform example before final submission.
- Continue recording AI-generated work, mistakes and human corrections in [AI_LOG.md](AI_LOG.md).

## 9. Conclusion

Day 2 delivered a working, source-grounded agent workflow with voice input/output options, role-aware access, safety-first routing, expert escalation and a 54-question evaluation baseline. The strongest result is that every supplied evaluation case, including all nine safety-critical cases, is reported passing.

This remains a hackathon prototype. In particular, production identity, fully localized speech, end-to-end vector retrieval, a disease photo model, independent microservices and measured provider costs must not be represented as complete.

**Project:** KisanVaani
**Developer:** Surajit Das
**Hackathon:** Hiyaku Systems Intern Hackathon
