# Data quality

Findings from the import and checks in `data/scripts/import-data-pack.py` and the scan run before the app was built.

## Structured tables

- Key integrity: farmer, loan, order, ledger, claim, and subsidy IDs were checked for broken references and orphan rows. None were found.
- Ledger: running balances were checked against amounts. No mismatches were found in the sampled accounts.
- Orders vs. ledger: the ledger records a debit for DAP order O90001 on 2026-11-26, while the order is still `placed`. The app reports this as-is and asks the farmer to check with the field officer. It does not guess which record is wrong.
- Stale price: `prices_latest.json` has a record flagged `stale_test`. The app shows a caveat when a price is more than two days old.
- Q047 now distinguishes the exact 7-day Lasalgaon record (₹2,070) from other 30-day Nashik onion records that include ₹1,720.

## Documents

- The 2026 drip circular, the KCC loan guide, and the cooperative and pest guides extracted with page markers.
- The 2025 drip circular was a scanned image with no text layer. It was OCR-rendered and extracted into `knowledge/schemes/drip_subsidy_circular_2025_scanned.txt`. The app clearly marks the circular as superseded and serves its historical 45% / ₹55,000 facts only for historical questions.
- The Hindi and Marathi PDFs extract as garbled text (encoding loss), so they are not used for answers. The English and structured sources cover the same rules.

## Feeds

- Weather files are keyed by lowercase district name. Days with no forecast return no answer rather than a guess.
- The import script copies the `weather/` subfolder, which an earlier version missed.

## Not verified

- Whether the MSP and procurement values match any official schedule. They are training values.
- Whether district-to-mandi mappings are complete for every commodity.

## OCR, embeddings and vector search

- The 2025 drip circular has been OCR-extracted and tagged as OCR validated, superseded and historical. The text is not used for current eligibility or subsidy amounts.
- The 2026 drip circular is the precedence source for current subsidy questions.
- Knowledge chunks preserve source file, document ID, version, language, page marker and superseded state in search metadata.
- `pgvector/pgvector:pg16` is provided for Docker persistence and HNSW indexing. The no-provider fallback remains lexical and source-grounded.
- Recommended multilingual embedding model: `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` (384 dimensions) because it supports cross-language semantic matching across English, Hindi, Marathi, Telugu and Tamil. A hosted/regional model may replace it only with server-only configuration.

## Photo datasets and limitations

- No public PlantVillage or PlantDoc model/dataset is bundled; no claim is made that a photo was classified from one.
- Browser quality gating checks file type/size, brightness and Laplacian variance. It does not prove leaf identity or diagnose disease.
- A passed image receives no confident diagnosis. Rust-like context is routed to an expert.
- Public image datasets and trained weights must be separately documented with license, provenance and model confidence before integration.

## Executable validation

Run the repository-level check with:

```bash
python data/scripts/validate-data.py
```

The check validates:

- Exactly 17 structured CSV files are present.
- Required IDs are not duplicated in farmer, loan, order, ledger, claim and subsidy tables.
- Farmer references in loan, order, ledger, claim and subsidy tables resolve to a farmer.
- Date and numeric fields parse as valid ISO dates and numbers.
- Latest mandi records do not fall after the fixed reference date.
- Latest price ranges do not have a minimum greater than their maximum.

This check is part of the CI workflow. Findings that require manual or external verification are not converted
into pass results; they remain explicitly listed above.

## Latest audit status

The bundled synthetic data and 54-case evaluation set passed local validation on 6 December 2026. Docker,
Terraform, live Gemini, live STT/TTS, live embeddings, and live photo-provider calls were not claimed as
deployed or executed unless a provider credential and corresponding external service are available. See
[AUDIT_REPORT.md](AUDIT_REPORT.md) for the repository-wide status.
